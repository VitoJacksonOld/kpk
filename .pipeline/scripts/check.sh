#!/usr/bin/env bash
set -euo pipefail
case "${1:-}" in
  check:affected|check:all) exec fnm exec --using="$(cat .node-version)" npm run "$1" ;;
  *) exit 2 ;;
esac
