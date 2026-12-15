using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.Net.Http;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace AiDeskDisplay
{
    internal sealed class WindowsDisplay
    {
        private enum ViewMode { Full, Mini, Micro }

        private const string Origin = "https://ai-desk-display.example/";
        private const string Page = Origin + "index.html?desktop=1";
        private const string SettingsKey = @"Software\AIDeskDisplay\WindowsViewer";
        private const string Offline = "{\"quota_connected\":false,\"providers\":{}}";
        private static readonly Dictionary<string, string> ContentTypes = new Dictionary<string, string> {
            { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" }, { ".json", "application/json" },
            { ".png", "image/png" }, { ".webp", "image/webp" }
        };
        private readonly string content = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "viewer");
        private readonly Window window;
        private readonly Window miniWindow;
        private readonly ItemsControl miniRows;
        private readonly TextBlock miniMode;
        private readonly ToggleButton liveMode;
        private readonly ToggleButton pin;
        private readonly Grid viewport;
        private readonly TextBlock message;
        private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 32768 };
        private readonly HttpClient monitor = new HttpClient(new HttpClientHandler {
            AllowAutoRedirect = false, UseCookies = false, UseProxy = false
        }) { Timeout = TimeSpan.FromSeconds(3), MaxResponseContentBufferSize = 32768 };
        private readonly DispatcherTimer accessibility = new DispatcherTimer { Interval = TimeSpan.FromSeconds(3) };
        private WebView2 viewer;
        private TaskbarQuotas tray;
        private string catalog;
        private ViewMode mode;
        private bool closed, readingCompact;

        [STAThread]
        private static void Main()
        {
            const string instanceName = @"Local\AiDeskDisplay.WindowsViewer";
            using (var reopen = new EventWaitHandle(false, EventResetMode.AutoReset, instanceName + ".Open"))
            using (var owner = new Mutex(false, instanceName))
            {
                bool primary;
                try { primary = owner.WaitOne(0); }
                catch (AbandonedMutexException) { primary = true; }
                if (!primary)
                {
                    reopen.Set();
                    return;
                }

                RegisteredWaitHandle activation = null;
                try
                {
                    var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
                    var display = new WindowsDisplay();
                    app.MainWindow = display.window;
                    app.Startup += (sender, args) => display.ShowView(display.mode);
                    activation = ThreadPool.RegisterWaitForSingleObject(reopen, (state, timedOut) =>
                    {
                        if (!app.Dispatcher.HasShutdownStarted)
                            app.Dispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle,
                                new Action(() => display.ShowView(ViewMode.Full)));
                    }, null, Timeout.Infinite, false);
                    app.Run();
                }
                finally
                {
                    if (activation != null) activation.Unregister(null);
                    owner.ReleaseMutex();
                }
            }
        }

        private WindowsDisplay()
        {
            using (Stream layout = Assembly.GetExecutingAssembly().GetManifestResourceStream("AiDeskDisplay.Layout"))
                window = (Window)XamlReader.Load(layout);
            using (Stream layout = Assembly.GetExecutingAssembly().GetManifestResourceStream("AiDeskDisplay.MiniLayout"))
                miniWindow = (Window)XamlReader.Load(layout);

            miniRows = (ItemsControl)miniWindow.FindName("MiniRows");
            miniMode = (TextBlock)miniWindow.FindName("MiniMode");
            liveMode = (ToggleButton)window.FindName("LiveMode");
            pin = (ToggleButton)window.FindName("Pin");
            viewport = (Grid)window.FindName("Viewport");
            message = (TextBlock)window.FindName("Message");
            pin.Checked += (sender, args) => window.Topmost = true;
            pin.Unchecked += (sender, args) => window.Topmost = false;
            ((Button)window.FindName("Minimize")).Click += (sender, args) => window.WindowState = WindowState.Minimized;
            ((Button)window.FindName("Close")).Click += (sender, args) => window.Close();
            ((Button)window.FindName("Mini")).Click += (sender, args) => ShowView(ViewMode.Mini);
            ((Button)window.FindName("Micro")).Click += (sender, args) => ShowView(ViewMode.Micro);
            ((Button)miniWindow.FindName("Expand")).Click += (sender, args) => ShowView(ViewMode.Full);
            ((Button)miniWindow.FindName("Exit")).Click += (sender, args) => window.Close();
            var microItem = new MenuItem { Header = "Show Micro by the clock" };
            microItem.Click += (sender, args) => ShowView(ViewMode.Micro);
            miniWindow.ContextMenu = new ContextMenu();
            miniWindow.ContextMenu.Items.Add(microItem);
            PropertyChangedEventHandler workAreaChanged = (sender, args) =>
            {
                if (mode == ViewMode.Mini && args.PropertyName == "WorkArea")
                    miniWindow.Dispatcher.BeginInvoke(new Action(DockMini));
            };
            SystemParameters.StaticPropertyChanged += workAreaChanged;
            Restore();
            UpdateMode();
            RoutedEventHandler modeChanged = (sender, args) =>
            {
                UpdateMode();
                if (viewer != null && viewer.CoreWebView2 != null)
                    viewer.CoreWebView2.Navigate(Page);
            };
            liveMode.Checked += modeChanged;
            liveMode.Unchecked += modeChanged;
            window.Closing += (sender, args) => Save();
            window.Closed += (sender, args) =>
            {
                closed = true;
                accessibility.Stop();
                SystemParameters.StaticPropertyChanged -= workAreaChanged;
                if (tray != null) tray.Dispose();
                miniWindow.Close();
                if (viewer != null) viewer.Dispose();
                monitor.Dispose();
            };
            accessibility.Tick += async (sender, args) =>
            {
                try
                {
                    if (mode != ViewMode.Full)
                    {
                        await RefreshCompact();
                        return;
                    }
                    if (viewer == null || viewer.CoreWebView2 == null) return;
                    string value = await viewer.ExecuteScriptAsync(@"(() => {
                        if (!document.body?.classList.contains('stage-on')) return 'Opening scenes.';
                        const text = [...document.querySelectorAll('.pq-week .pq-value strong')].map(x => x.textContent);
                        const shown = text.some(x => /\d/.test(x));
                        return 'Animated scene. ' + (shown ? 'Quota values visible.' : 'Quota values unavailable.');
                    })()");
                    if (!closed) AutomationProperties.SetHelpText(window, json.Deserialize<string>(value));
                }
                catch (InvalidOperationException) { }
            };
        }

        private async void ShowView(ViewMode next)
        {
            if (closed) return;
            mode = next;
            accessibility.Start();
            if (next != ViewMode.Micro && tray != null) tray.Hide();
            if (next != ViewMode.Mini && miniWindow.IsVisible) miniWindow.Hide();
            if (next == ViewMode.Full)
            {
                window.Show();
                if (window.WindowState == WindowState.Minimized) window.WindowState = WindowState.Normal;
                window.Activate();
                if (viewer == null) await OpenViewer();
                else viewer.Visibility = Visibility.Visible;
                return;
            }

            if (viewer != null) viewer.Visibility = Visibility.Collapsed;
            if (window.IsVisible) window.Hide();
            bool sample = liveMode.IsChecked != true;
            RenderCompact(sample ? json.Deserialize<FeedSnapshot>(Sample()) : null, sample);
            if (next == ViewMode.Mini)
            {
                DockMini();
                miniWindow.Show();
            }
            else
            {
                if (tray == null)
                    tray = new TaskbarQuotas(() => ShowView(ViewMode.Mini), () => ShowView(ViewMode.Full), () => window.Close());
                tray.Show((QuotaRow[])miniRows.ItemsSource);
            }
            await RefreshCompact();
        }

        private void DockMini()
        {
            if (closed) return;
            const double gap = 6;
            Rect work = SystemParameters.WorkArea;
            miniWindow.Left = Math.Max(work.Left, work.Right - miniWindow.Width - gap);
            miniWindow.Top = Math.Max(work.Top, work.Bottom - miniWindow.Height - gap);
        }

        private async Task RefreshCompact()
        {
            if (closed || readingCompact || mode == ViewMode.Full) return;
            readingCompact = true;
            try
            {
                bool sample = liveMode.IsChecked != true;
                string data = sample ? Sample() : await ReadMonitor();
                if (closed || mode == ViewMode.Full || sample != (liveMode.IsChecked != true)) return;
                FeedSnapshot snapshot = null;
                try { snapshot = json.Deserialize<FeedSnapshot>(data); }
                catch (ArgumentException) { }
                catch (InvalidOperationException) { }
                RenderCompact(snapshot, sample);
            }
            finally { readingCompact = false; }
        }

        private void RenderCompact(FeedSnapshot snapshot, bool sample)
        {
            long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var data = snapshot ?? new FeedSnapshot();
            var readings = new[]
            {
                new QuotaRow("Codex", (DrawingImage)miniWindow.FindResource("CodexMark"), data.Provider("codex"), now, sample),
                new QuotaRow("Claude", (DrawingImage)miniWindow.FindResource("ClaudeMark"), data.Provider("claude"), now, sample),
                new QuotaRow("Gemini", (DrawingImage)miniWindow.FindResource("GeminiMark"), data.Provider("gemini"), now, sample)
            };
            miniMode.Text = sample ? "Sample data" : "Live data";
            miniRows.ItemsSource = readings;
            if (mode == ViewMode.Micro && tray != null) tray.Refresh(readings);
        }

        private void UpdateMode()
        {
            liveMode.Content = liveMode.IsChecked == true ? "Live data" : "Sample data";
            AutomationProperties.SetName(liveMode, liveMode.IsChecked == true ? "Show sample data" : "Show live data");
        }

        private async Task OpenViewer()
        {
            try
            {
                catalog = File.ReadAllText(Path.Combine(content, "catalog.json"));
                string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                              "AIDeskDisplay", "WindowsViewer");
                viewer = new WebView2 { DefaultBackgroundColor = System.Drawing.Color.FromArgb(17, 22, 30) };
                viewport.Children.Add(viewer);
                var environment = await CoreWebView2Environment.CreateAsync(null, profile);
                if (closed) return;
                await viewer.EnsureCoreWebView2Async(environment);
                if (closed) return;
                var core = viewer.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.NavigationStarting += (sender, args) => args.Cancel = args.Uri != Page;
                core.NewWindowRequested += (sender, args) => args.Handled = true;
                core.DownloadStarting += (sender, args) => args.Cancel = true;
                core.PermissionRequested += (sender, args) => args.State = CoreWebView2PermissionState.Deny;
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
                core.WebResourceRequested += Route;
                core.Navigate(Page);
                message.Visibility = Visibility.Collapsed;
            }
            catch (Exception error)
            {
                if (closed) return;
                if (viewer != null)
                {
                    viewport.Children.Remove(viewer);
                    viewer.Dispose();
                    viewer = null;
                }
                message.Text = error is WebView2RuntimeNotFoundException
                    ? "Install Microsoft Edge WebView2 Runtime and reopen AI Desk Display."
                    : "The scene viewer could not start. Try reinstalling AI Desk Display.";
            }
        }

        private async void Route(object sender, CoreWebView2WebResourceRequestedEventArgs args)
        {
            var core = (CoreWebView2)sender;
            string uri = args.Request.Uri;
            if (!uri.StartsWith(Origin, StringComparison.Ordinal) || args.Request.Method != "GET")
            {
                args.Response = core.Environment.CreateWebResourceResponse(null, 403, "Forbidden", "");
                return;
            }
            string path = new Uri(uri).AbsolutePath;
            if (path == "/api/scenes")
                args.Response = Response(core, catalog);
            else if (path == "/api/status")
            {
                using (var answer = args.GetDeferral())
                {
                    string data = liveMode.IsChecked == true ? await ReadMonitor() : Sample();
                    if (!closed) args.Response = Response(core, data);
                }
            }
            else
                args.Response = OpenResource(core, path);
        }

        private CoreWebView2WebResourceResponse OpenResource(CoreWebView2 core, string path)
        {
            string kind;
            if (Regex.IsMatch(path, @"^/(index\.html|[a-z0-9-]+\.(js|css)|assets/(scene|thumb)-[a-z0-9-]+\.(png|webp|json))$")
                && ContentTypes.TryGetValue(Path.GetExtension(path), out kind))
            {
                string file = Path.Combine(content, path.Substring(1));
                try
                {
                    return core.Environment.CreateWebResourceResponse(File.OpenRead(file), 200, "OK",
                        "Content-Type: " + kind + "\r\nX-Content-Type-Options: nosniff");
                }
                catch (IOException) { }
            }
            return core.Environment.CreateWebResourceResponse(null, 404, "Not Found", "");
        }

        private static CoreWebView2WebResourceResponse Response(CoreWebView2 core, string data)
        {
            return core.Environment.CreateWebResourceResponse(new MemoryStream(Encoding.UTF8.GetBytes(data)), 200, "OK",
                "Content-Type: application/json; charset=utf-8\r\nCache-Control: no-store");
        }

        private async Task<string> ReadMonitor()
        {
            try
            {
                using (var request = new HttpRequestMessage(HttpMethod.Get, "http://127.0.0.1:8787/desktop/status"))
                {
                    request.Headers.Add("X-AI-Desk-Client", "windows-v1");
                    using (var response = await monitor.SendAsync(request))
                    {
                        if (!response.IsSuccessStatusCode) return Offline;
                        string body = await response.Content.ReadAsStringAsync();
                        var data = json.Deserialize<Dictionary<string, object>>(body);
                        object protocol;
                        return data != null && data.TryGetValue("desktop_protocol", out protocol) && Equals(protocol, 1) ? body : Offline;
                    }
                }
            }
            catch (Exception error)
            {
                if (!(error is HttpRequestException || error is TaskCanceledException || error is ArgumentException
                      || error is InvalidOperationException))
                    throw;
                return Offline;
            }
        }

        private string Sample()
        {
            long now = DateTimeOffset.Now.ToUnixTimeSeconds();
            return json.Serialize(new { demo = true, quota_connected = true, providers = new {
                codex = new { weekly = new { remaining = 68, resets_at = now + 440000 } },
                claude = new { weekly = new { remaining = 38, resets_at = now + 270000 },
                               session = new { remaining = 72, resets_at = now + 7900 } },
                gemini = new { weekly = new { remaining = 84, resets_at = now + 500000 },
                               session = new { remaining = 64, resets_at = now + 12200 } }
            } });
        }

        private void Restore()
        {
            Rect work = SystemParameters.WorkArea;
            window.WindowStartupLocation = WindowStartupLocation.Manual;
            window.Left = work.Right - window.Width - 16;
            window.Top = work.Top + 16;
            using (var key = Registry.CurrentUser.OpenSubKey(SettingsKey))
            {
                if (key == null) return;
                liveMode.IsChecked = Equals(key.GetValue("Live"), 1);
                pin.IsChecked = Equals(key.GetValue("Pinned"), 1);
                var savedMode = key.GetValue("ViewMode");
                if (savedMode is int && Enum.IsDefined(typeof(ViewMode), savedMode))
                    mode = (ViewMode)(int)savedMode;
                var saved = key.GetValue("Bounds") as string;
                if (String.IsNullOrEmpty(saved)) return;
                try
                {
                    Rect bounds = Rect.Parse(saved);
                    var screen = new Rect(SystemParameters.VirtualScreenLeft, SystemParameters.VirtualScreenTop,
                                          SystemParameters.VirtualScreenWidth, SystemParameters.VirtualScreenHeight);
                    var header = new Rect(bounds.Left, bounds.Top, bounds.Width, 33);
                    var visible = Rect.Intersect(header, screen);
                    if (visible.Width < 110 || visible.Height < 27 || bounds.Width > screen.Width || bounds.Height > screen.Height) return;
                    window.Left = bounds.Left;
                    window.Top = bounds.Top;
                    window.Width = Math.Max(window.MinWidth, bounds.Width);
                    window.Height = Math.Max(window.MinHeight, bounds.Height);
                }
                catch (FormatException) { }
                catch (ArgumentException) { }
            }
        }

        private void Save()
        {
            using (var key = Registry.CurrentUser.CreateSubKey(SettingsKey))
            {
                if (key == null) return;
                Rect bounds = window.RestoreBounds;
                if (!bounds.IsEmpty) key.SetValue("Bounds", bounds.ToString(CultureInfo.InvariantCulture));
                key.SetValue("Pinned", window.Topmost ? 1 : 0, RegistryValueKind.DWord);
                key.SetValue("Live", liveMode.IsChecked == true ? 1 : 0, RegistryValueKind.DWord);
                key.SetValue("ViewMode", (int)mode, RegistryValueKind.DWord);
            }
        }
    }
}
