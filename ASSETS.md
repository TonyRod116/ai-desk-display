# Visual assets and attribution

- Source code retains the upstream TokenTV MIT copyright notice in LICENSE.
- Fonts ship with their respective license files in token_tv/web/. Keep these notices when redistributing them.
- Pixel mascots and original bundled assets originate in TokenTV; see token_tv/assets/README.md. Provider names and recognizable branding remain the property of their respective owners. No endorsement is implied.
- The project maintainer confirmed permission on 2026-10-23 to publish the supplied beach and city reference imagery and their prepared derivatives in this repository. The realistic city is an AI-assisted transformation of the supplied city reference. This statement records the maintainer's confirmation; it is not an independently verified license for the underlying third-party imagery. Do not assume MIT grants unrestricted rights to those source images outside this project; contact the maintainer for the underlying permission before separately redistributing them.
- Procedural scene renderers and locally drawn elements are included with the source code. Game ROMs and separate extracted game asset files are not included.
- The current Neon City bridge artwork is another AI-assisted transformation of the same authorized city reference, made with the built-in image generator. Its full-resolution source and exact prompt are in `docs/art/neon-city-bridge-master.png` and `docs/art/neon-city-bridge-prompt.txt`; the runtime image is `token_tv/assets/neon-city-bridge.png`. The earlier city variants remain available. The supplied-image permission note above applies to these derivatives too.
- Optional local artwork for the platform, fight, beach, quest and two extra city scenes is not bundled or fetched. Supply your own suitable artwork and check you have permission to use it; the included scenes work without game ROMs or extracted game graphics.
- README previews use fictional quota data. Some depict the maintainer's locally customized scenes, including third-party game and photo artwork; the original source files are not included, and these images are not a grant of rights to the underlying artwork. The demo scripts render the bundled alternatives. Animated previews use the firmware simulator (ANIM/WAVE), the matching Python scrolling renderer (SCRO), or explicitly labelled synthetic quota updates for Game Boy. The screen-library screenshot uses an isolated local demo and fictional readings. No private account screenshots are included.

- Hyrule Quest includes an original, procedurally drawn traveller and a bundled scene. Optional local artwork, including a traveller strip or a complete custom scene, stays on the owner's computer; the project ships no ROM or extracted game sprites. The README preview uses only the bundled scene. See `docs/board-quest.md`.

- Tablet README previews use fictional usage and computer readings. The Infinite Express preview shows selected custom artwork that the maintainer asked to share. The Versus preview uses an original bundled stage. The previews do not grant rights to underlying artwork.

- The tablet scene picker shows the real active-scene controls with the public demo and previously published thumbnails. The Tidal Rush GIF and dashboard screenshot use the original sunset landscape from `scripts/prepare_tidal_rush_dusk.py`, the current wave engine and the sample tablet interface.

- The tablet handheld engine also has original geometric stand-ins drawn in code. `scripts/prepare_game_handheld.py` prepares that demo without a ROM or external graphics and will not overwrite an existing scene.

- The local-storage and small-screen-remote README captures use only the procedural art from `scripts/sample_tablet.py`, fictional readings and a synthetic Android bridge for the storage controls. They are UI demonstrations, not captures of a user's accounts or hardware measurements. New Peaceful House source photographs, movies, sprites and prepared private films are not included; the repository ships only its preparer code.

- The Isometric City dashboard screenshot and day/night/weather GIF are generated from the public procedural city and its bundled mascots, with fictional readings and simulated, accelerated time and weather. No private scene files or account data are used.

- The Isometric City quota GIF (`docs/images/tablet-city-quota.gif`) shows the same public city renderer with both fictional weekly readings dropping together. Its tower windows and dashboard respond to the same sample values. Temperatures, memory and disk readings are also fictional.

- Blue Lightning's public demo uses new geometric aircraft and clouds drawn by `scripts/prepare_game_blue_lightning_demo.py`, with fictional readings. Its flight engine, terrain and effects are code; the demo contains no cartridge pixels or extracted game graphics. The separate optional cartridge reader is source code only: ROMs, references, traced palettes and prepared atlases are not distributed. The game name identifies the inspiration; this project is not an official port or an endorsement. See `docs/tablet-blue-lightning.md`.

- The maintainer specifically authorized the README GIFs of the actual Blue Lightning, Token Run and Peaceful House scenes. They were captured locally with fictional usage and computer readings. The GIFs show artwork from privately supplied games and media; their underlying ROMs, source images, videos and prepared atlases are not included. This permission does not establish rights to redistribute that artwork outside this project.

- Deep Blue (`token_tv/tablet_web/game-underwater.js`, `scripts/prepare_game_underwater.py`, `scripts/underwater_sprites.py`) and its README preview (`docs/images/tablet-picture-underwater.gif`) are 100% original procedural 16-bit pixel art generated in code with no ROMs or external artwork.

- The Windows installer bundles the original procedural versions of Isometric City, Tidal Rush, Deep Blue and Blue Lightning. Its README GIF (`docs/images/windows-desktop.gif`) shows all four scenes with simulated local times and synthetic quotas. The installer includes the license and notices for its Microsoft WebView2 SDK components.

- The five 16-bit pixel-art scenes — Orbital Deck, Midnight Ramen, Alpine Peak, Storm Lighthouse and Pixel Arcade (`token_tv/tablet_web/game-{orbital,ramen,alpine,lighthouse,arcade}.js`, `scripts/prepare_game_*.py`, `scripts/hibit_pixel_kit.py`, and their base plates under `token_tv/assets/scenes/`) — are original AI-assisted + procedural pixel-art scenes prepared specifically for this project with no ROMs or third-party game graphics.

- The updated README galleries (`docs/images/scenes-new-pixel-worlds.png`, `docs/images/scenes-scenic-worlds.png`, `docs/images/windows-new-scenes.gif`, and `docs/images/tablet-background-picker.png`) were captured locally against `scripts/sample_tablet.py` using purely synthetic quota and clock data (no private accounts, keys or live system readings). The HD Paradise beach, gull flight rig, Infinite Express, Violet Horizon and Cyberpunk City panels show the maintainer's locally prepared scenic media whose source files remain outside Git.
