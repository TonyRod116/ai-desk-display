using System;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;

namespace AiDeskDisplay
{
    internal sealed class TaskbarOverlay : IDisposable
    {
        private readonly DispatcherTimer timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
        private readonly HwndSource[] layers = new HwndSource[3];
        private readonly Rect[] lastBounds = new Rect[3];
        private readonly QuotaRow[] lastRows = new QuotaRow[3];
        private readonly Action<int[], QuotaRow[]> alignIcons;
        private QuotaRow[] rows;
        private string[] labels, initialNames;
        private int iconSize, generation;
        private bool active, reading, aligned;
        private DateTime startedAt;

        internal TaskbarOverlay(Action<int[], QuotaRow[]> alignIcons)
        {
            this.alignIcons = alignIcons;
            timer.Tick += LocateCells;
        }

        internal void Update(QuotaRow[] readings, string[] tooltips, string[] names, int size)
        {
            if (size != iconSize) Array.Clear(lastRows, 0, lastRows.Length);
            rows = readings;
            labels = tooltips;
            initialNames = names;
            iconSize = size;
        }

        internal void Show()
        {
            active = true;
            aligned = false;
            timer.Start();
            LocateCells(this, EventArgs.Empty);
        }

        internal void Hide()
        {
            active = false;
            generation++;
            timer.Stop();
            HideLayers();
        }

        private async void LocateCells(object sender, EventArgs args)
        {
            if (!active || labels == null) return;
            if (HideForFullscreen()) return;
            if (reading)
            {
                if (DateTime.UtcNow - startedAt > TimeSpan.FromSeconds(2)) HideLayers();
                return;
            }
            reading = true;
            startedAt = DateTime.UtcNow;
            int current = generation;
            int currentSize = iconSize;
            string[] requested = labels;
            string[] previousNames = initialNames;
            try
            {
                // Explorer's accessibility server can be slow. It must not block the app dispatcher.
                Rect[] cells = await Task.Run(() => ReadVisibleCells(requested, previousNames, currentSize));
                if (!active || generation != current || !ReferenceEquals(requested, labels)) return;
                if (HideForFullscreen()) return;
                if (!aligned && cells.All(cell => !cell.IsEmpty))
                {
                    aligned = true;
                    var natural = Enumerable.Range(0, cells.Length);
                    var ordered = natural.OrderBy(i => cells[i].Top).ThenBy(i => cells[i].Left).ToArray();
                    if (!ordered.SequenceEqual(natural))
                    {
                        alignIcons(ordered, rows);
                        return;
                    }
                }
                for (int i = 0; i < cells.Length; i++)
                    ShowCell(i, cells[i]);
            }
            catch (Exception error)
            {
                if (!(error is ElementNotAvailableException || error is COMException ||
                      error is InvalidOperationException || error is ArgumentException))
                    throw;
                if (active && generation == current) HideLayers();
            }
            finally { reading = false; }
        }

        private bool HideForFullscreen()
        {
            IntPtr foreground = GetForegroundWindow();
            if (foreground == IntPtr.Zero || foreground == GetShellWindow() ||
                !IsWindowVisible(foreground) || IsIconic(foreground))
                return false;
            const int caption = 0x00C00000;
            if (IsZoomed(foreground) && (GetWindowLong(foreground, -16) & caption) == caption)
                return false;

            IntPtr taskbar;
            MonitorInfo monitor;
            if (!TryGetTaskbarMonitor(out taskbar, out monitor) || foreground == taskbar)
                return false;
            const int extendedFrameBounds = 9;
            NativeRect frame;
            if (DwmGetWindowAttribute(foreground, extendedFrameBounds, out frame, Marshal.SizeOf(typeof(NativeRect))) != 0
                && !GetWindowRect(foreground, out frame))
                return false;
            if (!CoversMonitor(frame.Bounds, monitor.Screen.Bounds))
                return false;

            HideLayers();
            return true;
        }

        internal static bool CoversMonitor(Rect window, Rect screen)
        {
            const double tolerance = 1;
            return !window.IsEmpty && !screen.IsEmpty
                && window.Left <= screen.Left + tolerance && window.Top <= screen.Top + tolerance
                && window.Right >= screen.Right - tolerance && window.Bottom >= screen.Bottom - tolerance;
        }

        private static bool TryGetTaskbarMonitor(out IntPtr taskbar, out MonitorInfo monitor)
        {
            taskbar = FindWindow("Shell_TrayWnd", null);
            monitor = new MonitorInfo { Size = Marshal.SizeOf(typeof(MonitorInfo)) };
            return taskbar != IntPtr.Zero && IsWindowVisible(taskbar)
                && GetMonitorInfo(MonitorFromWindow(taskbar, 2), ref monitor);
        }

        private static Rect[] ReadVisibleCells(string[] requested, string[] initialNames, int iconPixels)
        {
            var cells = Enumerable.Repeat(Rect.Empty, requested.Length).ToArray();
            IntPtr taskbar;
            MonitorInfo monitor;
            NativeRect rect;
            if (!TryGetTaskbarMonitor(out taskbar, out monitor) || !GetWindowRect(taskbar, out rect))
                return cells;

            var filter = new AndCondition(
                new PropertyCondition(AutomationElement.AutomationIdProperty, "NotifyItemIcon"),
                new PropertyCondition(AutomationElement.IsOffscreenProperty, false));
            var bar = AutomationElement.FromHandle(taskbar);
            if (bar == null) return cells;
            var seen = new bool[requested.Length];
            int maxCell = Math.Max(96, iconPixels * 4);
            foreach (AutomationElement element in bar.FindAll(TreeScope.Descendants, filter))
            {
                var info = element.Current;
                int index = -1;
                for (int i = 0; i < requested.Length; i++)
                    if (MatchesTrayName(requested[i], info.Name, initialNames[i]))
                    {
                        index = i;
                        break;
                    }
                Rect bounds = info.BoundingRectangle;
                if (index < 0 || bounds.IsEmpty || bounds.Width < 12 || bounds.Width > maxCell ||
                    bounds.Height < 12 || bounds.Height > maxCell || !rect.Bounds.Contains(bounds) ||
                    !monitor.Screen.Bounds.Contains(bounds))
                    continue;
                cells[index] = seen[index] ? Rect.Empty : bounds;
                seen[index] = true;
            }
            return cells;
        }

        internal static bool MatchesTrayName(string tooltip, string name, string initialName = null)
        {
            string expected = NormalizeLabel(tooltip);
            string actual = NormalizeLabel(name);
            string heading = tooltip.Split(new[] { "\r\n" }, StringSplitOptions.None)[0];
            if (actual == expected || actual == heading) return true;

            // Windows can append the current tooltip to the text it cached when the icon was added.
            int divider = heading.IndexOf(" · ", StringComparison.Ordinal);
            return divider > 0 && actual.EndsWith(" " + expected, StringComparison.Ordinal)
                && (actual.StartsWith(heading.Substring(0, divider + 3), StringComparison.Ordinal)
                    || (initialName != null && actual.StartsWith(initialName + " · ", StringComparison.Ordinal)));
        }

        private static string NormalizeLabel(string label)
        {
            return string.Join(" ", label.Split((char[])null, StringSplitOptions.RemoveEmptyEntries));
        }

        private void ShowCell(int index, Rect bounds)
        {
            QuotaRow row = rows[index];
            if (bounds.IsEmpty || !row.WeeklyAvailable)
            {
                if (layers[index] != null) ShowWindow(layers[index].Handle, 0);
                return;
            }
            var layer = layers[index];
            if (layer == null)
                layers[index] = layer = CreateLayer(bounds);
            Place(layer, bounds);
            if (lastBounds[index] == bounds && ReferenceEquals(lastRows[index], row)) return;
            Matrix dpi = layer.CompositionTarget.TransformToDevice;
            var root = new ContainerVisual { Transform = new ScaleTransform(1 / dpi.M11, 1 / dpi.M22) };
            root.Children.Add(DrawCell(row, bounds.Width, bounds.Height, iconSize));
            layer.RootVisual = root;
            lastBounds[index] = bounds;
            lastRows[index] = row;
        }

        internal static HwndSource CreateLayer(Rect bounds)
        {
            // A layered, nonactivating tool window. WS_EX_TRANSPARENT passes clicks to Explorer.
            return new HwndSource(new HwndSourceParameters("AI Desk Display · Taskbar quota")
            {
                WindowStyle = unchecked((int)0x80000000),
                ExtendedWindowStyle = 0x08000000 | 0x00000080 | 0x00000020,
                UsesPerPixelTransparency = true,
                PositionX = (int)bounds.X, PositionY = (int)bounds.Y,
                Width = (int)bounds.Width, Height = (int)bounds.Height
            });
        }

        internal static void Place(HwndSource layer, Rect bounds)
        {
            SetWindowPos(layer.Handle, new IntPtr(-1), (int)bounds.X, (int)bounds.Y,
                (int)bounds.Width, (int)bounds.Height, 0x0010 | 0x0200 | 0x0040);
        }

        internal static DrawingVisual DrawCell(QuotaRow row, double width, double height, double iconSize)
        {
            var visual = new DrawingVisual();
            using (var canvas = visual.RenderOpen())
            {
                if (!row.WeeklyAvailable) return visual;
                const double timeWidth = 3;
                var cell = new Rect(1, 0, width - 1 - timeWidth, height);
                var mark = (GeometryDrawing)row.Mark.Drawing;
                var ink = mark.Pen == null ? mark.Geometry.CloneCurrentValue() : mark.Geometry.GetWidenedPathGeometry(mark.Pen);
                var box = mark.Bounds;
                Rect logo = TaskbarQuotas.MarkBounds(row.Mark, width, height, iconSize);
                double sx = logo.Width / box.Width, sy = logo.Height / box.Height;
                ink.Transform = new MatrixTransform(sx, 0, 0, sy, logo.X - box.X * sx, logo.Y - box.Y * sy);

                // Give each reading a neutral backing even when Explorer's own background is clear.
                var backing = new RectangleGeometry(new Rect(0.5, 0, width - 0.5, height), 3, 3);
                canvas.DrawGeometry(Gray(27, 26), null, Geometry.Combine(backing, ink, GeometryCombineMode.Exclude, null));
                double filled = row.Remaining == 0 ? 0 : Math.Max(1, Math.Round(height * row.Remaining / 100));
                double fillTop = height - Math.Max(1, filled);
                byte opacity = (byte)(94 + Math.Round(32 * Math.Max(0, 1 - row.Remaining / 25)));
                canvas.PushClip(Geometry.Combine(new RectangleGeometry(cell), ink, GeometryCombineMode.Exclude, null));
                if (filled > 0)
                    canvas.DrawRectangle(Gray(181, opacity), null, new Rect(cell.Left, fillTop, cell.Width, filled));
                // A narrow light and dark edge separates the fill from either wallpaper tone.
                if (fillTop >= 1)
                    canvas.DrawRectangle(Gray(63, 115), null, new Rect(cell.Left, fillTop - 1, cell.Width, 1));
                canvas.DrawRectangle(Gray(175, 96), null, new Rect(cell.Left, fillTop, cell.Width, 1));
                canvas.Pop();
                double timeHeight = Math.Max(1, Math.Round(height * row.WeeklyTimeFraction));
                canvas.DrawRectangle(Gray(42, 210), null, new Rect(width - timeWidth, height - timeHeight, 1, timeHeight));
                canvas.DrawRectangle(Gray(190, 215), null, new Rect(width - timeWidth + 1, height - timeHeight, timeWidth - 1, timeHeight));
                if (row.SessionParts != null)
                {
                    double left = width * .15, step = width * .7 / 5;
                    for (int i = 0; i < row.SessionParts.Length; i++)
                    {
                        double x = left + i * step;
                        canvas.DrawRectangle(Gray(38, 146), null, new Rect(x, height - 4, step - 1, 2));
                        canvas.DrawRectangle(Gray(200, 155), null, new Rect(x, height - 4, (step - 1) * row.SessionParts[i], 2));
                    }
                }
            }
            return visual;
        }

        private static SolidColorBrush Gray(byte shade, byte opacity)
        {
            return new SolidColorBrush(Color.FromArgb(opacity, shade, shade, shade));
        }

        private void HideLayers()
        {
            foreach (var layer in layers)
                if (layer != null) ShowWindow(layer.Handle, 0);
        }

        public void Dispose()
        {
            Hide();
            timer.Tick -= LocateCells;
            foreach (var layer in layers)
                if (layer != null) layer.Dispose();
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct NativeRect
        {
            public int Left, Top, Right, Bottom;
            internal Rect Bounds { get { return new Rect(Left, Top, Math.Max(0, Right - Left), Math.Max(0, Bottom - Top)); } }
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MonitorInfo
        {
            public int Size;
            public NativeRect Screen, Work;
            public uint Flags;
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern IntPtr FindWindow(string className, string title);
        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")]
        private static extern IntPtr GetShellWindow();
        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hwnd);
        [DllImport("user32.dll")]
        private static extern bool IsZoomed(IntPtr hwnd);
        [DllImport("user32.dll")]
        private static extern int GetWindowLong(IntPtr hwnd, int index);
        [DllImport("dwmapi.dll")]
        private static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out NativeRect value, int size);
        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hwnd, out NativeRect rect);
        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
        [DllImport("user32.dll")]
        private static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int width, int height, uint flags);
        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hwnd, int command);
    }
}
