<h1 align="center">AI Desk Display</h1>

<p align="center">
  <strong>100% free, open-source desk display for your Claude, Codex &amp; Gemini quotas — plus live PC vitals.</strong><br>
  Give an old tablet, a tiny ESP32 touchscreen, or a corner of your Windows desktop a better job.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/price-$0_(MIT_License)-2ea44f?style=flat-square" alt="Free, MIT License"></a>
  <img src="https://img.shields.io/badge/runs-100%25_local-1f6feb?style=flat-square" alt="100% local">
  <img src="https://img.shields.io/badge/tracks-Claude_%2B_Codex_%2B_Gemini_%2B_PC-f59e0b?style=flat-square" alt="Tracks Claude, Codex, Gemini and PC">
  <img src="https://img.shields.io/badge/displays-Windows_%2B_Tablet_%2B_ESP32-8b5cf6?style=flat-square" alt="Windows, tablet and ESP32 displays">
</p>

<p align="center">
  <a href="https://github.com/TonyRod116/ai-desk-display/releases/latest/download/AI-Desk-Display-Setup-x64.exe"><strong>Download for Windows</strong></a> ·
  <a href="#five-new-16-bit-worlds">New pixel-art worlds</a> ·
  <a href="#try-it-in-60-seconds">Try it in 60 seconds</a> ·
  <a href="#put-it-on-your-desk">Install it for free</a> ·
  <a href="#eight-screens-zero-boredom">NerdMiner / ESP32</a>
</p>

> I bought a NerdMiner V2 hoping it would solo-mine a Bitcoin block. Spoiler: I hit my AI usage limits a *lot* more often than I find blocks. So I fired it from mining, rescued an old tablet from a drawer, and got slightly carried away building retro pixel-art worlds for my desk.

<p align="center">
  <a href="docs/images/tablet-city-quota.gif"><img src="docs/images/tablet-city-quota.gif" width="360" alt="Isometric City dashboard showing Claude and Codex quotas falling as windows turn off in their towers, with CPU, GPU, memory and disk readings below"></a>
</p>
<p align="center"><sub><b>Isometric City:</b> 1 lit window = 1% weekly quota left. Watch both towers go dark as your tokens evaporate. (The little helicopter does not judge your prompting habits. Probably.)</sub></p>

---

## A little world on your Windows desktop

**[Download AI Desk Display for Windows](https://github.com/TonyRod116/ai-desk-display/releases/latest/download/AI-Desk-Display-Setup-x64.exe)** and open it from the Start menu. It’s free, opens straight into your scenes with sample data ready, and stays crisp at any window size — no offline error banners, no moiré pixel banding on resize, and no surprise auto-darkening at night.

- **Animated view** gives you a resizable, always-on-top world with weekly and 5-hour quota bars plus countdowns underneath, an **Active scenes** picker to enable or disable any background, and full brightness 24/7. The tiny diver still hasn’t offered useful token budgeting advice.
- **Mini** tucks three compact meters into a draggable, always-on-top panel. Subtle vertical markers on both the weekly and 5-hour bars show time left until each reset, hover gives exact countdowns, and quick arrows jump straight to the animated view or Micro.
- **Micro** moves the meters next to the Windows clock. The fill shows weekly quota left, the vertical line shows time until the weekly reset, hovering gives the numbers, and Micro gets out of the way automatically when a fullscreen game covers that monitor.

Open the app again from Start to bring back the animated view.

<p align="center">
  <img src="docs/images/windows-mini.png" width="348" alt="Windows Mini panel with three segmented AI quota meters, subtle vertical reset-time markers on both weekly and 5-hour bars, Maxi and Micro view arrows, and clearly labeled sample data"><br>
  <sub>Mini, for those days when your desktop has more tabs than pixels.</sub>
</p>

<p align="center">
  <a href="docs/images/windows-new-scenes.gif"><img src="docs/images/windows-new-scenes.gif" width="760" alt="Animated four-panel showcase of Paradise HD with soaring gulls, Orbital Deck, Midnight Ramen, and Storm Lighthouse running with sample Codex, Claude and Gemini quotas"></a><br>
  <sub>Paradise (HD + photographic gulls) · Orbital Deck · Midnight Ramen · Storm Lighthouse. Sample readings.</sub>
</p>

<p align="center">
  <a href="docs/images/windows-desktop.gif"><img src="docs/images/windows-desktop.gif" width="390" alt="Four classic animated Windows scenes from dawn to night, with segmented Claude, Codex and Gemini quota bars"></a><br>
  <sub>Classic bundle: Isometric City at dawn · Blue Lightning by day · Tidal Rush at sunset · Deep Blue at night. Sample readings.</sub>
</p>

For your own quotas, use **Connect live data** from the Start menu, then switch from **Sample data** to **Live data**. Live readings come from the official clients in Ubuntu/WSL. Opt in to Gemini during setup and its readings refresh every two minutes while the console is open. [Windows setup and troubleshooting](docs/windows-desktop.md).

---

## Five new 16-bit worlds

Every new scene is hand-crafted 16-bit hi-bit pixel art with real foreground depth occluders, four time-of-day phases (dawn, day, dusk, night), interactive tap spots, and **its own in-world quota display** — zero generic pasted-on bars:

<p align="center">
  <a href="docs/images/scenes-new-pixel-worlds.png"><img src="docs/images/scenes-new-pixel-worlds.png" width="100%" alt="Five new 16-bit pixel-art scenes side by side: Orbital Deck, Midnight Ramen, Alpine Peak, Storm Lighthouse, and Pixel Arcade with sample Claude, Codex and Gemini quotas"></a>
</p>

- **Orbital Deck** — Zero-G cupola overlooking Earth’s curved atmospheric limb, an 8-frame floating astronaut sipping zero-G coffee and inspecting the holo-globe, a space cat chasing a drifting wrench, and **vertical glass plasma quota vials** bolted into the steel pillars.
- **Midnight Ramen** — Rainy Shinjuku back alley with 8-frame front &amp; back umbrella walkers splashing through neon puddles, a wok-flaring chef tucked behind the wooden counter, awning drip rain, and **three glowing paper chochin lanterns** that dim as your quotas drain.
- **Alpine Peak** — Matterhorn ski village with rose-gold alpenglow, twin Swiss aerial gondolas gliding into the timber station, carving skiers kicking up snow, a patrolling snowcat at dusk, a St. Bernard greeting a lantern hiker, and **circular lift-status medallion beacons**.
- **Storm Lighthouse** — Physically rotating **360° dual 180° Fresnel beams** scattering off storm clouds and sea spray, a fishing trawler flashing Morse signals behind the sea stacks, a breaching whale, and **three brass harbor parapet oil lanterns**.
- **Pixel Arcade** — 1994 Akihabara game center with three live CRT mini-games, a working UFO catcher claw, a strolling visitor behind the candy cabinets, glowing coin-slot LEDs, and **backlit cabinet marquee quotas**.

---

## Scenic &amp; atmospheric worlds, rebuilt

The photographic and video scenes got a major visual overhaul too — sharper renders, real depth occlusion behind skyscrapers, and way more micro-life to notice while your build finishes:

<p align="center">
  <a href="docs/images/scenes-scenic-worlds.png"><img src="docs/images/scenes-scenic-worlds.png" width="100%" alt="Four upgraded scenic worlds side by side: HD Paradise with realistic soaring seagulls, Infinite Express night train, Violet Horizon cyberpunk skyline, and Cyberpunk City with bridge quota lamps"></a>
</p>

- **Paradise (HD)** — Rebuilt from a crisp high-resolution Caribbean beach photo (zero GIF pixelation) with rolling turquoise surf, seabed caustics, gently rocking sailboat, and **HiDPI 8-frame photographic herring gulls** gliding in natural coastal flocks.
- **Infinite Express** — Horizons and distant mountains now stay **rock-steady vertically** with sub-pixel horizontal parallax while only the mahogany sleeper cabin feels the rhythmic **"traca-traca" rail-joint suspension**, complete with passing railway catenary masts, sagging overhead power lines, window glass lamp reflections, and water-glass ripples.
- **Violet Horizon** — Five non-pixel studio passes: volumetric twilight searchlights cleanly occluded behind the twin obsidian towers, a rotating cyan/magenta holographic orbital ring in the canyon, glass express elevators, rooftop beacons, mid-skyline aerial traffic, and orbiting ring dust.
- **Cyberpunk City, Cozy Mountain Home &amp; Peaceful House** — Added volumetric skyline beams, neon river shimmer, fireflies/sunlit window dust motes, and twinkling night horizons alongside the existing wildlife and bridge quota lamps.

---

## Why put this on your desk?

| What you get | Why it’s actually useful |
| :--- | :--- |
| **Live AI quotas at a glance** | Weekly remaining **%** and reset countdowns for **Claude**, **Codex**, and **Gemini** (via Google Antigravity on the tablet and Windows). See available **5-hour limits**, **saved resets** on supported displays, and Codex **extra credits** when your week hits zero. |
| **Live PC vitals on the dock** | CPU &amp; GPU load and temps, RAM usage, free disk space, and top active apps — without sacrificing a monitor. |
| **Pick your desk toy** | Use the **Windows app** (Animated, Mini, or Micro), an **old tablet** (browser or offline-ready Android app), or a **NerdMiner V2 / ESP32 touchscreen**. The **GeekMagic SmallTV Ultra** works too. |
| **18+ living pixel &amp; scenic worlds** | Tap the clock for **Picture Mode**, toggle which backgrounds stay active, sync lighting to sunrise/sunset &amp; optional weather, and poke scenes to trigger hidden reactions. Optional night dimming stays **off by default**. |
| **Built for real Wi-Fi** | Holds steady across brief hiccups instead of flashing blanks, and shows honest dashes if data is actually missing (unknown is *never* faked as `0%`). |
| **Actually free &amp; 100% local** | **MIT-licensed**, zero subscriptions, zero cloud relay, zero extra API keys. Uses the Claude Code / Codex CLI / Antigravity (`agy`) logins already on your machine. |

---

## One old tablet, zero wasted space

Stand an old tablet upright on your desk, open the page (or install the optional Android app so scenes stay cached offline), and **tap the clock** whenever you want to hide the dock and enjoy **Picture Mode**.

<p align="center">
  <a href="docs/images/tablet-picture-tidal-rush.gif"><img src="docs/images/tablet-picture-tidal-rush.gif" width="46%" alt="Tidal Rush in picture mode: a 90s-2000s arcade pixel-art wave swells, breaks and sends backlit turquoise foam across the barrel"></a>
  <a href="docs/images/tablet-tidal-rush.png"><img src="docs/images/tablet-tidal-rush.png" width="46%" alt="Tidal Rush on the tablet dashboard with sample Claude and Codex quotas and PC vitals beneath the wave"></a>
</p>
<p align="center"><b>Tidal Rush</b> — Picture mode &amp; live dashboard<br><sub>90s–2000s arcade barrel water at sunset, now with a 4-beat biomechanical pop-up and twin-rail spray. Your tokens may be sinking, but at least this guy is having a great day.</sub></p>

<p align="center">
  <a href="docs/images/tablet-isometric-weather.gif"><img src="docs/images/tablet-isometric-weather.gif" width="46%" alt="Isometric City changing from daylight to rain and night"></a>
  <a href="docs/images/tablet-picture-peaceful-house.gif"><img src="docs/images/tablet-picture-peaceful-house.gif" width="46%" alt="Peaceful House, with waves rolling in beyond the window"></a>
</p>
<p align="center"><b>Isometric City (live time &amp; weather) · Peaceful House</b></p>

<p align="center">
  <a href="docs/images/tablet-picture-token-run.gif"><img src="docs/images/tablet-picture-token-run.gif" width="46%" alt="Token Run, a retro drive along a palm-lined coast"></a>
  <a href="docs/images/tablet-picture-blue-lightning.gif"><img src="docs/images/tablet-picture-blue-lightning.gif" width="46%" alt="Blue Lightning, a jet banking above fields under a moving cloud ceiling"></a>
</p>
<p align="center"><b>Token Run · Blue Lightning</b></p>

<p align="center">
  <a href="docs/images/tablet-picture-underwater.gif"><img src="docs/images/tablet-picture-underwater.gif" width="46%" alt="Deep Blue, a 16-bit sunken temple reef with real water-refraction caustics, scuba diver, dolphin, sea turtle and hidden illuminated chambers"></a>
  <a href="docs/images/tablet-picture-versus.gif"><img src="docs/images/tablet-picture-versus.gif" width="46%" alt="Versus, an arcade pixel-art fighting stage driven by live quota bars"></a>
</p>
<p align="center"><b>Deep Blue · Versus</b></p>

<p align="center">
  <a href="docs/images/tablet-background-picker.png"><img src="docs/images/tablet-background-picker.png" width="380" alt="The refreshed background picker showing Auto time-of-day, Auto rotate, Choose active scenes button, and scene tiles"></a>
</p>
<p align="center"><sub>Swipe between scenes, pick exactly which backgrounds stay active, rotate automatically, or let the time of day set the mood.<br>
<b>Tip:</b> try tapping the scenes too — they react! Launch meteors or wave at the astronaut in Orbital Deck, flare the ramen chef’s wok, drop the arcade UFO claw, trigger a lighthouse flare, or interrupt the little fish meeting in Deep Blue.</sub></p>

---

## Eight screens, zero boredom

**Got a NerdMiner V2 or compatible ESP32 touchscreen?** Load up to **eight animated scenes**, tap to switch, or auto-rotate every 30 or 60 minutes.

In **Versus**, whoever runs out of quota literally gets **knocked out**. Turns out watching your AI get K.O.’d is a surprisingly effective reminder to go make coffee.

<p align="center">
  <a href="docs/images/game-boy.gif"><img src="docs/images/game-boy.gif" width="36%" alt="Game Boy: green LCD-style quota bars and reset hearts"></a>
  <a href="docs/images/paradise.gif"><img src="docs/images/paradise.gif" width="36%" alt="Paradise: waves rolling onto a beach beneath the quota cards"></a>
</p>
<p align="center"><b>Game Boy · Paradise</b></p>
<p align="center">
  <a href="docs/images/code-forge.gif"><img src="docs/images/code-forge.gif" width="36%" alt="Neon City: a cyberpunk skyline with quota lights under the bridge"></a>
  <a href="docs/images/surf.gif"><img src="docs/images/surf.gif" width="36%" alt="Tidal Rush: a pixel surfer riding a curling wave at sunset"></a>
</p>
<p align="center"><b>Neon City · Tidal Rush</b></p>
<p align="center">
  <a href="docs/images/dials.gif"><img src="docs/images/dials.gif" width="36%" alt="Token Run: a coastal arcade racer with two quota gauges"></a>
  <a href="docs/images/arcade.gif"><img src="docs/images/arcade.gif" width="36%" alt="Versus: Claude and Codex as arcade fighters with quota life bars"></a>
</p>
<p align="center"><b>Token Run · Versus</b></p>
<p align="center">
  <a href="docs/images/cockpit.gif"><img src="docs/images/cockpit.gif" width="36%" alt="Platform: a side-scrolling platform game with a quota HUD"></a>
  <a href="docs/images/countdown.gif"><img src="docs/images/countdown.gif" width="36%" alt="City: an isometric skyline with quota windows and traffic"></a>
</p>
<p align="center"><b>Platform · City</b></p>

Use just the tablet, just the tiny screen, or run both together — the tablet even includes a remote control page to switch and reorder scenes in the [screen library](docs/board-control.md).

<sub>Previews use synthetic sample data. The weather clip speeds through a simulated day. A few scenic photo/video scenes use optional local artwork you supply — see the [artwork notes](ASSETS.md).</sub>

---

## Try it in 60 seconds

**No hardware, no login, no account needed.** Spin up nine live animated worlds (**Isometric City**, **Blue Lightning**, **Tidal Rush**, **Deep Blue**, plus the five new 16-bit worlds **Orbital Deck**, **Midnight Ramen**, **Alpine Peak**, **Storm Lighthouse**, and **Pixel Arcade**) with sample data right in your browser. Requires Git and Python 3.10+ (on Windows, run inside Ubuntu/WSL).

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

Then open **[http://127.0.0.1:18861/](http://127.0.0.1:18861/)**, tap the clock for Picture Mode, and switch scenes in the top bar.

Want a contact sheet of all tiny-screen scenes? Run `python scripts/render_gallery.py --out preview` and open `preview/gallery.png`.

---

## Put it on your desk

AI Desk Display is **completely free** — no paywalls, no accounts to create. Live numbers come directly from the Claude Code, Codex CLI, or Antigravity (`agy`) logins you’re already signed into.

1. **Connect your PC** — Sign in to Claude Code, the Codex CLI, or both, and follow the [computer setup guide](docs/setup.md) to start the local monitor and readers. For **Gemini** quotas on the tablet, run `python scripts/install_gemini_statusline.py` once to hook into Antigravity’s local `statusLine` metadata (read-only, zero credentials stored).
2. **Pick your display:**
   - **Tablet:** follow the [tablet guide](docs/tablet.md) to connect over Wi-Fi, plus the optional [Android app](docs/tablet-app.md) if you want full-screen offline scene caching.
   - **Windows:** run the [desktop installer](#a-little-world-on-your-windows-desktop). It can use its bundled monitor or a current checkout's local monitor.
   - **ESP32 / NerdMiner V2:** check your exact board in the [hardware guide](docs/hardware.md) and flash via the [firmware guide](firmware/board/README.md) *(note: flashing replaces whatever was on the board, including the miner)*.
   - **GeekMagic SmallTV Ultra:** has [its own setup guide](docs/smalltv-ultra.md) — no firmware flashing required.

### Privacy &amp; local network

Everything runs on **your own machine and local Wi-Fi**. Quota readers use the official Claude, Codex, and Antigravity clients. Optional outside weather uses Open-Meteo with a rounded location and is off by default; optional night dimming is also off by default. Use a trusted home network. Details in the [offline guide](docs/tablet-offline.md) and [network troubleshooting](docs/setup.md#troubleshooting).

---

## Make it yours

Want a different color palette, a custom retro scene, or support for some weird screen sitting in your closet? Point your favorite AI coding assistant at this repo and say:

> *“Fit this to my screen and show me a preview with sample data.”*

Check out the [tablet guide](docs/tablet.md) and [flight scene guide](docs/tablet-blue-lightning.md) for examples. If you get it running on something unexpected (or build a cooler scene), **[show it off in an issue](https://github.com/TonyRod116/ai-desk-display/issues)**!

---

<p align="center">
  Built by Tony with Claude Code and Codex · <a href="LICENSE">MIT License</a> · Inspired by <a href="https://github.com/click6067-ship-it/token-tv">TokenTV</a> · <a href="ASSETS.md">Artwork &amp; font credits</a>
</p>
