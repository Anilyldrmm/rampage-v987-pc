using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Rampage V987 PC")]
[assembly: AssemblyProduct("Rampage V987 PC")]
[assembly: AssemblyVersion("2.2.0.0")]

static class Program
{
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);

    static readonly Assembly Self = Assembly.GetExecutingAssembly();
    public static readonly string LocalDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DireksiyonPC");

    [STAThread]
    static void Main()
    {
        bool first;
        using (new Mutex(true, "DireksiyonPC", out first))
        {
            if (!first) { ShowRunning(); return; }
            AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            {
                var data = Resource("lib/" + new AssemblyName(e.Name).Name + ".dll");
                return data == null ? null : Assembly.Load(data);
            };
            Application.EnableVisualStyles();
            Run();
        }
    }

    // WebView2 türleri, gömülü DLL'ler çözülebilir hâle geldikten sonra yüklenmeli.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run() { Application.Run(new MainWindow()); }

    static void ShowRunning()
    {
        foreach (var p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName))
            if (p.MainWindowHandle != IntPtr.Zero) { ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); }
    }

    public static byte[] Resource(string name)
    {
        using (var s = Self.GetManifestResourceStream(name))
        {
            if (s == null) return null;
            var m = new MemoryStream();
            s.CopyTo(m);
            return m.ToArray();
        }
    }
}

class MainWindow : Form
{
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int value, int size);

    const string Origin = "https://direksiyon.local/";
    readonly WebView2 view = new WebView2();
    readonly Ble ble;
    readonly Store store = new Store();

    public MainWindow()
    {
        Text = "Rampage V987 PC";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(0x14, 0x14, 0x15);
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1240, 800);
        MinimumSize = new Size(960, 640);
        StartPosition = FormStartPosition.CenterScreen;
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        ble = new Ble(Post);
        Load += async (s, e) => { try { await Start(); } catch (Exception ex) { Fail(ex); } };
        FormClosing += (s, e) => ble.Shutdown();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int dark = 1, caption = 0x100F0F;
        DwmSetWindowAttribute(Handle, 20, ref dark, 4);
        DwmSetWindowAttribute(Handle, 35, ref caption, 4);
    }

    async Task Start()
    {
        Directory.CreateDirectory(Program.LocalDir);
        // Store paketinde yükleyici exe'nin yanında gelir; tek dosyalık sürümde AppData'ya çıkarılır.
        var loaderDir = Path.GetDirectoryName(Application.ExecutablePath);
        if (!File.Exists(Path.Combine(loaderDir, "WebView2Loader.dll")))
        {
            loaderDir = Program.LocalDir;
            var loader = Path.Combine(loaderDir, "WebView2Loader.dll");
            try { File.WriteAllBytes(loader, Program.Resource("lib/WebView2Loader.dll")); }
            catch (IOException) { if (!File.Exists(loader)) throw; }
        }
        CoreWebView2Environment.SetLoaderDllFolderPath(loaderDir);
        var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.LocalDir, "WebView2"));
        await view.EnsureCoreWebView2Async(env);
        var core = view.CoreWebView2;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.AddWebResourceRequestedFilter(Origin + "*", CoreWebView2WebResourceContext.All);
        core.WebResourceRequested += (s, e) =>
        {
            var path = Uri.UnescapeDataString(new Uri(e.Request.Uri).AbsolutePath);
            var data = Program.Resource("ui" + path);
            e.Response = data == null
                ? env.CreateWebResourceResponse(null, 404, "Not Found", "")
                : env.CreateWebResourceResponse(new MemoryStream(data), 200, "OK", "Content-Type: " + Mime(path));
        };
        core.NavigationStarting += (s, e) => { if (!e.Uri.StartsWith(Origin)) e.Cancel = true; };
        core.NewWindowRequested += (s, e) => e.Handled = true;
        core.WebMessageReceived += async (s, e) => { if (e.Source.StartsWith(Origin)) await Receive(e.TryGetWebMessageAsString()); };
        core.Navigate(Origin + "index.html");
    }

    async Task Receive(string line)
    {
        int at = line.IndexOf(' ');
        string cmd = at < 0 ? line : line.Substring(0, at), arg = at < 0 ? "" : line.Substring(at + 1);
        try
        {
            switch (cmd)
            {
                case "load": Post("data " + store.Load()); break;
                case "save": store.Save(arg); break;
                case "corrupt": store.SetAside(); break;
                case "scan": await ble.Scan(); break;
                case "stop": ble.StopScan(); break;
                case "connect": await ble.Connect(arg); break;
                case "disconnect": ble.Close(); break;
                case "w": await ble.Write(arg); break;
            }
        }
        catch (Exception ex) { Post((cmd == "save" ? "savefail " : cmd == "scan" ? "scanfail " : "error ") + ex.Message); }
    }

    void Post(string line)
    {
        if (IsDisposed || !IsHandleCreated) return;
        try { BeginInvoke((Action)(() => { if (!IsDisposed && view.CoreWebView2 != null) view.CoreWebView2.PostWebMessageAsString(line); })); }
        catch (InvalidOperationException) { }
    }

    void Fail(Exception ex)
    {
        bool missing = ex is WebView2RuntimeNotFoundException;
        MessageBox.Show(this, missing
            ? "Bu bilgisayarda Microsoft Edge WebView2 kurulu değil.\n\nmicrosoft.com/webview2 adresinden \"Evergreen Runtime\" sürümünü kurup tekrar aç."
            : "Uygulama açılamadı.\n\n" + ex.Message, "Rampage V987 PC", MessageBoxButtons.OK, MessageBoxIcon.Error);
        Close();
    }

    static string Mime(string path)
    {
        switch (Path.GetExtension(path))
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".webp": return "image/webp";
            default: return "text/plain; charset=utf-8";
        }
    }
}

// Profiller exe'nin yanında durur ki klasörü kopyalamak yetsin; orası yazılamıyorsa AppData kullanılır.
class Store
{
    const string Name = "DireksiyonPC-profiller.json";
    static readonly string Beside = Path.Combine(Path.GetDirectoryName(Application.ExecutablePath), Name);
    static readonly string Fallback = Path.Combine(Program.LocalDir, Name);
    string file;

    public string Load()
    {
        file = File.Exists(Beside) || CanWriteBeside() ? Beside : Fallback;
        return File.Exists(file) ? File.ReadAllText(file, Encoding.UTF8) : "";
    }

    static bool CanWriteBeside()
    {
        var probe = Beside + ".deneme";
        try { File.WriteAllText(probe, ""); File.Delete(probe); return true; }
        catch (Exception) { return false; }
    }

    public void Save(string json)
    {
        try { Write(file, json); }
        catch (UnauthorizedAccessException) { file = Fallback; Write(file, json); }
    }

    // Önce geçici dosyaya yazar; yarıda kesilen kayıt eski profilleri bozmaz.
    static void Write(string path, string json)
    {
        var tmp = path + ".tmp";
        File.WriteAllText(tmp, json, new UTF8Encoding(false));
        if (File.Exists(path)) File.Replace(tmp, path, null); else File.Move(tmp, path);
    }

    public void SetAside()
    {
        if (File.Exists(file)) File.Copy(file, file + ".bozuk-" + DateTime.Now.ToString("yyyyMMdd-HHmmss"));
    }
}
