"""Install or update the Antigravity (agy) statusLine hook in ~/.gemini/antigravity-cli/settings.json."""
import argparse
import json
import os
import shlex
import tempfile
from pathlib import Path


def build_statusline_config(repo_root, python=None):
    root = Path(repo_root).resolve()
    python = Path(python).absolute() if python else root / '.venv' / 'bin' / 'python'
    script = root / 'scripts' / 'gemini_statusline_capture.py'
    return {
        'type': 'command',
        'command': f'{shlex.quote(str(python))} -B {shlex.quote(str(script))}',
        'padding': 0,
        'enabled': True,
        'stack_with_default': True,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--settings', default='~/.gemini/antigravity-cli/settings.json')
    parser.add_argument('--python', help='Python interpreter to use for the installed hook')
    parser.add_argument('--keep-existing', action='store_true', help='leave an existing status line untouched')
    args = parser.parse_args()
    settings_path = Path(args.settings).expanduser()
    settings_path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    data = {}
    if settings_path.exists():
        loaded = json.loads(settings_path.read_text(encoding='utf-8'))
        if not isinstance(loaded, dict):
            raise SystemExit(f'{settings_path} must contain a JSON object')
        data = loaded
    hook = build_statusline_config(Path(__file__).resolve().parents[1], args.python)
    if args.keep_existing and data.get('statusLine') not in (None, hook):
        print('Kept the existing Antigravity status line. See the desktop setup guide to add quota capture.')
        return
    data['statusLine'] = hook
    payload = json.dumps(data, indent=2) + '\n'
    fd, tmp_name = tempfile.mkstemp(dir=str(settings_path.parent), prefix='.settings-', suffix='.tmp')
    try:
        os.chmod(tmp_name, 0o600)
        with os.fdopen(fd, 'w', encoding='utf-8') as handle:
            handle.write(payload)
        os.replace(tmp_name, settings_path)
    finally:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
    print(f'Updated {settings_path} with Antigravity statusLine Gemini capture.')


if __name__ == '__main__':
    main()
