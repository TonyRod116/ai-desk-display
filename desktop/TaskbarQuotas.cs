using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Drawing = System.Drawing;
using Forms = System.Windows.Forms;

namespace AiDeskDisplay
{
    internal sealed class TaskbarQuotas : IDisposable
    {
        private readonly Forms.NotifyIcon[] icons = new Forms.NotifyIcon[3];
        private readonly string[] initialNames = new string[3];
        private readonly Forms.ContextMenuStrip menu = new Forms.ContextMenuStrip();
        private readonly TaskbarOverlay overlay;

        internal TaskbarQuotas(Action showMini, Action showFull, Action close)
        {
            overlay = new TaskbarOverlay(AlignIcons);
            menu.Items.Add("Mini panel", null, (sender, args) => showMini());
            menu.Items.Add("Animated view", null, (sender, args) => showFull());
            menu.Items.Add(new Forms.ToolStripSeparator());
            menu.Items.Add("Close AI Desk Display", null, (sender, args) => close());
            for (int i = 0; i < icons.Length; i++)
            {
                var icon = new Forms.NotifyIcon { ContextMenuStrip = menu };
                icon.MouseClick += (sender, args) =>
                {
                    if (args.Button == Forms.MouseButtons.Left) showMini();
                };
                icons[i] = icon;
            }
        }

        internal int VisibleCount { get { return icons.Count(icon => icon.Visible); } }

        internal void Show(QuotaRow[] readings)
        {
            Refresh(readings);
            // Explorer adds the visible notification icons from right to left.
            for (int i = icons.Length - 1; i >= 0; i--)
                icons[i].Visible = true;
            overlay.Show();
        }

        internal void Hide()
        {
            overlay.Hide();
            foreach (var icon in icons)
                icon.Visible = false;
        }

        private void AlignIcons(int[] order, QuotaRow[] readings)
        {
            // Reuse Explorer's saved slots and leave other notification icons alone.
            var previousIcons = icons.ToArray();
            var previousNames = initialNames.ToArray();
            for (int i = 0; i < order.Length; i++)
            {
                icons[i] = previousIcons[order[i]];
                initialNames[i] = previousNames[order[i]];
            }
            Refresh(readings, redrawIcons: true);
        }

        internal void Refresh(QuotaRow[] readings, bool redrawIcons = false)
        {
            int size = Math.Max(16, Forms.SystemInformation.SmallIconSize.Width);
            for (int i = 0; i < icons.Length; i++)
            {
                var entry = icons[i];
                var reading = readings[i];
                if (initialNames[i] == null) initialNames[i] = reading.Name;
                string text = Tooltip(reading);
                var previous = entry.Icon;
                if (redrawIcons || previous == null || previous.Width != size)
                {
                    using (var bitmap = DrawIcon(reading, size))
                    {
                        IntPtr handle = bitmap.GetHicon();
                        try
                        {
                            using (var icon = Drawing.Icon.FromHandle(handle))
                                entry.Icon = (Drawing.Icon)icon.Clone();
                        }
                        finally { DestroyIcon(handle); }
                    }
                    if (previous != null) previous.Dispose();
                }
                if (entry.Text != text) entry.Text = text;
            }
            overlay.Update(readings, icons.Select(icon => icon.Text).ToArray(), initialNames.ToArray(), size);
        }

        internal static string Tooltip(QuotaRow reading)
        {
            bool aged = reading.WeeklyReading.EndsWith("\u00b7", StringComparison.Ordinal);
            string title = reading.Name + (reading.IsSample ? " · sample" :
                aged ? " · last read" : reading.WeeklyAvailable ? " · left" : " · no data");
            string week = "7d " + reading.WeeklyReading.TrimEnd('\u00b7');
            string session = "5h " + (reading.SessionReading ?? "\u2014");
            string tooltip = title + "\r\n" + TooltipRow(week, reading.WeeklyResetIn, " · reset ")
                + "\r\n" + TooltipRow(session, reading.SessionResetIn, " · reset ");
            if (tooltip.Length > 63)
                tooltip = title + "\r\n" + TooltipRow(week, reading.WeeklyResetIn, " \u21bb ")
                    + "\r\n" + TooltipRow(session, reading.SessionResetIn, " \u21bb ");
            return tooltip.Length <= 63 ? tooltip : tooltip.Substring(0, 63);
        }

        private static string TooltipRow(string quota, string reset, string separator)
        {
            return reset == null ? quota : quota + separator + reset;
        }

        internal static Drawing.Bitmap DrawIcon(QuotaRow reading, int size)
        {
            var visual = new DrawingVisual();
            using (var canvas = visual.RenderOpen())
            {
                canvas.DrawImage(reading.Mark, MarkBounds(reading.Mark, size, size, size));
            }
            return Rasterize(visual, size, size);
        }

        internal static Rect MarkBounds(DrawingImage mark, double width, double height, double iconSize)
        {
            double scale = Math.Min(iconSize * .82 / mark.Width, iconSize * .78 / mark.Height);
            double w = mark.Width * scale, h = mark.Height * scale;
            return new Rect((width - w) / 2, (height - h) / 2, w, h);
        }

        internal static Drawing.Bitmap Rasterize(Visual visual, int width, int height)
        {
            var raster = new RenderTargetBitmap(width, height, 96, 96, PixelFormats.Pbgra32);
            raster.Render(visual);
            var encoder = new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(raster));
            using (var buffer = new MemoryStream())
            {
                encoder.Save(buffer);
                buffer.Position = 0;
                using (var decoded = new Drawing.Bitmap(buffer))
                    return new Drawing.Bitmap(decoded);
            }
        }

        public void Dispose()
        {
            overlay.Dispose();
            foreach (var icon in icons)
            {
                var image = icon.Icon;
                icon.Dispose();
                if (image != null) image.Dispose();
            }
            menu.Dispose();
        }

        [DllImport("user32.dll")]
        private static extern bool DestroyIcon(IntPtr handle);
    }
}
