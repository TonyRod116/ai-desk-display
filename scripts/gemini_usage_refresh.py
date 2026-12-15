"""Refresh Gemini limits with the official Antigravity usage command."""
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import time

from token_tv.gemini_usage import GEMINI_DEFAULT_HOME, capture_agy_usage


def command(agy, *args, timeout):
    environment = dict(os.environ, AGY_CONFIG_DIR=str(Path(GEMINI_DEFAULT_HOME).expanduser()))
    for key in ('GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GEMINI_API_KEY'):
        environment.pop(key, None)
    return subprocess.run([agy, *args], cwd='/tmp', env=environment, stdin=subprocess.DEVNULL,
                          capture_output=True, timeout=timeout, check=True).stdout


def supported(agy):
    try:
        version = re.fullmatch(rb'(\d+)\.(\d+)\.(\d+)', command(agy, '--version', timeout=5).strip())
        return bool(version and (1, 5, 22) <= tuple(map(int, version.groups())) < (2, 0, 0))
    except (OSError, ValueError, subprocess.SubprocessError):
        return False


def refresh(agy):
    try:
        data = command(agy, 'usage', '--json', timeout=20)
        return len(data) <= 1_000_000 and capture_agy_usage(json.loads(data))
    except (OSError, ValueError, subprocess.SubprocessError):
        return False


def interrupt(*_):
    raise KeyboardInterrupt


def main():
    agy = shutil.which('agy')
    signal.signal(signal.SIGTERM, interrupt)
    previous = None
    try:
        while True:
            if not agy or not supported(agy):
                print('Gemini needs Antigravity CLI 1.5.22 or a newer 1.x version for automatic updates.', file=sys.stderr)
                return 1
            current = refresh(agy)
            if current is not previous:
                print('Gemini quota refreshed.' if current else 'Gemini quota refresh unavailable.', flush=True)
            previous = current
            time.sleep(120)
    except KeyboardInterrupt:
        return 0


if __name__ == '__main__':
    sys.exit(main())
