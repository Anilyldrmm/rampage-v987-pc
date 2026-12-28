// Direksiyonun BLE protokolü. Paket biçimleri Android uygulamasıyla birebir aynıdır.
const SERVICE = 0xffe0, CHAR_WRITE = 0xffe1, CHAR_NOTIFY = 0xffe2;
const MODES = { 0: "Bilinmiyor", 1: "D-INPUT", 2: "X-INPUT", 3: "PS3", 4: "PS3", 5: "PS4", 6: "PS4 Gamepad", 7: "Xbox 360", 8: "Xbox One", 9: "Xbox Gamepad", 10: "Android", 11: "Switch" };

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const WIRE_KEYS = [[...range(0, 13), 17, 16], [14, 15, 47, ...range(20, 33)], [34, 35]];
const CONTENT_KEYS = [...range(0, 13), 17, 16, 47, 14, 15, 47, ...range(20, 35)];
const DEFAULT_CURVE = [[819, 13107], [1638, 26214], [2457, 39321], [3276, 52428]];

const emptyProfile = () => ({ mode: 1, keys: {}, params: [900, 100, 0, 0, 0, 0], reverse: false, curves: {} });
const clone = (o) => JSON.parse(JSON.stringify(o));
const u16 = (b, i) => b[i] | (b[i + 1] << 8);

function readCurve(b, at) {
  return [0, 1, 2, 3].map((n) => [u16(b, at + n * 4), u16(b, at + n * 4 + 2)]);
}

// Resmi profil metnini çözer. Eğrileri boş (hepsi sıfır) olan profilde curves boş kalır;
// gönderirken direksiyondaki mevcut pedal eğrisi korunur.
function decodeContent(hex) {
  if (!/^([0-9a-f]{2})+$/i.test(hex)) throw new Error("profil metni hex değil");
  const b = hex.match(/../g).map((x) => parseInt(x, 16));
  if (![3, 5, 8].includes(b[0]) || b.length < 44) throw new Error("bilinmeyen profil biçimi");
  const p = emptyProfile();
  p.mode = b[0] === 3 ? 1 : b[0];
  CONTENT_KEYS.forEach((k, i) => (p.keys[k] = b[1 + i]));
  p.params = [u16(b, 37), ...b.slice(39, 44)];
  p.reverse = b[44] === 1;
  if (b.length >= 93)
    [3, 4, 5].forEach((c, i) => {
      const curve = readCurve(b, 45 + i * 16);
      if (curve.flat().some(Boolean)) p.curves[c] = curve;
    });
  return p;
}

// Profilin 6 parçasından birini 20 baytlık pakete çevirir.
function packChunk(p, i, mode, wheelCurves = {}) {
  const b = new Uint8Array(20);
  b.set([0x52, mode, i]);
  const key = (k) => p.keys[k] ?? k;
  if (i < 2) b.set(WIRE_KEYS[i].map(key), 3);
  else if (i === 2)
    b.set([...WIRE_KEYS[2].map(key), p.params[0] & 255, p.params[0] >> 8, ...p.params.slice(1), p.reverse ? 1 : 0], 3);
  else
    (p.curves[i] || wheelCurves[i] || DEFAULT_CURVE).flat().forEach((v, n) => b.set([v & 255, v >> 8], 3 + n * 2));
  return b;
}

function unpackChunk(p, b) {
  const i = b[2];
  if (i < 2) WIRE_KEYS[i].forEach((k, n) => (p.keys[k] = b[3 + n]));
  else if (i === 2) {
    WIRE_KEYS[2].forEach((k, n) => (p.keys[k] = b[3 + n]));
    p.params = [u16(b, 5), ...b.slice(7, 12)];
    p.reverse = b[12] === 1;
  } else if (i < 6) p.curves[i] = readCurve(b, 3);
}

function unpackTest(b) {
  const pressed = [];
  const bits = (byte, keys) => keys.forEach((k, n) => (byte >> n) & 1 && pressed.push(k));
  bits(b[2], range(0, 7));
  bits(b[3], range(8, 15));
  bits(b[4], [16, 17]);
  bits(b[12], [25, 26, 23, 24]);
  const gear = b[13] === 255 ? 33 : b[13] >= 1 && b[13] <= 6 ? 26 + b[13] : 0;
  if (gear) pressed.push(gear);
  return { angle: b[6], acc: b[8], brake: b[9], clutch: b[10], pressed };
}

// İstenen profil ile direksiyondan okunanın farklı kaldığı alanlar.
function diffProfile(p, got) {
  const diff = [];
  if (WIRE_KEYS.flat().some((k) => k !== 47 && (p.keys[k] ?? k) !== (got.keys[k] ?? k))) diff.push("tuşlar");
  if (p.params.some((v, i) => v !== got.params[i]) || p.reverse !== got.reverse) diff.push("kuvvet/açı");
  if ([3, 4, 5].some((c) => p.curves[c] && String(p.curves[c]) !== String(got.curves[c]))) diff.push("pedal eğrisi");
  return diff;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Aynı anda tek paket yollar; yanıt gelmezse 3 kez yeniden dener, sonra açık hata verir.
class Wheel {
  constructor(tx, { timing = [500, 2000, 2000, 2000], gap = 100 } = {}) {
    Object.assign(this, { tx, timing, gap });
    this.state = { mode: 0, version: 0, angleMode: 1 };
    this.profile = emptyProfile();
    this.tail = Promise.resolve();
    this.onTest = null;
    this.log = [];
  }

  // Son paketler; gerçek direksiyonda bir sorun çıkarsa nedenini gösterir.
  note(dir, b) {
    this.log.push(dir + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""));
    if (this.log.length > 40) this.log.shift();
  }

  receive(b) {
    if (b.length < 2) return this.note("< ", b);
    const id = b[0] | 0x80;
    if (id === 0xd4 && b[1] === 3) {
      if (b.length >= 14) this.onTest?.(unpackTest(b));
      return;
    }
    this.note("< ", b);
    const full = id === 0xd0 ? 8 : id === 0xd1 ? [19, 20, 13, 19, 19, 19][b[2]] : 2;
    if (!full || b.length < full) return;
    if (id === 0xd0) this.state = { mode: b[2], version: b[3], angleMode: b[7] };
    if (id === 0xd1) unpackChunk(this.profile, Array.from(b));
    this.waiting?.(id, b);
  }

  close(reason = "Bağlantı koptu") {
    this.closed = new Error(reason);
    this.abort?.(this.closed);
  }

  request(...bytes) {
    const run = this.tail.then(() => this.exchange(Uint8Array.from(bytes)));
    this.tail = run.catch(() => {});
    return run;
  }

  async exchange(packet) {
    if (this.closed) throw this.closed;
    const id = packet[0] | 0x80;
    // Parça numarası da eşleşmeli: yeniden denenen bir paketin geç yanıtı sonrakini onaylamasın.
    const at = id === 0xd1 || id === 0xd2 ? 2 : id === 0xd3 ? 1 : 0;
    let timer, writeError;
    const reply = new Promise((resolve, reject) => {
      this.abort = reject;
      this.waiting = (rid, b) => rid === id && (!at || b[at] === packet[at]) && resolve(b);
    });
    reply.catch(() => {});
    try {
      for (const ms of this.timing) {
        const expired = new Promise((r) => (timer = setTimeout(r, ms)));
        this.note("> ", packet);
        Promise.resolve(this.tx(packet)).catch((e) => (writeError = e));
        const got = await Promise.race([reply, expired]);
        clearTimeout(timer);
        if (got) {
          await sleep(this.gap);
          return got;
        }
      }
      throw new Error("Direksiyon yanıt vermedi" + (writeError ? ` (${writeError.message})` : ""));
    } finally {
      clearTimeout(timer);
      this.waiting = this.abort = null;
    }
  }

  readState() { return this.request(0x50, 1); }

  async readAll() {
    await this.readState();
    for (let i = 0; i < 6; i++) await this.request(0x51, this.state.mode, i);
  }

  async switchMode(mode) {
    await this.request(0x53, 1, mode);
    for (let i = 0; i < 6; i++) {
      await this.readState();
      if (this.state.mode === mode) return;
      await sleep(this.gap * 4);
    }
    throw new Error(`Direksiyon ${MODES[mode]} moduna geçmedi`);
  }

  // Profili yazar, geri okur ve direksiyonda farklı kalan alanları döndürür.
  // onSwitch, mod değişip yeni modun ayarları okunduktan sonra, yazmadan önce çağrılır.
  async send(p, onProgress = () => {}, onSwitch = () => {}) {
    const pc = (m) => m === 1 || m === 2;
    if (p.mode !== this.state.mode) {
      if (!pc(p.mode) || !pc(this.state.mode))
        throw new Error(`Profil ${MODES[p.mode]} için, direksiyon ${MODES[this.state.mode] || "bilinmeyen"} modunda. Direksiyonun modunu değiştir.`);
      await this.switchMode(p.mode);
      await this.readAll();
      onSwitch();
    }
    const curves = clone(this.profile.curves);
    for (let i = 0; i < 6; i++) {
      await this.request(...packChunk(p, i, p.mode, curves));
      onProgress(i + 1);
    }
    await this.readAll();
    return diffProfile(p, this.profile);
  }

  async writeParam(i, value) {
    const params = this.profile.params.slice();
    params[i] = value;
    if (i === 0) await this.request(0x53, 4, 1, 1, value & 255, value >> 8);
    else if (i === 1) await this.request(0x53, 3, this.state.mode, value, this.profile.reverse ? 1 : 0);
    else await this.request(0x53, 9, 1, ...params.slice(2));
    this.profile.params[i] = value;
  }

  async writeReverse(on) {
    await this.request(0x53, 3, this.state.mode, this.profile.params[1], on ? 1 : 0);
    this.profile.reverse = on;
  }

  async writeKey(target, value) {
    await this.request(0x53, 2, this.state.mode, target, value);
    this.profile.keys[target] = value;
  }

  async writeCurve(c, curve) {
    await this.request(...packChunk({ ...this.profile, curves: { [c]: curve } }, c, this.state.mode));
    this.profile.curves[c] = curve;
  }

  async reset() {
    await this.request(0x53, 8, this.state.mode);
    await this.readAll();
  }

  test(on) { return this.request(0x54, on ? 1 : 2); }
}

if (typeof module !== "undefined")
  module.exports = { Wheel, decodeContent, packChunk, unpackChunk, unpackTest, diffProfile, emptyProfile, clone, DEFAULT_CURVE, WIRE_KEYS };
