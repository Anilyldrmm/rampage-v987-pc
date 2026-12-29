"use strict";
const $ = (id) => document.getElementById(id);
const host = window.chrome.webview;
const tell = (line) => host.postMessage(line);

// ---------- Metinler ----------
const PAGES = [["oyun", "Oyunlar", "shelf"], ["ayar", "Ayarlar", "sliders"], ["tus", "Tuşlar", "keys"], ["pedal", "Pedallar", "curve"], ["test", "Test", "wheel"]];
// Ad, açıklama, kaydırıcının sol ve sağ ucunun anlamı.
const PARAMS = [
  ["Dönüş açısı"],
  ["Kuvvet", "Oyundan gelen direksiyon kuvvetinin gücü", "Kapalı", "En güçlü"],
  ["Yay", "Bıraktığında direksiyonu ortaya döndürür", "Serbest", "Sert toplar"],
  ["Sönümleme", "Ani dönüşleri yumuşatır, titremeyi azaltır", "Çevik", "Ağır döner"],
  ["Sürtünme", "Yol yüzeyini ve lastik tutuşunu hissettirir", "Kaygan", "Dirençli"],
  ["Atalet", "Direksiyona ağırlık hissi verir", "Hafif", "Ağır"],
];
const ANGLES = [[360, "Formula"], [540, "GT, ralli"], [720, "Drift"], [900, "Yol, kamyon"]];
const PEDALS = { 5: "Debriyaj", 4: "Fren", 3: "Gaz" };
const KEYS = {};
const label = (from, list) => list.forEach((n, i) => (KEYS[from + i] = n));
label(0, ["View", "L3", "R3", "Menu", "Yön yukarı", "Yön sağ", "Yön aşağı", "Yön sol", "Y", "B", "A", "X", "L1", "R1", "L2", "R2", "Home", "Share"]);
label(20, ["Gaz", "Fren", "Debriyaj", "Vites yukarı", "Vites aşağı", "El freni", "Vites kolu", "1. vites", "2. vites", "3. vites", "4. vites", "5. vites", "6. vites", "Geri vites", "Sol çubuk −X", "Sol çubuk +X"]);
label(48, ["Sol tık", "Sağ tık", "Orta tık"]);
label(64, [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890"]);
label(100, [...range(1, 12).map((n) => "F" + n), "Esc", "`", "-", "=", "Tab", "Caps Lock", "Sol Ctrl", "Sol Shift", "Sol Alt", "Sol Win", "Sağ Ctrl", "Sağ Shift", "Sağ Alt", "Sağ Win",
  "Enter", "Backspace", "[", "]", "\\", ";", "'", ",", ".", "/", "Boşluk", "↑", "↓", "←", "→", "Num /", "Num *", "Num -", "Num +", "Num Enter", "Num ."]);
label(147, range(0, 9).map((n) => "Num " + n));
const TARGETS = [...range(0, 17), ...range(20, 33)];
const CHOICES = {
  dir: ["Direksiyon", [["Tuşlar", range(0, 17)], ["Vites ve el freni", range(23, 33)], ["Pedallar", [20, 21, 22]], ["Analog çubuk", [34, 35]]]],
  klavye: ["Klavye", [["Harfler", range(64, 89)], ["Rakamlar", range(90, 99)], ["İşlev", range(100, 111)], ["Düzenleme ve değiştirme", [112, ...range(116, 127), 136]], ["Oklar", range(137, 140)], ["İşaretler", [113, 114, 115, ...range(128, 135)]], ["Sayısal tuş takımı", [...range(147, 156), ...range(141, 146)]]]],
  fare: ["Fare", [["Tıklamalar", [48, 49, 50]]]],
};
// Tarayıcının KeyboardEvent.code adından direksiyonun tuş koduna.
const FROM_CODE = { Escape: 112, Backquote: 113, Minus: 114, Equal: 115, Tab: 116, CapsLock: 117, ControlLeft: 118, ShiftLeft: 119, AltLeft: 120, MetaLeft: 121, ControlRight: 122, ShiftRight: 123, AltRight: 124, MetaRight: 125, Enter: 126, Backspace: 127, BracketLeft: 128, BracketRight: 129, Backslash: 130, Semicolon: 131, Quote: 132, Comma: 133, Period: 134, Slash: 135, Space: 136, ArrowUp: 137, ArrowDown: 138, ArrowLeft: 139, ArrowRight: 140, NumpadDivide: 141, NumpadMultiply: 142, NumpadSubtract: 143, NumpadAdd: 144, NumpadEnter: 145, NumpadDecimal: 146, Digit0: 99 };
range(1, 9).forEach((n) => (FROM_CODE["Digit" + n] = 89 + n));
range(1, 12).forEach((n) => (FROM_CODE["F" + n] = 99 + n));
range(0, 9).forEach((n) => (FROM_CODE["Numpad" + n] = 147 + n));
[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].forEach((c, i) => (FROM_CODE["Key" + c] = 64 + i));

const ICONS = {
  shelf: "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  sliders: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  keys: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8",
  curve: "M4 4v16h16M7 17c6 0 5-10 12-10",
  wheel: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3.5 12.5h6M14.5 12.5h6M12 15v6M12 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  plus: "M12 5v14M5 12h14",
};

// ---------- Durum ----------
let data = { surum: 1, own: [], backups: {}, last: null, model: null, sent: null };
let link = "start"; // start, scan, connecting, on, off, idle
let linkNote = "", nearby = new Map(), retryAt = 0;
let wheel = null, pending = null, wheelName = "", props = "", lastWheel = null;
let page = "oyun", edit = "live", key = 10, choice = "dir", capture = false, filter = "";
let busy = false, sending = null, progress = 0, testing = false;
const drafts = {};

// ---------- Yardımcılar ----------
function fill(e, props, kids) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") || (k in e && !(e instanceof SVGElement))) e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat(3).filter((k) => k != null && k !== false && k !== ""));
  return e;
}
const h = (tag, props, ...kids) => fill(document.createElement(tag), props, kids);
const s = (tag, props, ...kids) => fill(document.createElementNS("http://www.w3.org/2000/svg", tag), props, kids);
const icon = (name) => s("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: ICONS[name] }));
const button = (text, onclick, more = {}) => h("button", { type: "button", onclick, ...more }, text);

let toastTimer;
function say(text, kind = "", ...actions) {
  const t = $("toast");
  t.className = kind + " show";
  t.replaceChildren(h("span", {}, text), ...actions, button("Kapat", () => t.classList.remove("show"), { className: "quiet" }));
  clearTimeout(toastTimer);
  if (kind !== "bad") toastTimer = setTimeout(() => t.classList.remove("show"), actions.length ? 12000 : 5000);
}
const fail = (text) => say(text, "bad", lastWheel && button("Teknik ayrıntıyı kopyala", copyLog, { className: "quiet" }));
async function copyLog() {
  try { await navigator.clipboard.writeText([wheelName, props, $("toast").firstChild.textContent, ...lastWheel.log].join("\n")); say("Teknik ayrıntı panoya kopyalandı", "ok"); }
  catch { say("Panoya kopyalanamadı", "bad"); }
}
function ask(title, text, yes, onYes) {
  const d = $("dialog");
  d.replaceChildren(h("h2", {}, title), h("p", {}, text), h("div", { className: "actions" },
    button("Vazgeç", () => d.close()), button(yes, () => { d.close(); onYes(); }, { className: "primary" })));
  d.showModal();
}

// ---------- Profiller ----------
const save = () => tell("save " + JSON.stringify(data));
const snapshot = () => ({ ...clone(wheel.profile), mode: wheel.state.mode });
const pristine = (id) => decodeContent(OFFICIAL.find((o) => o[0] === id)[1]);
function item(id) {
  if (id === "live") return { id, kind: "live", name: loadedName() || "Özel ayar", p: wheel && { ...wheel.profile, mode: wheel.state.mode } };
  const mine = data.own.find((o) => o.id === id);
  if (mine) return { id, kind: "own", name: mine.name, cover: mine.cover, p: mine.p, mine };
  return { id, kind: "official", name: id, cover: id, p: (drafts[id] ??= pristine(id)) };
}
const dirty = (it) => it.kind === "official" && JSON.stringify(it.p) !== JSON.stringify(pristine(it.id));
const same = (id) => { const p = item(id).p, now = wheel.profile; return p.mode === wheel.state.mode && !diffProfile(p, now).length; };
// Direksiyondaki ayarla birebir aynı profil; F1 2020 ve 2021 gibi eş profillerde son gönderilen kazanır.
function loadedId() {
  if (!wheel) return null;
  if (data.sent && known(data.sent) && same(data.sent)) return data.sent;
  return [...OFFICIAL.map((o) => o[0]), ...data.own.map((o) => o.id)].find(same) || null;
}
const known = (id) => data.own.some((o) => o.id === id) || OFFICIAL.some((o) => o[0] === id);
function loadedName() { const id = loadedId(); return id && item(id).name; }
function addOwn(name, p, cover = null) {
  const o = { id: crypto.randomUUID(), name, cover, p };
  data.own.push(o);
  save();
  return o.id;
}
// Her modun ilk görülen hâli bir kez yedeklenir.
function backup() {
  const m = wheel.state.mode;
  if (data.backups[m]) return;
  data.backups[m] = true;
  addOwn(`Yedek (${MODES[m] || "bilinmeyen mod"})`, snapshot());
}

// ---------- Bağlantı ----------
// PXN V12, VD6, VD10 ve DD WHEEL başka protokol kullanır, onlara kendiliğinden bağlanma.
const isWheel = (name) => /^(ffb wheel|(ffb w force v995 pc|pxn-v10|pxn-v99)$)/i.test(name || "");
const hexOf = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
function scan() { link = "scan"; linkNote = ""; tell("scan"); renderLink(); }
function connect(addr) {
  link = "connecting";
  linkNote = nearby.get(addr)?.name || "";
  data.last = addr;
  tell("connect " + addr);
  renderLink();
}
function disconnect() { run(async () => { await wheel.tail; dropWheel(); link = "idle"; tell("disconnect"); }); }
function dropWheel() {
  wheel?.close();
  pending = wheel = null;
  testing = false;
}
async function onConnected(rest) {
  const [addr, p, name] = split(rest, 3);
  props = p;
  const model = (name || "").trim();
  wheelName = model || "Direksiyon";
  const w = (lastWheel = new Wheel(async (b) => tell("w " + hexOf(b))));
  pending = w;
  linkNote = "Ayarlar okunuyor";
  renderLink();
  try {
    await w.readAll();
    if (pending !== w) return;
    w.onTest = showTest;
    wheel = w;
    link = "on";
    data.last = addr;
    if (model) data.model = model;
    save();
    backup();
    say(wheelName + " bağlandı", "ok");
  } catch (e) {
    if (pending !== w) return;
    tell("disconnect");
    onFailed("Direksiyon bağlandı ama ayarları okunamadı. " + e.message);
  }
  render();
}
function onFailed(text) {
  pending?.close();
  pending = null;
  dropWheel();
  retryAt = Date.now() + 5000;
  fail(text);
  scan();
  render();
}
const split = (text, n) => { const a = text.split("|"); return [...a.slice(0, n - 1), a.slice(n - 1).join("|")]; };

const EVENTS = {
  data(rest) {
    if (rest) {
      try {
        const d = JSON.parse(rest);
        if (!Array.isArray(d.own)) throw new Error();
        const good = d.own.filter((o) => o?.id && typeof o.name === "string" && o.p?.params?.length === 6 && o.p.keys && o.p.curves);
        data = { ...data, ...d, own: good };
        if (good.length < d.own.length) { tell("corrupt"); say("Okunamayan profiller atlandı. Dosyanın eski hâli yanında saklandı.", "bad"); }
      } catch { tell("corrupt"); say("Profil dosyası okunamadı. Bozuk dosya yanında saklandı, yeni bir dosya açıldı.", "bad"); }
    }
    scan();
    render();
  },
  scanning() { if (link !== "on" && link !== "connecting") link = "scan"; renderLink(); },
  device(rest) {
    const [addr, rssi, name] = split(rest, 3);
    nearby.set(addr, { name: name || nearby.get(addr)?.name || "", rssi: Number(rssi) });
    if ($("dialog").open && $("devices")) renderDevices();
    if (link === "scan" && Date.now() > retryAt && !$("devices") && (isWheel(nearby.get(addr).name) || addr === data.last)) connect(addr);
  },
  connected: onConnected,
  failed(rest) { if (link === "connecting") onFailed(rest); },
  lost() {
    const was = wheel || pending;
    pending?.close();
    pending = null;
    dropWheel();
    if (was) say("Bağlantı koptu, direksiyon yeniden aranıyor");
    if (link !== "idle") scan();
    render();
  },
  radio(rest) {
    link = "off";
    linkNote = rest === "none" ? "Bu bilgisayarda Bluetooth LE yok" : "Windows'tan Bluetooth'u aç";
    renderLink();
    if (page === "oyun" || page === "test") renderPage();
    setTimeout(() => link === "off" && tell("scan"), 5000);
  },
  scanfail(rest) { EVENTS.radio("off"); linkNote = rest; renderLink(); },
  rx(rest) { (wheel || pending)?.receive(Uint8Array.from(rest.match(/../g), (x) => parseInt(x, 16))); },
  werr(rest) { lastWheel?.log.push("! " + rest); },
  savefail(rest) { say("Profiller kaydedilemedi: " + rest, "bad"); },
  error(rest) { fail(rest); },
};
host.addEventListener("message", (e) => {
  const at = e.data.indexOf(" ");
  EVENTS[at < 0 ? e.data : e.data.slice(0, at)]?.(at < 0 ? "" : e.data.slice(at + 1));
});

// ---------- Direksiyona yazma ----------
async function run(job) {
  if (busy) return;
  busy = true;
  render();
  try { await job(); } catch (e) { fail(e.message); }
  busy = false;
  sending = null;
  render();
}
function load(id) {
  const it = item(id), p = clone(it.p), was = { name: loadedName() || "Önceki ayar", p: snapshot(), sent: data.sent };
  sending = id;
  progress = 0;
  run(() => push(it.name, p, id, button("Geri al", () => run(() => push(was.name, was.p, was.sent)), { className: "quiet" })));
}
async function push(name, p, id, ...actions) {
  const before = wheel.state.mode;
  let diff;
  try { diff = await wheel.send(p, showProgress, backup); }
  catch (e) { throw new Error(`${name} yüklenemedi. ${e.message}`); }
  data.sent = id;
  save();
  const mode = p.mode === before ? "" : `, mod ${MODES[p.mode]} oldu`;
  if (diff.length) say(`${name} yüklendi ama direksiyon şunları farklı bildiriyor: ${diff.join(", ")}`, "bad", ...actions);
  else say(`${name} direksiyona yüklendi${mode}`, "ok", ...actions);
}
function showProgress(n) {
  progress = n / 6;
  const bar = document.querySelector(".sending .bar");
  if (bar) bar.style.transform = `scaleX(${progress})`;
}
// Direksiyondaki tek bir ayarı anında yazar; hata olursa ekran gerçek değere döner.
async function live(job) {
  try { await job(); } catch (e) { fail(e.message); renderPage(); }
  renderHead();
}
// Düzenlenen şey direksiyondaysa hemen yazılır, profilse kaydedilir.
function change(it, writeLive, writeProfile) {
  if (it.kind === "live") return live(writeLive);
  writeProfile(it.p);
  if (it.kind === "own") save();
  renderHead();
}
function syncTest() {
  const want = !!wheel && !busy && page === "test";
  if (want === testing) return;
  testing = want;
  wheel?.test(want).catch((e) => fail(e.message));
}

// ---------- Çerçeve ----------
function go(p) {
  page = p;
  capture = false;
  render();
  $("page").scrollTop = 0;
}
function open(id, p = "ayar") { edit = id; go(p); }
function render() {
  const focus = document.activeElement?.id;
  $("nav").replaceChildren(...PAGES.map(([p, text, ic]) => h("button", { id: "n-" + p, type: "button", "aria-current": page === p ? "page" : null, onclick: () => { if (p === "oyun" || p === "test") edit = "live"; go(p); } }, icon(ic), text)));
  renderLink();
  renderPage();
  if (focus) $(focus)?.focus({ preventScroll: true });
  syncTest();
}
function renderLink() {
  const box = $("link"), state = {
    start: ["Açılıyor"], scan: ["Direksiyon aranıyor", "Direksiyonu aç. Telefondaki uygulama bağlıysa kapat."], connecting: ["Bağlanıyor", linkNote],
    on: [wheelName, wheel && MODES[wheel.state.mode]], off: ["Bluetooth kapalı", linkNote], idle: ["Bağlı değil", "Direksiyon şimdi telefona bağlanabilir."],
  }[link];
  box.className = link === "on" ? "on" : link === "off" ? "bad" : "";
  box.replaceChildren(h("b", {}, state[0]), state[1] ? h("small", {}, state[1]) : "",
    link === "on" ? button("Bağlantıyı kes", disconnect, { id: "cut", disabled: busy })
      : link === "idle" ? button("Bağlan", scan, { id: "cut" })
      : link === "scan" ? button("Listeden seç", chooseDevice, { id: "cut" }) : "");
}
function chooseDevice() {
  const d = $("dialog");
  d.replaceChildren(h("h2", {}, "Yakındaki cihazlar"), h("p", {}, "Direksiyon kendiliğinden bağlanmadıysa buradan seç."), h("ul", { id: "devices" }),
    h("div", { className: "actions" }, button("Kapat", () => d.close())));
  d.showModal();
  d.onclose = () => { d.onclose = null; d.replaceChildren(); };
  renderDevices();
}
function renderDevices() {
  const named = [...nearby].filter(([, d]) => d.name).sort((a, b) => isWheel(b[1].name) - isWheel(a[1].name) || b[1].rssi - a[1].rssi);
  const focus = document.activeElement?.id;
  $("devices").replaceChildren(...(named.length ? named.map(([addr, d]) => h("li", {}, button(d.name, () => { $("dialog").close(); connect(addr); }, { id: "d-" + addr }))) : [h("li", {}, h("small", {}, "Henüz adı görünen bir cihaz yok"))]));
  if (focus) $(focus)?.focus();
}
$("about").onclick = () => {
  const d = $("dialog");
  d.replaceChildren(h("h2", {}, "Rampage V987 PC 2.2 (Unofficial)"), h("p", {}, "PXN tabanlı Bluetooth direksiyonlar için bağımsız ayar uygulaması. Rampage V987 ile denendi. PXN, Rampage veya oyun yapımcılarıyla bir bağı yoktur."),
    h("p", {}, "Profillerin, exe dosyasının yanındaki DireksiyonPC-profiller.json dosyasında durur. Başka bilgisayara geçerken ikisini birlikte kopyala. Microsoft Store sürümünde uygulama verisinde saklanır, uygulamayı kaldırınca silinir."),
    h("p", {}, "Microsoft Edge WebView2 bileşenini içerir, © Microsoft Corporation. Oyun adları ve kapakları sahiplerine aittir."),
    h("div", { className: "actions" }, button("Kapat", () => d.close())));
  d.showModal();
};

function renderPage() {
  $("page").replaceChildren(h("div", { className: "wrap" }, { oyun: pageGames, ayar: pageParams, tus: pageKeys, pedal: pageCurves, test: pageTest }[page]()));
}
const cover = (c, cls = "") => {
  if (!c) return h("div", { className: "cover " + cls }, icon("wheel"));
  return h("img", { className: "cover " + cls, alt: "", src: c.startsWith("data:") ? c : `covers/${encodeURIComponent(c)}.webp`, draggable: false });
};

// ---------- Oyunlar ----------
function pageGames() {
  const id = loadedId();
  const match = (n) => n.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr"));
  const lists = h("div", { id: "lists" });
  const draw = () => {
    const own = data.own.filter((o) => match(o.name)), official = OFFICIAL.filter((o) => match(o[0]));
    lists.replaceChildren(
      ...(own.length || !filter ? [h("div", { className: "shelf" }, h("h2", {}, "Kendi profillerin")), h("div", { className: "grid" }, own.map((o) => card(o.id, id)), !filter && h("div", {}, button([icon("plus"), "Yeni profil"], newProfile, { id: "new", className: "new" })))] : []),
      ...(official.length ? [h("div", { className: "shelf" }, h("h2", {}, "Hazır oyun ayarları")), h("div", { className: "grid" }, official.map((o) => card(o[0], id)))] : []),
      ...(own.length || official.length ? [] : [h("p", {}, "Bu adla bir oyun yok. Kendi profilini oluşturup adını verebilirsin.")]));
  };
  draw();
  return [hero(id), h("div", { className: "shelf first" },
    h("div", {}, h("h1", {}, "Oyun seç"), h("p", {}, wheel ? "Oynayacağın oyunun ayarını tek tıkla direksiyona yükle" : "Direksiyon bağlanınca tek tıkla yükleyebilirsin. Şimdiden düzenleyebilirsin.")),
    h("input", { id: "find", type: "search", placeholder: "Oyun ara", ariaLabel: "Oyun ara", value: filter, oninput(e) { filter = e.target.value; draw(); } })), lists];
}
const summary = (p) => h("dl", {}, [["Açı", p.params[0] + "°"], ["Kuvvet", "%" + p.params[1]], ...(p.mode === 1 || p.mode === 5 ? [["Yay", "%" + p.params[2]], ["Sönümleme", "%" + p.params[3]]] : [])]
  .map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))));
function hero(id) {
  if (!wheel) return h("section", { className: "hero" }, h("div", { className: "text" }, h("small", {}, link === "off" ? "Bluetooth kapalı" : link === "idle" ? "Bağlı değil" : "Direksiyon aranıyor"),
    h("h1", {}, link === "idle" ? "Direksiyon serbest" : "Direksiyonu aç, uygulama bağlansın"),
    h("p", {}, link === "off" ? "Windows'tan Bluetooth'u açınca arama devam eder." : link === "idle" ? "Yeniden bağlanmak için soldaki Bağlan düğmesini kullan." : "Bulunca bağlanır ve üstündeki ayarı okur. Telefondaki uygulama bağlıysa önce onu kapat.")),
    h("div", { className: "art" }, wheelArt()));
  const it = item("live"), own = data.own.find((o) => o.id === data.sent);
  return h("section", { className: "hero" }, h("div", { className: "text" }, h("small", {}, "Şu an direksiyonda"), h("h1", {}, it.name), summary(it.p),
    h("div", { className: "actions" }, button("Ayarlarını aç", () => open("live"), { id: "h-open", className: "primary" }), !id && saveButtons(own))),
    h("div", { className: "art" }, id && item(id).cover ? cover(item(id).cover) : wheelArt()));
}
// Kapağı olmayan profilin yüzü.
const angleArt = (p) => h("div", { className: "cover figure" }, h("div", {}, h("b", {}, p.params[0] + "°"), h("small", {}, "toplam dönüş")));
function card(id, loaded) {
  const it = item(id), on = id === loaded, isSending = sending === id;
  const act = wheel ? (on ? "Yeniden yükle" : "Direksiyona yükle") : "Ayarlarını aç";
  return h("article", { className: "game" + (on ? " loaded" : "") + (isSending ? " sending" : "") },
    h("button", { id: "g-" + id, type: "button", className: "load", disabled: busy, ariaLabel: `${it.name}, ${act.toLowerCase()}`, onclick: () => (wheel ? load(id) : open(id)) },
      it.cover ? cover(it.cover) : angleArt(it.p), isSending && h("span", { className: "bar" })),
    h("div", { className: "meta" }, h("div", {}, h("h3", { title: it.name }, it.name), h("small", {}, dirty(it) ? "Değiştirildi, kaydedilmedi" : `${it.p.params[0]}°, kuvvet %${it.p.params[1]}`)),
      on ? h("span", { className: "badge" }, "Yüklü") : wheel && button(isSending ? "Yükleniyor" : "Yükle", () => load(id), { id: "l-" + id, className: "small", disabled: busy, ariaLabel: it.name + " ayarını yükle" }),
      button(icon("edit"), () => open(id), { id: "e-" + id, className: "quiet", title: "Ayarlarını düzenle", ariaLabel: it.name + " profilini düzenle" })));
}
function newProfile() {
  open(addOwn("Yeni profil", wheel ? snapshot() : emptyProfile()));
  $("title").select();
}

// ---------- Düzenleme sayfalarının başlığı ----------
function saveButtons(own) {
  return [own && button(`“${own.name}” profiline kaydet`, () => { own.p = snapshot(); save(); say(own.name + " güncellendi", "ok"); render(); }, { id: "keep" }),
    button("Yeni profil olarak kaydet", () => { const id = addOwn("Yeni profil", snapshot()); data.sent = id; save(); open(id); $("title").select(); }, { id: "keepnew" })];
}
function head() { return h("div", { className: "top", id: "head" }, headParts()); }
function renderHead() {
  if (!$("head")) return;
  const input = document.activeElement?.id === "title";
  if (!input) $("head").replaceChildren(...headParts().filter(Boolean));
}
function headParts() {
  const it = item(edit);
  if (it.kind === "live") {
    const id = loadedId(), own = data.own.find((o) => o.id === data.sent);
    return [h("div", { className: "who" }, h("div", {}, h("small", { className: "live" }, "Direksiyonda, canlı"), h("h1", {}, it.name), h("p", {}, "Yaptığın her değişiklik hemen direksiyona yazılır"))),
      !id && h("div", { className: "actions" }, saveButtons(own))];
  }
  const own = it.kind === "own";
  const picker = own && h("input", { type: "file", accept: "image/*", hidden: true, onchange: (e) => setCover(it.mine, e.target.files[0]) });
  return [h("div", { className: "who" }, cover(it.cover, "thumb"), h("div", {}, h("small", {}, own ? "Kendi profilin" : "Hazır ayar"),
      own ? h("input", { id: "title", className: "title", value: it.name, ariaLabel: "Profil adı", maxLength: 60, spellcheck: false, oninput(e) { it.mine.name = e.target.value.trim() || "Adsız profil"; save(); }, onkeydown(e) { if (e.key === "Enter") e.target.blur(); } }) : h("h1", {}, it.name),
      h("p", {}, own ? "Değişiklikler profile kaydedilir, direksiyona geçmesi için yükle" : dirty(it) ? "Değiştirdin. Kalıcı olması için kendi profilin olarak kaydet." : "Üreticinin bu oyun için önerdiği ayar"))),
    h("div", { className: "actions" },
      button("Düzenlemeyi kapat", () => { edit = "live"; go(wheel ? page : "oyun"); }, { id: "shut", className: "quiet" }),
      dirty(it) && button("Geri al", () => { delete drafts[it.id]; render(); }, { id: "undo" }),
      own && [picker, button("Kapak seç", () => picker.click(), { id: "pic" }), button("Sil", () => ask("Profil silinsin mi", `“${it.name}” silinecek. Bu geri alınamaz.`, "Sil", () => { data.own = data.own.filter((o) => o.id !== it.id); save(); edit = "live"; go("oyun"); }), { id: "del" })],
      button(own ? "Kopyala" : "Profilim olarak kaydet", () => { const id = addOwn(own ? it.name + " kopyası" : it.name + " (benim)", clone(it.p), it.cover); if (!own) delete drafts[it.id]; edit = id; render(); $("title").select(); }, { id: "copy" }),
      button("Direksiyona yükle", () => load(it.id), { id: "send", className: "primary", disabled: !wheel || busy }))];
}
async function setCover(o, file) {
  if (!file) return;
  try {
    const im = await createImageBitmap(file), c = h("canvas", { width: 640, height: 360 }), k = Math.max(640 / im.width, 360 / im.height);
    c.getContext("2d").drawImage(im, (640 - im.width * k) / 2, (360 - im.height * k) / 2, im.width * k, im.height * k);
    o.cover = c.toDataURL("image/jpeg", 0.85);
    save();
    render();
  } catch { say("Bu dosya resim olarak açılamadı", "bad"); }
}
// Direksiyon bağlı değilken canlı ayar sayfaları yerine görünür.
function needWheel(text) {
  return h("section", { className: "panel empty" }, wheelArt(), h("h2", {}, link === "idle" ? "Direksiyon bağlı değil" : link === "off" ? "Bluetooth kapalı" : "Direksiyon aranıyor"), h("p", {}, text),
    h("div", { className: "actions" }, button("Bir oyunun ayarını aç", () => { edit = "live"; go("oyun"); }, { id: "togames" })));
}

// ---------- Ayarlar ----------
function pageParams() {
  const it = item(edit), p = it.p;
  if (!p) return [h("div", { className: "top" }, h("h1", {}, "Ayarlar")), needWheel("Bağlanınca direksiyondaki ayarları buradan canlı değiştirebilirsin. İstersen önce bir oyun profilini düzenle.")];
  const angleOk = it.kind !== "live" || wheel.state.angleMode === 1, full = p.mode === 1 || p.mode === 5;
  const setParam = (i, v) => change(it, () => wheel.writeParam(i, v), (q) => (q.params[i] = v));
  return [head(), h("div", { className: "cols" },
    angleOk && dial(p.params[0], (v) => setParam(0, v)),
    h("div", { className: "stack" }, h("section", { className: "panel" }, h("h2", {}, "Kuvvet ve his"), h("div", { className: "rows" },
      range(1, 5).filter((i) => i === 1 || full).map((i) => slider(i, p.params[i], (v) => setParam(i, v))))),
    h("section", { className: "panel" }, h("h2", {}, "Direksiyon"), h("div", { className: "rows" },
      h("label", { className: "set wide" }, h("div", {}, h("h3", {}, "Kuvveti ters çevir"), h("small", {}, "Direksiyon oyunda ters yöne çekiyorsa aç")),
        h("input", { id: "rev", type: "checkbox", className: "switch", checked: p.reverse, disabled: busy, onchange(e) { const on = e.target.checked; change(it, () => wheel.writeReverse(on), (q) => (q.reverse = on)); } })),
      modeRow(it),
      it.kind === "live" && h("div", { className: "set wide" }, h("div", {}, h("h3", {}, "Fabrika ayarları"), h("small", {}, "Bu moddaki bütün ayar, tuş ve pedal değişikliklerini siler")),
        button("Sıfırla", () => ask("Fabrika ayarlarına dönülsün mü", "Direksiyondaki kuvvet, açı, tuş ve pedal ayarları silinir. Kayıtlı profillerin etkilenmez.", "Sıfırla", () => run(async () => { await wheel.reset(); data.sent = null; save(); say("Direksiyon fabrika ayarlarına döndü", "ok"); })), { id: "reset", disabled: busy }))))))];
}
function modeRow(it) {
  const m = it.p.mode, pc = m === 1 || m === 2;
  const set = (v) => {
    if (v === m) return;
    if (it.kind === "live") return run(async () => { await wheel.switchMode(v); await wheel.readAll(); backup(); say(`Direksiyon ${MODES[v]} modunda`, "ok"); });
    it.p.mode = v;
    if (it.kind === "own") save();
    render();
  };
  return h("div", { className: "set wide" }, h("div", {}, h("h3", {}, "Çalışma modu"), h("small", {}, m === 2 ? "Oyun seni Xbox kolu sanır. Direksiyonu tanımayan oyunlar için." : m === 1 ? "Oyun gerçek direksiyon görür. Destekleyen oyunlarda bunu kullan." : "Konsol modu direksiyonun üstünden değiştirilir")),
    pc ? h("div", { className: "seg", role: "group", ariaLabel: "Çalışma modu" }, [1, 2].map((v) => button(MODES[v], () => set(v), { id: "m-" + v, ariaPressed: String(m === v), disabled: busy }))) : h("output", {}, MODES[m] || "Bilinmiyor"));
}
function slider(i, value, commit) {
  const [title, hint, low, high] = PARAMS[i], out = h("output", {}, "%" + value);
  const input = h("input", { id: "v-" + i, type: "range", min: 0, max: 100, step: 10, disabled: busy, ariaLabel: title, oninput: (e) => paint(e.target.value), onchange: (e) => commit(Number(e.target.value)) });
  const paint = (v) => { out.textContent = "%" + v; input.style.setProperty("--fill", v + "%"); };
  input.value = value;
  paint(value);
  return h("div", { className: "set" }, h("div", {}, h("h3", {}, title), h("small", {}, hint)), h("div", {}, input, h("div", { className: "ends" }, h("span", {}, low), h("span", {}, high))), out);
}
const turns = (deg) => (deg / 360).toLocaleString("tr", { maximumFractionDigits: 2 });
function dial(value, commit) {
  const max = Math.max(value, /^ffb wheel/i.test(wheelName) ? 1080 : 900);
  const stat = (name, cls) => { const out = h("output", { className: cls }); return [out, h("div", {}, h("small", {}, name), out)]; };
  const [left, leftBox] = stat("Sola"), [out, outBox] = stat("Toplam", "value"), [right, rightBox] = stat("Sağa"), text = h("p", {});
  const input = h("input", { id: "v-0", type: "range", min: 90, max, step: 10, disabled: busy, ariaLabel: PARAMS[0][0], oninput: (e) => paint(Number(e.target.value)), onchange: (e) => commit(Number(e.target.value)) });
  const presets = ANGLES.map(([v, use]) => button([h("b", {}, v + "°"), h("small", {}, use)], () => { input.value = v; paint(v); commit(v); }, { id: "a-" + v, disabled: busy }));
  const paint = (v) => {
    out.textContent = v + "°";
    left.textContent = right.textContent = v / 2 + "°";
    text.textContent = `Ortadan her yana ${turns(v / 2)} tur`;
    input.style.setProperty("--fill", ((v - 90) / (max - 90)) * 100 + "%");
    presets.forEach((b, i) => b.setAttribute("aria-pressed", String(ANGLES[i][0] === v)));
  };
  input.value = value;
  paint(value);
  return h("section", { className: "panel dial" }, h("h2", {}, PARAMS[0][0]), h("small", {}, "Direksiyonun bir uçtan öbür uca toplam dönüşü"),
    wheelArt(), h("div", { className: "split" }, leftBox, outBox, rightBox), text, input, h("div", { className: "presets" }, presets));
}

// ---------- Direksiyon şeması ----------
const GEARS = [[27, 30, 24, "1"], [29, 77, 24, "3"], [31, 124, 24, "5"], [28, 30, 136, "2"], [30, 77, 136, "4"], [32, 124, 136, "6"], [33, 171, 136, "R"]];
const LOOSE = [22, 21, 20, 25, 26];
// act yoksa tuş yalnızca görünür; Test sayfasında data-k ile yanar.
function keyGroup(k, act, ...parts) {
  const g = s("g", { class: "key", "data-k": k }, parts);
  return act ? fill(g, { id: "k-" + k, role: "button", tabindex: 0, "aria-label": KEYS[k], onclick: () => act(k), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(k); } } }, [s("title", {}, KEYS[k])]) : g;
}
const keyNode = (k, x, y, r, text, act) => keyGroup(k, act, s("circle", { cx: x, cy: y, r }), s("text", { x, y: y + r / 14 }, text));
const GLYPHS = { 0: "M-3.2-3H.8V.4H-3.200ZM-.8 .400V3H3.200V-.4H.800", 3: "M-3-2.200H3M-3 0H3M-3 2.200H3", 16: "M-3.400 .2L0-3L3.400 .2M-2.300-.4V3H2.300V-.4", 17: "M0 1V-3M-1.600-1.600L0-3.200L1.600-1.600M-3 .6V2.800H3V.6" };
// En son bağlanan direksiyon. Çizimi olmayan model V987 kasasıyla, amblemsiz görünür.
const modelName = () => (typeof data.model === "string" && data.model) || "FFB WHEEL PACE V987";
const modelOf = () => MODELS.find((m) => m.name.test(modelName()));
function wheelBody(act, spin) {
  const model = modelOf() || { body: "v987", look: "plain" }, b = BODIES[model.body];
  const part = ([cls, a, y, r]) => (y == null ? s("path", { class: cls, d: a }) : s("circle", { class: cls, cx: a, cy: y, r }));
  const hit = (x, y, w, h) => act && s("rect", { class: "hit", x: x - w / 2, y: y - h / 2, width: w, height: h });
  const tag = (x, y, w, text) => act && [hit(x, y, w, 16), s("text", { class: "tag", x, y }, text)];
  const face = (k, x, y, r, t) =>
    k >= 4 && k <= 7 ? s("path", { class: "arrow", transform: `translate(${x} ${y}) rotate(${(k - 4) * 90})`, d: "M0-3L3 2H-3Z" })
    : GLYPHS[k] ? s("path", { class: "glyph line", transform: `translate(${x} ${y})`, d: GLYPHS[k] })
    : s("text", { class: r < 7 ? "mini" : null, x, y: y + r / 14 }, t);
  return s("g", { class: "body " + (model.look || ""), id: spin ? "spin" : null },
    b.paddles.map(([k, d, x, y, w, t]) => keyGroup(k, act, part(["paddle", d]), tag(x, y, w, t))),
    b.parts.map(part),
    model.mark && s("path", { class: "mark", transform: b.mark, d: "M193 181.5C181 178 173 187 175.5 195.5C178 203 190 203 195.5 194C198 189 200 186 203 184C196 186 194 191 191 194.5C187 199 180.5 197 180 191C179.5 185 185 181 193 181.5Z" }),
    b.cross && s("g", { transform: `translate(${b.cross[0]} ${b.cross[1]}) scale(${b.cross[2]})` }, s("circle", { class: "well", r: 18.5 }),
      [4, 5, 6, 7].map((k, i) => keyGroup(k, act, s("path", { transform: `rotate(${i * 90})`, d: "M-5.5-5.5V-14.5Q-5.5-17 0-17T5.5-14.5V-5.5L0 0Z" }), s("path", { class: "arrow", transform: `rotate(${i * 90})`, d: "M0-14L2.5-10H-2.5Z" }), act && s("path", { class: "hit", transform: `rotate(${i * 90})`, d: "M0 0L-13.5-13.5A19 19 0 0 1 13.5-13.5Z" })))),
    b.keys.map(([k, x, y, r, t]) => keyGroup(k, act, s("circle", { cx: x, cy: y, r }), face(k, x, y, r, t), hit(x, y, 17, 17))),
    b.tagged && [b.tagged.map(([k, x, y, tx, ty, t]) => keyGroup(k, act, s("circle", { cx: x, cy: y, r: 6 }), act && s("path", { class: "lead", d: `M${x} ${y + 7}L${tx} ${ty - 8}` }), tag(tx, ty, ty > 300 ? 30 : 20, t))),
      s("path", { class: "glyph", d: "M179 245L182.5 248H181.500V251H176.500V248H175.500ZM196 245L198.2 247.500H196.600V249.500H195.400V247.500H193.800ZM192.8 249V251.500H199.200V249H198.200V250.500H193.800V249Z" })]);
}
const wheelArt = () => s("svg", { class: "wheel", viewBox: "0 8 375 355", "aria-hidden": "true" }, wheelBody());
const gate = (act) => s("svg", { class: "gate", viewBox: "10 4 182 152", role: "group", "aria-label": "Vites kutusu" }, s("path", { d: "M30 24V136M77 24V136M124 24V136M30 80H171V136" }), GEARS.map(([k, x, y, t]) => keyNode(k, x, y, 14, t, act)));
function board(act) {
  const wheelKeys = wheelBody(act);
  return h("section", { className: "panel board" },
    s("svg", { class: "wheel", viewBox: "0 8 375 355", role: "group", "aria-label": "Direksiyon şeması" }, wheelKeys),
    !modelOf() && h("p", { className: "note" }, `${modelName()} için çizim yok. Tuşların yeri seninkinden farklı olabilir, Test sayfasından bakabilirsin.`),
    h("div", { className: "under" }, gate(act), h("div", { className: "keysrow" }, [...[24, 23].filter((k) => !wheelKeys.querySelector(`[data-k="${k}"]`)), ...LOOSE].map((k) => button(KEYS[k], () => act(k), { id: "k-" + k, className: "pad", "data-k": k })))));
}

// ---------- Tuşlar ----------
function pageKeys() {
  const it = item(edit);
  if (!it.p) return [h("div", { className: "top" }, h("h1", {}, "Tuşlar")), needWheel("Bağlanınca direksiyonun tuşlarına buradan yeni görev verebilirsin. Oyun profillerinin tuşlarını şimdiden düzenleyebilirsin.")];
  const side = h("section", { className: "panel pick" }), b = board((k) => { key = k; capture = false; draw(); });
  const valueOf = (k) => item(edit).p.keys[k] ?? k;
  const nameOf = (v) => KEYS[v] || `Bilinmeyen (${v})`;
  const assign = async (k, v) => {
    capture = false;
    const cur = item(edit);
    await change(cur, () => wheel.writeKey(k, v), (p) => (p.keys[k] = v));
    if (page === "tus") draw();
  };
  const draw = () => {
    const focus = document.activeElement?.id, scroll = $("page").scrollTop;
    b.querySelectorAll("[data-k]").forEach((e) => {
      const k = Number(e.dataset.k);
      e.classList.toggle("on", k === key);
      e.classList.toggle("changed", valueOf(k) !== k);
      e.setAttribute("aria-label", KEYS[k] + (valueOf(k) !== k ? ", görevi " + nameOf(valueOf(k)) : ""));
      e.setAttribute("aria-pressed", String(k === key));
    });
    const now = valueOf(key), changed = TARGETS.filter((k) => valueOf(k) !== k);
    side.replaceChildren(
      h("div", { className: "now" }, h("div", {}, h("small", {}, "Seçili tuş"), h("h2", {}, KEYS[key]), h("p", {}, now === key ? "Kendi görevini yapıyor" : ["Basınca oyuna ", h("b", {}, nameOf(now)), " gider"])), now !== key && button("Varsayılana dön", () => assign(key, key), { id: "back", disabled: busy })),
      h("h3", {}, "Yeni görevini seç"),
      h("div", { className: "seg", role: "group", ariaLabel: "Görev türü" }, Object.entries(CHOICES).map(([c, [t]]) => button(t, () => { choice = c; capture = false; draw(); }, { id: "c-" + c, ariaPressed: String(choice === c) }))),
      choice === "klavye" ? button(capture ? "Klavyeden bir tuşa bas" : "Klavyeden basarak seç", () => { capture = !capture; draw(); }, { id: "cap", ariaPressed: String(capture) }) : "",
      h("div", {}, CHOICES[choice][1].map(([t, codes]) => h("div", { className: "group" }, h("small", {}, t), h("div", { className: "caps" }, codes.map((c) => button(KEYS[c], () => assign(key, c), { id: "s-" + c, ariaPressed: String(now === c), disabled: busy })))))),
      changed.length ? h("div", { className: "changes" }, h("h3", {}, "Değiştirilen tuşlar"), changed.map((k) => h("div", {}, h("span", {}, `${KEYS[k]}: ${nameOf(valueOf(k))}`), button("Sıfırla", () => assign(k, k), { className: "quiet", disabled: busy, ariaLabel: KEYS[k] + " tuşunu sıfırla" })))) : "");
    if (focus) $(focus)?.focus({ preventScroll: true });
    $("page").scrollTop = scroll;
  };
  captured = (code) => assign(key, code);
  draw();
  return [head(), h("div", { className: "cols assign" }, b, side)];
}
let captured = null;
addEventListener("keydown", (e) => {
  if (!capture || page !== "tus") return;
  e.preventDefault();
  e.stopPropagation();
  const code = FROM_CODE[e.code];
  if (code) captured(code); else say("Bu tuş direksiyona atanamıyor", "bad");
}, true);

// ---------- Pedallar ----------
const bend = (power) => () => DEFAULT_CURVE.map(([x]) => [x, Math.round(65535 * (x / 4095) ** power)]);
const RESPONSES = [["Yumuşak", bend(1.6)], ["Doğrusal", () => clone(DEFAULT_CURVE)], ["Çabuk", bend(0.6)]];
function pageCurves() {
  const it = item(edit);
  if (!it.p) return [h("div", { className: "top" }, h("h1", {}, "Pedallar")), needWheel("Bağlanınca gaz, fren ve debriyajın tepkisini buradan ayarlayabilirsin.")];
  const real = (c) => (c?.flat().some(Boolean) ? c : null);
  return [head(), h("section", { className: "panel" }, h("p", {}, "Pedala az basınca oyun ne kadar tepki versin? Hazır bir tepki seç ya da noktaları sürükleyerek kendin ayarla."),
    h("div", { className: "curves" }, ["5", "4", "3"].map((c) => {
      const box = h("div");
      const commit = (pts) => change(item(edit), () => wheel.writeCurve(c, pts), (p) => { if (pts) p.curves[c] = pts; else delete p.curves[c]; });
      const draw = () => {
        const mine = real(item(edit).p.curves[c]), pts = clone(mine || real(wheel?.profile.curves[c]) || DEFAULT_CURVE), kept = !mine && it.kind !== "live";
        box.replaceChildren(h("h3", {}, PEDALS[c]), h("small", {}, kept ? "Bu profil pedala dokunmaz, direksiyondaki eğri kalır" : describe(pts)),
          curve(PEDALS[c], pts, kept, async () => { await commit(pts); draw(); }),
          h("div", { className: "foot" }, RESPONSES.map(([name, make]) => button(name, async () => { await commit(make()); draw(); }, { className: "small", disabled: busy, ariaPressed: String(!kept && String(make()) === String(pts)) })), mine && it.kind !== "live" && button("Eğriyi çıkar", async () => { await commit(null); draw(); }, { className: "quiet" })));
      };
      draw();
      return box;
    })))];
}
function describe(pts) {
  const mid = pts.reduce((a, [x, y]) => a + y / 65535 - x / 4095, 0) / 4;
  return Math.abs(mid) < 0.02 ? "Bastığın kadar tepki verir" : mid > 0 ? "Az basınca bile güçlü tepki verir" : "Az basınca yumuşak, sona doğru güçlü";
}
function curve(name, pts, kept, commit) {
  const S = 200, X = 4095, Y = 65535;
  const line = s("polyline", { class: kept ? "kept" : "" });
  const marks = pts.map((_, i) => s("g", { class: "pt", tabindex: 0, role: "slider", "aria-label": `${name} noktası ${i + 1}`, "aria-valuemin": 0, "aria-valuemax": 100 }, s("circle", { class: "hit", r: 16 }), s("circle", { class: "dot", r: 7 })));
  const draw = () => {
    line.setAttribute("points", [[0, 0], ...pts, [X, Y]].map(([x, y]) => `${(x / X) * S},${S - (y / Y) * S}`).join(" "));
    pts.forEach(([x, y], i) => {
      marks[i].setAttribute("transform", `translate(${(x / X) * S} ${S - (y / Y) * S})`);
      marks[i].setAttribute("aria-valuenow", Math.round((y / Y) * 100));
      marks[i].setAttribute("aria-valuetext", `pedal yüzde ${Math.round((x / X) * 100)}, çıkış yüzde ${Math.round((y / Y) * 100)}`);
    });
  };
  const move = (i, x, y) => {
    const [lx, ly] = pts[i - 1] || [0, 0], [hx, hy] = pts[i + 1] || [X, Y], fit = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)));
    pts[i] = [fit(x, lx, hx), fit(y, ly, hy)];
    draw();
  };
  const svg = s("svg", { class: "curve", viewBox: "-10 -10 220 238" }, s("rect", { class: "frame", width: S, height: S, rx: 8 }), s("path", { class: "guide", d: `M50 0V200M100 0V200M150 0V200M0 50H200M0 100H200M0 150H200M0 200L200 0` }), s("text", { x: 0, y: 222 }, "Pedal boşta"), s("text", { x: S, y: 222, "text-anchor": "end" }, "Sonuna kadar basılı"), line, marks);
  marks.forEach((g, i) => {
    let moved = false;
    const done = () => { if (moved) { moved = false; commit(); } };
    g.onpointerdown = (e) => { if (!busy) g.setPointerCapture(e.pointerId); };
    g.onpointermove = (e) => {
      if (!g.hasPointerCapture(e.pointerId)) return;
      const r = svg.getBoundingClientRect(), k = 220 / r.width;
      move(i, (((e.clientX - r.left) * k - 10) / S) * X, ((S + 10 - (e.clientY - r.top) * k) / S) * Y);
      moved = true;
    };
    g.onlostpointercapture = done;
    g.onkeydown = (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!d || busy) return;
      e.preventDefault();
      move(i, pts[i][0] + (d[0] * X) / 50, pts[i][1] + (d[1] * Y) / 50);
      moved = true;
    };
    g.onkeyup = g.onblur = done;
  });
  draw();
  return svg;
}

// ---------- Test ----------
const BUTTONS = [["Yön tuşları", [4, 6, 7, 5]], ["Harfler", [8, 9, 10, 11]], ["Orta sıra", [0, 16, 17, 3]], ["Sol ve sağ sıra", [12, 14, 1, 2, 15, 13]], ["Kulakçık ve kol", [24, 23, 26, 25]]];
const SHORT = { 4: "↑", 5: "→", 6: "↓", 7: "←", 23: "Vites +", 24: "Vites −" };
let trial = null; // Test sayfası açıldığından beri görülen uç değerler ve basılan tuşlar.
const newTrial = () => ({ left: 0, right: 0, seen: new Set(), low: {} });
function pageTest() {
  trial = newTrial();
  const half = (wheel?.profile.params[0] || 900) / 2;
  const tube = (id, name) => h("div", {}, h("h3", {}, name), h("div", { className: "tube" }, h("i", { id: "b-" + id })), h("output", { id: "o-" + id }, "%0"), h("small", { id: "s-" + id }, "Boşta"));
  return [h("div", { className: "top" }, h("div", {}, h("h1", {}, "Test"), h("p", {}, wheel ? "Direksiyonu çevir, pedallara ve tuşlara bas. Hepsi burada anında görünür." : "Direksiyon bağlanınca dönüşü, pedalları ve bastığın her tuşu burada canlı görürsün.")),
      wheel && button("Baştan başla", renderPage, { id: "again" })),
    h("div", { className: "testcols" + (wheel ? "" : " off") },
      h("section", { className: "panel gauge" },
        s("svg", { class: "wheel", viewBox: "-20 -20 415 415", "aria-hidden": "true" }, s("path", { class: "ticks", d: range(0, 35).map((n) => { const t = (n * Math.PI) / 18, a = n % 9 ? 201 : 196; return `M${187.5 + a * Math.sin(t)} ${187.5 - a * Math.cos(t)}L${187.5 + 206 * Math.sin(t)} ${187.5 - 206 * Math.cos(t)}`; }).join("") }), s("path", { id: "sweep" }), wheelBody(undefined, true)),
        h("div", { className: "read" }, h("small", {}, "Direksiyon açısı"), h("output", { id: "o-angle", className: "angle" }, "0°"), h("h2", { id: "o-side" }, "Ortada"), h("p", { id: "o-turn" }, "Ortadan 0 tur")),
        h("div", { className: "scale" }, h("div", { className: "track" }, h("i", { id: "span" }), h("b", { id: "mark" })),
          h("div", { className: "marks" }, [-1, -0.5, 0, 0.5, 1].map((f) => h("span", {}, !f ? "Orta" : (f === -1 ? "Sol " : f === 1 ? "Sağ " : "") + Math.abs(Math.round(f * half)) + "°"))),
          h("div", { className: "ends" }, h("span", { id: "o-left" }, "Sola en çok 0°"), h("span", { id: "o-right" }, "Sağa en çok 0°")))),
      h("div", { className: "stack" },
        h("section", { className: "panel pedals" }, tube("clutch", "Debriyaj"), tube("brake", "Fren"), tube("acc", "Gaz")),
        h("section", { className: "panel shifter" }, h("div", {}, h("h3", {}, "Vites"), h("output", { id: "o-gear" }, "Boş")), gate())),
      h("section", { className: "panel buttons" }, h("div", { className: "now" }, h("div", {}, h("h2", {}, "Tuşlar"), h("p", { id: "o-keys" }, "Bastığın tuş yanar, denediğin tuş işaretli kalır")), h("output", { id: "o-count" }, "0 / 22 denendi")),
        h("div", { className: "sets" }, BUTTONS.map(([t, keys]) => h("div", {}, h("small", {}, t), h("div", { className: "caps" }, keys.map((k) => h("span", { className: "cap", "data-k": k, title: KEYS[k] }, SHORT[k] || KEYS[k]))))))))];
}
function showTest(d) {
  if (page !== "test" || !$("spin")) return;
  // Direksiyon dururken de bir iki adım oynar; o aralık sıfır sayılır.
  const half = wheel.profile.params[0] / 2, centre = Math.abs(d.angle - 128) <= 2, frac = centre ? 0 : Math.max(-1, (d.angle - 128) / 127);
  const deg = Math.round(frac * half), size = Math.abs(deg);
  trial.left = Math.max(trial.left, -deg);
  trial.right = Math.max(trial.right, deg);
  $("spin").style.transform = `rotate(${deg}deg)`;
  $("sweep").setAttribute("d", centre ? "" : sweepPath(deg));
  $("o-angle").textContent = size + "°";
  $("o-side").textContent = centre ? "Ortada" : deg > 0 ? "Sağa çevrili" : "Sola çevrili";
  $("o-turn").textContent = `Ortadan ${turns(size)} tur`;
  $("span").style.transform = `scaleX(${frac})`;
  $("mark").style.left = 50 + frac * 50 + "%";
  $("o-left").textContent = `Sola en çok ${trial.left}°`;
  $("o-right").textContent = `Sağa en çok ${trial.right}°`;
  for (const k of ["acc", "brake", "clutch"]) {
    const v = Math.round((d[k] / 255) * 100);
    trial.low[k] = Math.min(trial.low[k] ?? 100, v);
    $("b-" + k).style.transform = `scaleY(${v / 100})`;
    $("o-" + k).textContent = "%" + v;
    $("s-" + k).textContent = trial.low[k] > 90 ? "Hep dolu görünüyor" : v < 3 ? "Boşta" : v > 97 ? "Sonuna kadar" : "Basılı";
  }
  const gear = d.pressed.find((k) => k >= 27 && k <= 33);
  $("o-gear").textContent = !gear ? "Boş" : gear === 33 ? "Geri" : String(gear - 26);
  d.pressed.forEach((k) => k < 27 && trial.seen.add(k));
  $("page").querySelectorAll("[data-k]").forEach((e) => {
    const k = Number(e.dataset.k);
    e.classList.toggle("on", d.pressed.includes(k));
    e.classList.toggle("seen", trial.seen.has(k));
  });
  $("o-count").textContent = `${trial.seen.size} / 22 denendi`;
}
// Tepeden bulunduğu açıya kadar taranan yay; bir turu geçince dışarı kaymadan tam çember olur.
function sweepPath(deg) {
  const a = Math.min(Math.abs(deg), 359.9), t = (Math.sign(deg) * a * Math.PI) / 180;
  return `M187.5 -13.5A201 201 0 ${a > 180 ? 1 : 0} ${deg > 0 ? 1 : 0} ${187.5 + 201 * Math.sin(t)} ${187.5 - 201 * Math.cos(t)}`;
}

document.addEventListener("contextmenu", (e) => e.preventDefault());
render();
tell("load");
