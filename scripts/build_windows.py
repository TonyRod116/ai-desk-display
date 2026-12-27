"""Build the public, per-user Windows x64 installer from Ubuntu/WSL."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import urllib.request
from zipfile import ZipFile

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from token_tv.tablet_server import scene_catalog  # noqa: E402

SDK = '1.0.3800.47'
SDK_SHA256 = '56c9f26bdd07916a2d1949fb58a5c7e434dfa1173577dca879206050c4e718db'
SDK_FILES = ('lib/net462/Microsoft.Web.WebView2.Core.dll', 'lib/net462/Microsoft.Web.WebView2.Wpf.dll',
             'runtimes/win-x64/native/WebView2Loader.dll')
PREPARERS = {
    'prepare_game_city_iso.py': ('--manifest',),
    'prepare_game_blue_lightning_demo.py': (),
    'prepare_tidal_rush_dusk.py': (),
    'prepare_game_underwater.py': ('--manifest',),
}
BUILD_SCENES = {'city-iso', 'blue-lightning', 'surf', 'underwater'}


def windows_path(path):
    return subprocess.check_output(['wslpath', '-w', str(path)], text=True).strip()


def copy(source, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, destination)


def sdk_files(path, target):
    if not path.is_file():
        url = f'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{SDK}/microsoft.web.webview2.{SDK}.nupkg'
        with urllib.request.urlopen(url, timeout=35) as response:
            package = response.read(16 * 1024 * 1024)
        if hashlib.sha256(package).hexdigest() != SDK_SHA256:
            raise ValueError('Unexpected WebView2 SDK checksum')
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(package)
    if hashlib.sha256(path.read_bytes()).hexdigest() != SDK_SHA256:
        raise ValueError('Unexpected WebView2 SDK checksum')
    with ZipFile(path) as package:
        for member in SDK_FILES:
            (target / Path(member).name).write_bytes(package.read(member))
        (target / 'WEBVIEW2-NOTICE.txt').write_bytes(package.read('LICENSE.txt') + b'\n\n' + package.read('NOTICE.txt'))


def make_icon(path):
    scale = 3
    s = 192 * scale
    image = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    art = ImageDraw.Draw(image)
    art.rounded_rectangle((10 * scale, 10 * scale, 181 * scale, 181 * scale),
                          radius=37 * scale, fill='#121826', outline='#435570', width=5 * scale)
    x0, x1 = 40 * scale, 152 * scale
    h = 20 * scale
    r = h // 2
    for cy, frac, color in ((56, 0.88, '#2EE88A'), (96, 0.58, '#FF8C24'), (136, 0.30, '#FF475E')):
        y0, y1 = cy * scale - h // 2, cy * scale + h // 2
        art.rounded_rectangle((x0, y0, x1, y1), radius=r, fill='#273347')
        art.rounded_rectangle((x0, y0, x0 + max(h, int((x1 - x0) * frac)), y1), radius=r, fill=color)
    image.save(path, sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (96, 96), (128, 128), (192, 192)])


def viewer_bundle(target):
    assets = target / 'assets'
    assets.mkdir(parents=True)
    for script, flags in PREPARERS.items():
        subprocess.run([sys.executable, '-B', str(ROOT / 'scripts' / script), '--out', str(assets), *flags],
                       cwd=ROOT, check=True)
    catalog = scene_catalog(assets)
    if set(catalog['scenes']) != BUILD_SCENES or set(catalog['info']) != BUILD_SCENES:
        raise ValueError('One or more bundled scenes were not prepared')
    (target / 'catalog.json').write_text(json.dumps(catalog), encoding='utf-8')
    web = ROOT / 'token_tv/tablet_web'
    for path in web.iterdir():
        if path.is_file() and path.suffix in ('.js', '.css') and not path.name.startswith(('setup', 'login', 'browser-login')):
            copy(path, target / path.name)
    html = (web / 'index.html').read_text(encoding='utf-8')
    policy = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; "
              "media-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'")
    html = html.replace('<head>', f'<head>\n  <meta http-equiv="Content-Security-Policy" content="{policy}">', 1)
    (target / 'index.html').write_text(html, encoding='utf-8')


def monitor_bundle(target):
    # Only tracked code and the monitor's public web UI. The user's working
    # directory, scene cache, account config, and bundled photos are excluded.
    tracked = subprocess.check_output(['git', 'ls-files', '-z', '--', 'token_tv'], cwd=ROOT).decode().split('\0')
    for name in filter(None, tracked):
        path = Path(name)
        if path.suffix == '.py' or name.startswith('token_tv/web/'):
            copy(ROOT / path, target / path)
    for name in ('claude_usage_collector.py', 'codex_reset_collector.py',
                 'install_gemini_statusline.py', 'gemini_statusline_capture.py', 'gemini_usage_refresh.py'):
        copy(ROOT / 'scripts' / name, target / 'scripts' / name)
    for name in ('start.sh', 'run_monitor.py'):
        copy(ROOT / 'desktop' / name, target / name)
    copy(ROOT / 'requirements.txt', target / 'requirements.txt')


def compile_viewer(target, icon, framework):
    assemblies = ('System.Xaml', 'System.Drawing', 'System.Net.Http', 'System.Web.Extensions', 'System.Windows.Forms',
                  'WPF/WindowsBase', 'WPF/PresentationCore', 'WPF/PresentationFramework',
                  'WPF/UIAutomationClient', 'WPF/UIAutomationTypes')
    args = [str(framework / 'csc.exe'), '/nologo', '/optimize+', '/target:winexe', '/platform:x64',
            '/out:' + windows_path(target / 'AI Desk Display.exe'), '/win32icon:' + windows_path(icon),
            '/resource:' + windows_path(ROOT / 'desktop/WindowsDisplay.xaml') + ',AiDeskDisplay.Layout',
            '/resource:' + windows_path(ROOT / 'desktop/MiniQuota.xaml') + ',AiDeskDisplay.MiniLayout']
    args.extend('/reference:' + windows_path(framework / (name + '.dll')) for name in assemblies)
    args.extend('/reference:' + windows_path(target / Path(name).name) for name in SDK_FILES[:2])
    sources = ('WindowsDisplay.cs', 'QuotaReadings.cs', 'TaskbarQuotas.cs', 'TaskbarOverlay.cs')
    args.extend(windows_path(ROOT / 'desktop' / name) for name in sources)
    subprocess.run(args, cwd=ROOT, check=True, timeout=90)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'build/windows')
    parser.add_argument('--version', default='0.3.0')
    parser.add_argument('--sdk', type=Path, default=ROOT / 'build' / f'webview2-{SDK}.nupkg')
    parser.add_argument('--makensis', default='makensis')
    parser.add_argument('--framework', type=Path, default=Path('/mnt/c/Windows/Microsoft.NET/Framework64/v4.0.30319'))
    args = parser.parse_args()
    if not re.fullmatch(r'[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}', args.version):
        parser.error('Version must have three numeric components.')
    if not shutil.which(args.makensis) or not (args.framework / 'csc.exe').is_file():
        parser.error('Building requires NSIS in WSL and the Windows .NET Framework compiler.')

    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    stage = Path(os.path.join(out, 'payload'))
    if stage.exists():
        parser.error(f'Choose a fresh --out directory. A payload already exists in {out}.')
    stage.mkdir()
    icon = out / 'display.ico'
    make_icon(icon)
    sdk_files(args.sdk, stage)
    compile_viewer(stage, icon, args.framework)
    viewer_bundle(stage / 'viewer')
    monitor_bundle(stage / 'monitor')
    copy(ROOT / 'desktop/Connect-live-data.cmd', stage / 'Connect-live-data.cmd')
    copy(ROOT / 'LICENSE', stage / 'LICENSE.txt')

    installer = out / 'AI-Desk-Display-Setup-x64.exe'
    subprocess.run([args.makensis, f'-DAPPDIR={stage}', f'-DICONFILE={icon}', f'-DSETUPFILE={installer}',
                    f'-DPRODUCT_VERSION={args.version}', str(ROOT / 'desktop/installer.nsi')], cwd=ROOT, check=True)
    digest = hashlib.sha256(installer.read_bytes()).hexdigest()
    (out / 'SHA256SUMS.txt').write_text(f'{digest}  {installer.name}\n', encoding='ascii')
    print(installer)


if __name__ == '__main__':
    main()
