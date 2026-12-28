#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# Linked worktrees inherit hooks from the checkout. Never replace them here.
fnm exec --using="$(cat .node-version)" npm ci --prefer-offline
fnm exec --using="$(cat .node-version)" npm --prefix apps/website ci --prefer-offline
fnm exec --using="$(cat .node-version)" npm --prefix apps/kpk ci --ignore-scripts --prefer-offline
fnm exec --using="$(cat .node-version)" node node_modules/playwright/cli.js install chromium
bash tools/contribution/python.sh
fnm exec --using="$(cat .node-version)" npm run doctor
