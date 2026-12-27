# AI Desk Display for Windows

The installer runs on Windows 10 or 11 x64 and installs for your Windows user. The four included scenes are Isometric City, Tidal Rush, Deep Blue, and Blue Lightning with original aircraft artwork.

## Open the app

1. Download **AI-Desk-Display-Setup-x64.exe** from the [latest Windows release](https://github.com/TonyRod116/ai-desk-display/releases/latest).
2. Run Setup and open **AI Desk Display** from the Start menu. The animation and sample quotas are ready to try without WSL or provider accounts.
3. Use the scene selector at the top. Drag the header to move the app, drag an edge to resize it, and click the pin to keep it above your other apps. It remembers its position, size, and your choices.

The app uses the Microsoft Edge WebView2 Runtime. If Windows reports that it is missing, install the [Evergreen WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) and reopen the app.

The installer is unsigned. The release includes `SHA256SUMS.txt` if you want to check your download. In PowerShell, run `Get-FileHash .\AI-Desk-Display-Setup-x64.exe -Algorithm SHA256` in the download folder and compare it to the release checksum.

## Choose a display mode

- **Animated view.** The three columns show weekly quota left and the time until renewal. Claude and Gemini show a separate five-hour meter and countdown when available.
- **Mini.** Click **Mini** in the header to keep the three providers in a small always-on-top panel. Drag the panel to move it anywhere on screen (right-click to reset its position). Subtle vertical markers on the weekly and 5-hour bars show time left until each reset. Hover over a provider for exact countdowns, and use the `↗` and `↘` arrows to switch to the animated view or Micro.
- **Micro.** Click **Micro** in the header or choose **Show Micro by the clock** from Mini's right-click menu. The gray fill is weekly quota left, the line at the right shows time until reset, and the small lower bar is the five-hour quota when available. Hover over an icon for the numbers. Fullscreen apps on that monitor hide the meters until you leave fullscreen.

If Windows puts the Micro icons under the overflow arrow, move them next to the clock in **Settings → Personalization → Taskbar → Other system tray icons**. Right-click a Micro icon for view options, or open AI Desk Display from Start to restore the animated view.

## Connect live data

1. Install [Ubuntu in WSL](https://learn.microsoft.com/en-us/windows/wsl/install) and make it your default WSL distribution. In Ubuntu, install Python 3.10+ with its `venv` package if they are missing. Install and sign in to the official Claude Code, Codex, or Antigravity clients you want to use **inside that distribution**.
2. Open **AI Desk Display → Connect live data** in the Start menu. Enter the account email for each Claude or Codex reader you want enabled. Skip any you do not use. The email identifies the existing CLI login. A password or API key is unnecessary.
3. Leave the console open and switch the app to **Live data**. The console starts the local monitor and the readers you selected. Close it to stop them. An already-running monitor from a current checkout also works.

With Antigravity CLI **1.5.22 or a newer 1.x version**, opt in to read Gemini quota during setup. The console uses Antigravity's read-only usage command every two minutes and updates the app while the console stays open. There is also a [manual status-line hook](../scripts/install_gemini_statusline.py) for source installs that use the local status line.

Live readings depend on what your clients and plans report. The app shows a dash for a missing or expired value. It uses seven segments for the weekly quota and five segments for a five-hour quota when available. A positive Codex credit balance takes over once the weekly quota is exhausted.

The viewer fetches filtered readings from the monitor on `127.0.0.1:8787` and draws the packaged scenes on your PC. The official clients handle their own logins. The installer includes no accounts, pre-paired devices, or locally supplied media.

### Troubleshooting and removal

- **Live data is waiting.** Open **Connect live data** and check that your official client is signed in inside Ubuntu. If another app or an older monitor already uses port 8787, close it yourself or update the existing monitor before retrying.
- **Ubuntu says Python cannot create a virtual environment.** Run `sudo apt install python3 python3-venv` inside Ubuntu, then reopen **Connect live data**.
- **Update or uninstall.** Close the app and the live data console before installing an update or removing it through **Settings → Apps**. Windows view preferences and WSL reader data remain in your user folders.

## Build from source

On a Windows x64 computer with Ubuntu/WSL, install NSIS in Ubuntu and activate the same Python environment as the browser demo. The build uses NSIS in Ubuntu and the Windows .NET Framework compiler. It generates all four bundled scenes from source and checks the SDK archive against a pinned SHA-256.

```bash
python scripts/build_windows.py
```

The installer and checksum are written to `build/windows/`. For another build, choose a fresh `--out` directory.
