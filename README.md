<h1 align="center">AI Desk Display</h1>

<p align="center">
  <strong>100% free, open-source desk display for your Claude, Codex &amp; Gemini quotas — plus live PC vitals.</strong><br>
  Turn a corner of your Windows desktop, an old tablet, or a tiny ESP32 touchscreen into a living retro world that tracks your AI limits.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/price-$0_(MIT_License)-2ea44f?style=flat-square" alt="Free, MIT License"></a>
  <img src="https://img.shields.io/badge/runs-100%25_local-1f6feb?style=flat-square" alt="100% local">
  <img src="https://img.shields.io/badge/tracks-Claude_%2B_Codex_%2B_Gemini_%2B_PC-f59e0b?style=flat-square" alt="Tracks Claude, Codex, Gemini and PC">
  <img src="https://img.shields.io/badge/displays-Windows_%2B_Tablet_%2B_ESP32-8b5cf6?style=flat-square" alt="Windows, tablet and ESP32 displays">
</p>

<p align="center">
  <a href="https://github.com/TonyRod116/ai-desk-display/releases/latest/download/AI-Desk-Display-Setup-x64.exe"><strong>Download for Windows</strong></a> ·
  <a href="#three-ways-to-keep-it-on-your-windows-desktop">Maxi, Mini &amp; Micro</a> ·
  <a href="#all-18-living-worlds">All 18 living worlds</a> ·
  <a href="#why-people-leave-this-running-all-day">Why it’s great</a> ·
  <a href="#try-it-in-60-seconds">Try in 60s</a> ·
  <a href="#tiny-esp32-or-nerdminer-v2-yes-that-too">ESP32 / NerdMiner</a>
</p>

> I bought a NerdMiner V2 hoping it would solo-mine a Bitcoin block. Spoiler: I hit my AI usage limits a *lot* more often than I find blocks. So I fired it from mining, rescued an old tablet from a drawer, and got slightly carried away building 18 living pixel-art and scenic worlds for my desk.

<p align="center">
  <a href="docs/images/tablet-city-quota.gif"><img src="docs/images/tablet-city-quota.gif" width="350" alt="Isometric City dashboard showing Claude and Codex quotas falling as windows turn off in their towers, with CPU, GPU, memory and disk readings below"></a>
</p>
<p align="center"><sub><b>Isometric City:</b> 1 lit window = 1% weekly quota left. Watch both towers go dark as your tokens evaporate. (The little helicopter does not judge your prompting habits. Probably.)</sub></p>

---

## Three ways to keep it on your Windows desktop

**[Download AI Desk Display for Windows](https://github.com/TonyRod116/ai-desk-display/releases/latest/download/AI-Desk-Display-Setup-x64.exe)** and open it from the Start menu. It’s completely free, opens straight into the scenes with sample data ready, and switches effortlessly between **three sizes** depending on how crowded your screen is:

### 1. Maxi — Resizable animated worlds
An always-on-top corner window with 18 interactive scenes, weekly and 5-hour quota bars, reset countdowns, an **Active scenes** picker, crisp rendering at any window size, and full brightness 24/7. The tiny scuba diver still hasn’t offered useful token budgeting advice.

<p align="center">
  <a href="docs/images/windows-worlds.gif"><img src="docs/images/windows-worlds.gif" width="840" alt="Four animated Windows desktop scenes side by side: Paradise Caribbean beach with soaring gulls, Orbital Deck space station, Midnight Ramen alley, and Storm Lighthouse, with sample Codex, Claude and Gemini quotas"></a><br>
  <sub><b>Paradise</b> · <b>Orbital Deck</b> · <b>Midnight Ramen</b> · <b>Storm Lighthouse</b> — live animated view with sample readings.</sub>
</p>

<p align="center">
  <a href="docs/images/windows-desktop.gif"><img src="docs/images/windows-desktop.gif" width="840" alt="Four animated retro desktop scenes side by side: Isometric City, Blue Lightning fighter jet, Tidal Rush sunset wave, and Deep Blue sunken temple, with sample Codex, Claude and Gemini quotas"></a><br>
  <sub><b>Isometric City</b> · <b>Blue Lightning</b> · <b>Tidal Rush</b> · <b>Deep Blue</b> — live animated view with sample readings.</sub>
</p>

### 2. Mini &amp; 3. Micro — When your desktop has more tabs than pixels

| **Mini** — Draggable always-on-top bar | **Micro** — Lives right next to the Windows clock |
| :---: | :---: |
| <a href="docs/images/windows-mini.png"><img src="docs/images/windows-mini.png" width="380" alt="Windows Mini floating bar with Codex, Claude and Gemini segmented weekly and 5-hour meters, subtle vertical reset-time markers on both bars, and Maxi and Micro arrows"></a> | <a href="docs/images/windows-micro.png"><img src="docs/images/windows-micro.png" width="440" alt="Windows Micro meters embedded next to the Windows 11 taskbar clock showing weekly quota fill, vertical reset-time bar, 5-hour bottom dots, and exact hover tooltip"></a> |
| Tuck three compact meters anywhere on screen and drag them wherever you want. Subtle vertical markers on **both** the weekly and 5-hour bars show time left until reset, hovering reveals exact countdowns, and the **`↗` / `↘`** arrows jump straight to **Maxi** or **Micro**. | Shrinks all three meters straight into the Windows taskbar beside the clock. The fill shows weekly quota left, the thin right vertical bar tracks time to reset, five tiny bottom dots show your 5-hour limit, hovering gives exact numbers, and it **auto-hides** whenever a fullscreen game covers that monitor. |

> **Ready for your own live numbers?** Open **Connect live data** from the Start menu and switch from **Sample data** to **Live data**. Live readings come directly from the official clients in Ubuntu/WSL (opt in to Gemini during setup to refresh it every two minutes while open). [Windows setup &amp; troubleshooting](docs/windows-desktop.md).

---

## Why people leave this running all day

| Advantage | What it actually does for you |
| :--- | :--- |
| **Every AI limit in one glance** | Tracks weekly remaining **%**, **5-hour limits**, exact reset countdowns, visual **reset-time pace markers**, saved resets, and Codex **extra credits** when your week hits zero — across **Claude**, **Codex**, and **Gemini**. |
| **Zero-space modes on Windows** | Keep **Maxi** running in a corner when you want eye candy, collapse to the floating **Mini** bar while coding, or park **Micro** beside the Windows clock so it costs zero desktop real estate. |
| **18 living, interactive worlds** | Each world builds your quotas *into* the scene itself — lit skyscraper windows, glowing ramen lanterns, zero-G plasma vials, arcade marquees, lighthouse oil lamps, fighting-game health bars — and reacts with little Easter eggs when you tap it. |
| **Live PC vitals included** | CPU &amp; GPU load and temps, RAM usage (with one-tap idle-app cleanup), free disk space, network speed, and top active apps — right on the dock without wasting a whole monitor. |
| **Works on every screen you own** | Run it on **Windows**, stand an **old tablet** upright (browser or offline-cached Android app), flash a **NerdMiner V2 / ESP32 touchscreen**, or point a **GeekMagic SmallTV Ultra** at it. |
| **Honest, reliable &amp; crisp** | Smoothly rides out brief Wi-Fi hiccups without flashing blanks, never fakes missing readings as `0%` (unknown stays `—`), stays crisp at every resize, and keeps optional night dimming **off by default**. |
| **Actually $0 &amp; 100% local** | **MIT-licensed**, zero subscriptions, zero cloud relay, zero extra API keys to paste. Reads straight from the official Claude Code, Codex CLI, and Antigravity (`agy`) sessions already on your PC. |

---

## All 18 living worlds

Pick one favorite, let the time of day set the mood, or toggle your own playlist in **Choose active scenes**. Click any gallery below to inspect full resolution:

### Hand-crafted 16-bit pixel worlds
<p align="center">
  <a href="docs/images/gallery-pixel-worlds.png"><img src="docs/images/gallery-pixel-worlds.png" width="100%" alt="Six 16-bit pixel-art worlds side by side: Orbital Deck, Midnight Ramen, Alpine Peak, Storm Lighthouse, Pixel Arcade, and Deep Blue"></a>
</p>

- **Orbital Deck** — Zero-G cupola overlooking Earth’s glowing horizon, a floating astronaut sipping coffee beside a holo-globe, a space cat chasing a drifting wrench, and **glass plasma quota vials** bolted into the steel pillars.
- **Midnight Ramen** — Rainy Shinjuku back alley with umbrella walkers splashing through neon puddles, a wok-flaring chef behind the timber counter, and **glowing paper chochin lanterns** that dim as quotas drain.
- **Alpine Peak** — Matterhorn ski village at rose-gold alpenglow with twin Swiss aerial gondolas, carving skiers, a patrolling snowcat, a St. Bernard greeting a lantern hiker, and **circular lift-status medallion beacons**.
- **Storm Lighthouse** — Rotating **360° dual Fresnel beams** slicing through storm clouds and sea spray, a Morse-signaling fishing trawler, a breaching whale, and **three brass harbor oil lanterns**.
- **Pixel Arcade** — 1994 Akihabara game center with three live CRT mini-games, a working UFO catcher claw, a strolling arcade visitor, and **backlit cabinet marquee quotas**.
- **Deep Blue** — Bioluminescent sunken temple reef with water-refraction caustics, scuba diver with a sweeping dive light, jellyfish, dolphin, sea turtle, and **submerged illuminated quota chambers**.

### Retro arcade worlds
<p align="center">
  <a href="docs/images/gallery-arcade-worlds.png"><img src="docs/images/gallery-arcade-worlds.png" width="100%" alt="Six retro arcade worlds side by side: Isometric City, Tidal Rush, Blue Lightning, Token Run, Versus, and Game Boy"></a>
</p>

- **Isometric City** — Living skyline where **1 lit tower window = 1% weekly quota**, complete with traffic, a patrolling helicopter, and full day, night, and live-weather cycles.
- **Tidal Rush** — 90s–2000s arcade barrel wave at sunset with a fluid surfer popping up and carving through backlit turquoise spray. Your tokens may be sinking, but at least this guy is having a great day.
- **Blue Lightning** — Classic handheld-style fighter jet banking low over scrolling fields, enemy jets, explosions, and a drifting cloud ceiling.
- **Token Run** — Palm-lined coastal arcade racer with dual dashboard quota gauges, headlights at dusk, and endless horizon curves.
- **Versus** — Arcade fighting stage driven by your live quotas — run out of tokens and your fighter literally gets **K.O.’d** (surprisingly effective reminder to go make coffee).
- **Game Boy** — Nostalgic pea-green dot-matrix LCD bezel with segmented quota bars, reset hearts, and crisp handheld charm.

### Scenic &amp; atmospheric worlds
<p align="center">
  <a href="docs/images/gallery-scenic-worlds.png"><img src="docs/images/gallery-scenic-worlds.png" width="100%" alt="Six scenic and atmospheric worlds side by side: Paradise beach, Infinite Express train window, Violet Horizon synthwave towers, Cyberpunk City, Cozy Mountain Home, and Peaceful House"></a>
</p>

- **Paradise** — Sharp Caribbean beach with rolling turquoise surf, gentle seabed caustics, a rocking sailboat, and coastal seagulls gliding overhead.
- **Infinite Express** — Mahogany sleeper-train window across dawn, day, dusk, and starry night: rock-steady mountain horizons outside while the cabin rocks softly with rhythmic rail-joint suspension and passing railway poles.
- **Violet Horizon** — Twilight synthwave skyline with volumetric searchlights gliding behind obsidian towers, a rotating holographic orbital ring, glass express elevators, and aerial traffic.
- **Cyberpunk City** — Rain-slicked neon megacity with drifting hovercraft, volumetric skyline beams, and glowing bridge quota lamps.
- **Cozy Mountain Home** — Floor-to-ceiling cabin glass overlooking misty mountain peaks, drifting clouds, and fireflies across all four times of day.
- **Peaceful House** — Open oceanfront French doors with rolling waves, sunlit dust motes by day, and a moonlit shimmering sea at night.

### Curate your playlist &amp; poke the scenes
<p align="center">
  <a href="docs/images/tablet-background-picker.png"><img src="docs/images/tablet-background-picker.png" width="360" alt="Background picker showing Auto time-of-day, Auto rotate, Choose active scenes button, and scene preview tiles"></a>
</p>
<p align="center"><sub>Enable or disable any scene in <b>Choose active scenes</b>, rotate automatically, follow the time of day, or tap the clock for full-screen <b>Picture Mode</b>.<br>
<b>Tip — tap the scenes too!</b> Launch meteors or wave at the astronaut in Orbital Deck, flare the ramen chef’s wok, drop the arcade UFO claw, fire a lighthouse flare, or interrupt the little fish meeting in Deep Blue.</sub></p>

---

## Give an old tablet a second life

Stand an unused tablet upright on your desk, open the page in any browser (or install the optional Android app so scenes stay cached offline), and **tap the clock** whenever you want to hide the dock for full-screen **Picture Mode**.

<p align="center">
  <a href="docs/images/tablet-picture-tidal-rush.gif"><img src="docs/images/tablet-picture-tidal-rush.gif" width="46%" alt="Tidal Rush in Picture Mode on a tablet: arcade sunset wave and surfer"></a>
  <a href="docs/images/tablet-tidal-rush.png"><img src="docs/images/tablet-tidal-rush.png" width="46%" alt="Tidal Rush on the tablet dashboard with Claude and Codex quotas plus live CPU, GPU, RAM and disk vitals"></a>
</p>
<p align="center"><b>Picture Mode &amp; Full Tablet Dashboard</b> — tap the clock to toggle between clean wall art and full AI + PC telemetry.</p>

<p align="center">
  <a href="docs/images/tablet-isometric-weather.gif"><img src="docs/images/tablet-isometric-weather.gif" width="46%" alt="Isometric City smoothly shifting through daylight, rain and night"></a>
  <a href="docs/images/tablet-picture-blue-lightning.gif"><img src="docs/images/tablet-picture-blue-lightning.gif" width="46%" alt="Blue Lightning jet banking over fields in Picture Mode"></a>
</p>
<p align="center"><b>Isometric City (live time &amp; weather) · Blue Lightning (Picture Mode)</b></p>

---

## Tiny ESP32 or NerdMiner V2? Yes, that too.

Got a **NerdMiner V2** or compatible **ESP32 touchscreen** sitting on your desk? Load up to **eight animated scenes**, tap to switch, auto-rotate every 30 or 60 minutes, or control the tiny screen remotely from your tablet’s [screen library](docs/board-control.md).

<p align="center">
  <a href="docs/images/game-boy.gif"><img src="docs/images/game-boy.gif" width="23%" alt="Game Boy: green LCD-style quota bars and reset hearts"></a>
  <a href="docs/images/paradise.gif"><img src="docs/images/paradise.gif" width="23%" alt="Paradise: waves rolling onto a beach beneath quota cards"></a>
  <a href="docs/images/code-forge.gif"><img src="docs/images/code-forge.gif" width="23%" alt="Neon City: cyberpunk skyline with quota lights under the bridge"></a>
  <a href="docs/images/surf.gif"><img src="docs/images/surf.gif" width="23%" alt="Tidal Rush: pixel surfer riding a curling wave at sunset"></a>
</p>
<p align="center">
  <a href="docs/images/dials.gif"><img src="docs/images/dials.gif" width="23%" alt="Token Run: coastal arcade racer with two quota gauges"></a>
  <a href="docs/images/arcade.gif"><img src="docs/images/arcade.gif" width="23%" alt="Versus: Claude and Codex as arcade fighters with quota life bars"></a>
  <a href="docs/images/cockpit.gif"><img src="docs/images/cockpit.gif" width="23%" alt="Platform: side-scrolling platform game with a quota HUD"></a>
  <a href="docs/images/countdown.gif"><img src="docs/images/countdown.gif" width="23%" alt="City: isometric skyline with quota windows and traffic"></a>
</p>
<p align="center"><sub><b>Top:</b> Game Boy · Paradise · Neon City · Tidal Rush &nbsp;|&nbsp; <b>Bottom:</b> Token Run · Versus · Platform · City</sub></p>

<sub>All previews use synthetic sample data. The weather clip speeds through a simulated day. A few optional photo/video scenes use local artwork you supply — see the [artwork notes](ASSETS.md).</sub>

---

## Try it in 60 seconds

**No hardware, no login, no account needed.** Spin up nine live animated worlds (**Isometric City**, **Blue Lightning**, **Tidal Rush**, **Deep Blue**, **Orbital Deck**, **Midnight Ramen**, **Alpine Peak**, **Storm Lighthouse**, and **Pixel Arcade**) right in your browser with sample data. Requires Git and Python 3.10+ (on Windows, run inside Ubuntu/WSL).

```bash
git clone https://github.com/TonyRod116/ai-desk-display.git
cd ai-desk-display
python3 -m venv .venv
source .venv/bin/activate
pip install -e .

python scripts/prepare_game_city_iso.py --out preview/scenes --manifest
python scripts/prepare_game_blue_lightning_demo.py --out preview/scenes
python scripts/prepare_tidal_rush_dusk.py --out preview/scenes
python scripts/prepare_game_underwater.py --out preview/scenes --manifest
python scripts/prepare_game_orbital.py --out preview/scenes --manifest
python scripts/prepare_game_ramen.py --out preview/scenes --manifest
python scripts/prepare_game_alpine.py --out preview/scenes --manifest
python scripts/prepare_game_lighthouse.py --out preview/scenes --manifest
python scripts/prepare_game_arcade.py --out preview/scenes --manifest
python scripts/sample_tablet.py --scenes preview/scenes
```

Then open **[http://127.0.0.1:18861/](http://127.0.0.1:18861/)**, tap the clock for Picture Mode, and switch worlds in the top bar.

Want a contact sheet of all tiny-screen scenes? Run `python scripts/render_gallery.py --out preview` and open `preview/gallery.png`.

---

## Put it on your desk

AI Desk Display is **completely free** — no paywalls, no accounts to create. Live numbers come straight from the Claude Code, Codex CLI, or Antigravity (`agy`) logins already on your computer.

1. **Connect your PC** — Sign in to Claude Code, Codex CLI, or both, and follow the [computer setup guide](docs/setup.md) to start the local monitor and readers. For **Gemini** quotas on the tablet, run `python scripts/install_gemini_statusline.py` once to read Antigravity’s local `statusLine` metadata (read-only, zero credentials stored).
2. **Pick your display:**
   - **Windows desktop (Maxi, Mini &amp; Micro):** run the [Windows installer](#three-ways-to-keep-it-on-your-windows-desktop). Works with its bundled monitor or your local checkout.
   - **Old tablet:** follow the [tablet guide](docs/tablet.md) to connect over Wi-Fi, plus the optional [Android app](docs/tablet-app.md) for full-screen offline scene caching.
   - **ESP32 / NerdMiner V2:** check your exact board in the [hardware guide](docs/hardware.md) and flash via the [firmware guide](firmware/board/README.md) *(flashing replaces whatever was on the board, including the miner)*.
   - **GeekMagic SmallTV Ultra:** follow [its own setup guide](docs/smalltv-ultra.md) — no firmware flashing required.

### Privacy &amp; local network

Everything runs on **your own machine and local Wi-Fi**. Quota readers use the official Claude, Codex, and Antigravity clients. Optional outside weather uses Open-Meteo with a rounded location and is off by default; optional night dimming is also off by default. Use a trusted home network. Details in the [offline guide](docs/tablet-offline.md) and [network troubleshooting](docs/setup.md#troubleshooting).

---

## Make it yours

Want a different color palette, a custom retro world, or support for some weird screen sitting in your closet? Point your favorite AI coding assistant at this repo and say:

> *“Fit this to my screen and show me a preview with sample data.”*

Check out the [tablet guide](docs/tablet.md) and [flight scene guide](docs/tablet-blue-lightning.md) for examples. If you get it running on something unexpected (or build a cooler world), **[show it off in an issue](https://github.com/TonyRod116/ai-desk-display/issues)**!

---

<p align="center">
  Built by Tony with Claude Code and Codex · <a href="LICENSE">MIT License</a> · Inspired by <a href="https://github.com/click6067-ship-it/token-tv">TokenTV</a> · <a href="ASSETS.md">Artwork &amp; font credits</a>
</p>
