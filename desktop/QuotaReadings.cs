using System;
using System.Collections.Generic;
using System.Globalization;
using System.Windows.Media;

namespace AiDeskDisplay
{
    public sealed class QuotaWindow
    {
        public QuotaWindow() { remaining = Double.NaN; }
        public double remaining { get; set; }
        public long resets_at { get; set; }

        internal bool Available(long now)
        {
            return resets_at > now && remaining >= 0 && remaining <= 100;
        }
    }

    public sealed class ProviderReading
    {
        public QuotaWindow weekly { get; set; }
        public QuotaWindow session { get; set; }
        public bool aged { get; set; }
    }

    public sealed class FeedSnapshot
    {
        public bool quota_connected { get; set; }
        public Dictionary<string, ProviderReading> providers { get; set; }

        internal ProviderReading Provider(string name)
        {
            ProviderReading result;
            return quota_connected && providers != null && providers.TryGetValue(name, out result) ? result : null;
        }
    }

    internal sealed class QuotaRow
    {
        public string Name { get; private set; }
        public string Hint { get; private set; }
        public double Remaining { get; private set; }
        public bool IsSample { get; private set; }
        public SolidColorBrush Color { get; private set; }
        public SolidColorBrush SessionColor { get; private set; }
        public string WeeklyReading { get; private set; }
        public string SessionReading { get; private set; }
        public string WeeklyResetIn { get; private set; }
        public string SessionResetIn { get; private set; }
        public DrawingImage Mark { get; private set; }
        public bool WeeklyAvailable { get; private set; }
        public bool SessionAvailable { get; private set; }
        public double WeeklyTimeFraction { get; private set; }
        public double SessionTimeFraction { get; private set; }
        public double[] WeeklyParts { get; private set; }
        public double[] SessionParts { get; private set; }

        internal QuotaRow(string name, DrawingImage mark, ProviderReading provider, long now, bool sample)
        {
            Name = name;
            Mark = mark;
            IsSample = sample;
            var weekly = provider == null ? null : provider.weekly;
            if (weekly == null || !weekly.Available(now))
            {
                WeeklyReading = "\u2014";
                WeeklyParts = new double[7];
                Hint = name + " weekly quota is unavailable";
                Color = Brush("#9BA9BA");
                return;
            }

            WeeklyAvailable = true;
            WeeklyTimeFraction = Math.Max(0, Math.Min(1, (weekly.resets_at - now) / TimeSpan.FromDays(7).TotalSeconds));
            Remaining = weekly.remaining;
            string weeklyPercent = Percent(Remaining);
            WeeklyReading = weeklyPercent + (provider.aged ? "\u00b7" : "");
            WeeklyParts = Segments(Remaining, 7);
            Color = Brush(Level(Remaining));
            WeeklyResetIn = Countdown(weekly.resets_at - now);
            Hint = name + "\nWeekly · " + weeklyPercent + " left · resets in " + WeeklyResetIn;
            var session = provider.session;
            if (session != null && session.Available(now))
            {
                SessionAvailable = true;
                SessionTimeFraction = Math.Max(0, Math.Min(1, (session.resets_at - now) / TimeSpan.FromHours(5).TotalSeconds));
                SessionReading = Percent(session.remaining);
                SessionResetIn = Countdown(session.resets_at - now);
                SessionParts = Segments(session.remaining, 5);
                SessionColor = Brush(Level(session.remaining));
                Hint += "\n5-hour · " + SessionReading + " left · resets in " + SessionResetIn;
            }
            if (provider.aged)
                Hint += "\nLast available reading";
            if (sample)
                Hint += "\nSample data";
        }

        private static double[] Segments(double percentage, int count)
        {
            var parts = new double[count];
            double filled = percentage / 100 * count;
            for (int i = 0; i < count; i++)
                parts[i] = Math.Max(0, Math.Min(1, filled - i));
            return parts;
        }

        internal static SolidColorBrush Brush(string hex)
        {
            var brush = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
            brush.Freeze();
            return brush;
        }

        private static string Percent(double value)
        {
            return (value == 0 ? 0 : Math.Max(1, Math.Round(value))).ToString(CultureInfo.InvariantCulture) + "%";
        }

        private static string Level(double remaining)
        {
            if (remaining < 12) return "#FF8D9B";
            if (remaining < 25) return "#FFA367";
            if (remaining < 40) return "#F5CC70";
            if (remaining < 60) return "#B7DC80";
            return "#77DDA9";
        }

        private static string Countdown(long seconds)
        {
            long days = seconds / 86400;
            long hours = (seconds / 3600) % 24;
            long minutes = (seconds / 60) % 60;
            if (days > 0) return days + "d " + hours + "h";
            if (hours > 0) return hours + "h " + minutes + "m";
            return minutes > 0 ? minutes + "m" : "<1m";
        }
    }
}
