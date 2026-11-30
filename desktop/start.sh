#!/usr/bin/env bash
set -euo pipefail

source_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
data_dir="${XDG_DATA_HOME:-$HOME/.local/share}/ai-desk-display/windows-monitor"
umask 077
mkdir -p -- "$data_dir"
python_bin="$data_dir/venv/bin/python"

if ! command -v python3 >/dev/null || ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
    printf '%s\n' 'Install Python 3.10+ in Ubuntu before connecting live data.'
    exit 1
fi
if [[ ! -x "$python_bin" ]] || ! "$python_bin" -m pip --version >/dev/null 2>&1; then
    if ! python3 -m venv "$data_dir/venv"; then
        printf '%s\n' 'Ubuntu needs the python3-venv package. Install it in WSL and reopen Connect live data.'
        exit 1
    fi
fi
if ! "$python_bin" -c 'import PIL' 2>/dev/null; then
    "$python_bin" -m pip install -r "$source_dir/requirements.txt"
fi
exec "$python_bin" -B "$source_dir/run_monitor.py" "$data_dir"
