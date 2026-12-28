#!/usr/bin/env bash
set -euo pipefail
env_dir=.local/kpk-python
mkdir -p .local
if command -v uv >/dev/null; then
  if [[ ! -x "$env_dir/bin/python" ]]; then uv venv "$env_dir"; fi
  uv pip install --python "$env_dir/bin/python" -r tools/contribution/requirements.txt
else
  python3 -m venv "$env_dir"
  "$env_dir/bin/python" -m pip install -r tools/contribution/requirements.txt
fi
