"""Start the existing local readers together in one foreground console."""
import fcntl
import json
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import time
from urllib.request import Request

from token_tv.cli import PROVIDERS, cli_path
from token_tv.http import open_direct
from token_tv.sources import load_config

ROOT = Path(__file__).resolve().parent
ADDRESS = ('127.0.0.1', 8787)
URL = 'http://127.0.0.1:8787/desktop/status'
CLIENT = {'X-AI-Desk-Client': 'windows-v1'}
READERS = {'claude': 'claude_usage_collector.py', 'codex': 'codex_reset_collector.py'}


def ready():
    try:
        with open_direct(Request(URL, headers=CLIENT), timeout=1, no_proxy=True) as response:
            return response.geturl() == URL and json.loads(response.read(32768)).get('desktop_protocol') == 1
    except (OSError, ValueError, AttributeError):
        return False


def listening():
    try:
        with socket.create_connection(ADDRESS, timeout=0.5):
            return True
    except OSError:
        return False


def choose_gemini(directory, existing_setup):
    if not shutil.which('agy'):
        return False
    choice = directory / 'gemini-usage'
    if existing_setup and choice.is_file():
        return choice.read_text(encoding='ascii').strip() == 'yes'
    consent = input('Enable Antigravity Gemini quota checks every two minutes while this console is open? [y/N] ')
    enabled = consent.strip().lower() in ('y', 'yes')
    choice.write_text('yes\n' if enabled else 'no\n', encoding='ascii')
    return enabled


def configure(path, gemini):
    print('Connect the official clients signed into your accounts in this WSL distribution.')
    print('Entering an email enables that provider’s read-only quota checks while this console is open.')
    accounts = []
    for name in READERS:
        if not cli_path(name):
            print(f'{name.title()} CLI not found in WSL. Install and sign in there if you want its quotas.')
            continue
        email = input(f'{name.title()} account email (blank to skip): ').strip()
        if email:
            accounts.append({'key': name, 'alias': name.title(), 'provider': name,
                             'email': email, 'source_home': PROVIDERS[name][1]})
    if not accounts and not gemini:
        raise SystemExit('Choose at least one provider. Sign in to its official CLI in WSL and retry.')
    names = {account['provider'] for account in accounts}
    config = {'local_only': True, 'display_enabled': False, 'accounts': accounts,
              'automatic_claude_usage': 'claude' in names, 'automatic_codex_resets': 'codex' in names}
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as stream:
        json.dump(config, stream, indent=2)


def stop(children):
    for child in reversed(children):
        if child.poll() is None:
            child.terminate()
    for child in reversed(children):
        try:
            child.wait(timeout=8)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()


def run(directory):
    if listening():
        if not ready():
            raise SystemExit('Port 8787 is in use. Update the existing AI Desk Display monitor or free the port and retry.')
        print('The live monitor is already running. Switch the Windows app from Sample data to Live data.')
        return
    config = directory / 'config.json'
    gemini = choose_gemini(directory, existing_setup=config.exists())
    if not config.exists():
        configure(config, gemini)
    data = load_config(config, allow_empty=True)
    children = []
    try:
        monitor = subprocess.Popen([sys.executable, '-B', '-m', 'token_tv.live', '--desktop-only', '--config', str(config),
                                    '--state-dir', str(directory / 'state')], cwd=ROOT)
        children.append(monitor)
        for _ in range(40):
            if ready():
                break
            if monitor.poll() is not None:
                raise SystemExit('The local monitor could not start.')
            time.sleep(.25)
        else:
            raise SystemExit('The local monitor is taking too long to start.')
        flags = {'claude': 'automatic_claude_usage', 'codex': 'automatic_codex_resets'}
        for name, script in READERS.items():
            if data.get(flags[name]):
                children.append(subprocess.Popen([sys.executable, '-B', '-m', 'scripts.' + script.removesuffix('.py'),
                                                  '--config', str(config)], cwd=ROOT))
        if gemini:
            children.append(subprocess.Popen([sys.executable, '-B', '-m', 'scripts.gemini_usage_refresh'], cwd=ROOT))
        print('Ready. Switch AI Desk Display to Live data. Keep this console open for updates.')
        monitor.wait()
    finally:
        stop(children)


def interrupt(*_):
    raise KeyboardInterrupt


if __name__ == '__main__':
    os.umask(0o077)
    signal.signal(signal.SIGHUP, interrupt)
    signal.signal(signal.SIGTERM, interrupt)
    state = Path(sys.argv[1])
    try:
        with (state / 'launcher.lock').open('a') as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise SystemExit('Connect live data is already open.')
            run(state)
    except KeyboardInterrupt:
        pass
