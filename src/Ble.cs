using System;
using System.Collections.Generic;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Threading.Tasks;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.Advertisement;
using Windows.Devices.Bluetooth.GenericAttributeProfile;

// Direksiyonla Bluetooth LE bağlantısı. Protokolü bilmez; paketleri arayüze taşır.
class Ble
{
    static readonly Guid Service = BluetoothUuidHelper.FromShortId(0xFFE0);
    static readonly Guid WriteChar = BluetoothUuidHelper.FromShortId(0xFFE1);
    static readonly Guid NotifyChar = BluetoothUuidHelper.FromShortId(0xFFE2);

    class Seen { public string Name = ""; public BluetoothAddressType Type; public DateTime Sent; }

    readonly Action<string> emit;
    readonly Dictionary<ulong, Seen> seen = new Dictionary<ulong, Seen>();
    readonly object gate = new object();
    BluetoothLEAdvertisementWatcher watcher;
    BluetoothLEDevice device;
    GattDeviceService service;
    GattCharacteristic tx, rx;
    int session;
    bool testing;

    public Ble(Action<string> emit) { this.emit = emit; }

    public async Task Scan()
    {
        StopScan();
        var adapter = await BluetoothAdapter.GetDefaultAsync();
        if (adapter == null || !adapter.IsLowEnergySupported) { emit("radio none"); return; }
        var radio = await adapter.GetRadioAsync();
        if (radio != null && radio.State != Windows.Devices.Radios.RadioState.On) { emit("radio off"); return; }
        var w = new BluetoothLEAdvertisementWatcher { ScanningMode = BluetoothLEScanningMode.Active };
        w.Received += OnAdvertisement;
        w.Stopped += (s, e) => { if (e.Error != BluetoothError.Success) emit("radio off"); };
        watcher = w;
        w.Start();
        emit("scanning");
    }

    public void StopScan()
    {
        var w = watcher;
        watcher = null;
        if (w == null) return;
        w.Received -= OnAdvertisement;
        try { w.Stop(); } catch (Exception) { }
    }

    void OnAdvertisement(BluetoothLEAdvertisementWatcher w, BluetoothLEAdvertisementReceivedEventArgs e)
    {
        string name;
        lock (gate)
        {
            Seen d;
            if (!seen.TryGetValue(e.BluetoothAddress, out d)) seen[e.BluetoothAddress] = d = new Seen();
            var fresh = e.Advertisement.LocalName;
            bool renamed = !string.IsNullOrEmpty(fresh) && fresh != d.Name;
            if (renamed) d.Name = fresh;
            d.Type = e.BluetoothAddressType;
            if (!renamed && (DateTime.UtcNow - d.Sent).TotalSeconds < 2) return;
            d.Sent = DateTime.UtcNow;
            name = d.Name;
        }
        emit("device " + e.BluetoothAddress.ToString("X12") + "|" + e.RawSignalStrengthInDBm + "|" + name);
    }

    public async Task Connect(string address)
    {
        StopScan();
        Close();
        int mine = session;
        ulong addr = Convert.ToUInt64(address, 16);
        Seen info;
        lock (gate) { if (!seen.TryGetValue(addr, out info)) info = new Seen(); }
        try
        {
            var job = Open(addr, info, mine);
            if (await Task.WhenAny(job, Task.Delay(20000)) != job) throw new Exception("Direksiyon 20 saniyede yanıt vermedi.");
            await job;
        }
        catch (Exception ex)
        {
            if (mine != session) return;
            Close();
            emit("failed " + ex.Message);
        }
    }

    async Task Open(ulong addr, Seen info, int mine)
    {
        var d = await BluetoothLEDevice.FromBluetoothAddressAsync(addr, info.Type);
        if (d == null) throw new Exception("Direksiyon bulunamadı. Açık olduğundan emin ol.");
        if (mine != session) { d.Dispose(); return; }
        device = d;
        var services = await d.GetGattServicesForUuidAsync(Service, BluetoothCacheMode.Uncached);
        if (mine != session) return;
        if (services.Status != GattCommunicationStatus.Success) throw new Exception("Direksiyona ulaşılamadı. Telefondaki uygulama bağlıysa kapat.");
        if (services.Services.Count == 0) throw new Exception("Bu cihaz desteklenen bir direksiyon değil.");
        service = services.Services[0];
        var chars = await service.GetCharacteristicsAsync(BluetoothCacheMode.Uncached);
        if (mine != session) return;
        if (chars.Status != GattCommunicationStatus.Success) throw new Exception("Direksiyonun ayar kanalı açılamadı (" + chars.Status + ").");
        foreach (var c in chars.Characteristics)
        {
            if (c.Uuid == WriteChar) tx = c;
            if (c.Uuid == NotifyChar) rx = c;
        }
        if (tx == null || rx == null) throw new Exception("Bu cihaz desteklenen bir direksiyon değil.");
        rx.ValueChanged += (s, e) => { if (mine == session) emit("rx " + Hex(e.CharacteristicValue.ToArray())); };
        var status = await rx.WriteClientCharacteristicConfigurationDescriptorAsync(GattClientCharacteristicConfigurationDescriptorValue.Notify);
        if (mine != session) return;
        if (status != GattCommunicationStatus.Success) throw new Exception("Direksiyon bildirimleri açılamadı (" + status + ").");
        d.ConnectionStatusChanged += (s, e) =>
        {
            if (mine != session || s.ConnectionStatus == BluetoothConnectionStatus.Connected) return;
            Close();
            emit("lost");
        };
        emit("connected " + addr.ToString("X12") + "|" + tx.CharacteristicProperties + "|" + (info.Name != "" ? info.Name : d.Name));
    }

    public async Task Write(string hex)
    {
        var c = tx;
        if (c == null) return;
        var b = new byte[hex.Length / 2];
        for (int i = 0; i < b.Length; i++) b[i] = Convert.ToByte(hex.Substring(i * 2, 2), 16);
        if (b[0] == 0x54) testing = b[1] == 1;
        try
        {
            bool quick = (c.CharacteristicProperties & GattCharacteristicProperties.WriteWithoutResponse) != 0;
            var status = await c.WriteValueAsync(b.AsBuffer(), quick ? GattWriteOption.WriteWithoutResponse : GattWriteOption.WriteWithResponse);
            if (status != GattCommunicationStatus.Success) emit("werr " + status);
        }
        catch (Exception ex) { emit("werr " + ex.Message); }
    }

    // Pencere kapanırken direksiyon test modunda bırakılmaz.
    public void Shutdown()
    {
        StopScan();
        if (testing) Task.Run(() => Write("5402")).Wait(800);
        Close();
    }

    public void Close()
    {
        session++;
        testing = false;
        tx = rx = null;
        var s = service; var d = device;
        service = null; device = null;
        try { if (s != null) s.Dispose(); if (d != null) d.Dispose(); } catch (Exception) { }
    }

    static string Hex(byte[] b) { return BitConverter.ToString(b).Replace("-", "").ToLowerInvariant(); }
}
