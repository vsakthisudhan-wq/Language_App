#!/usr/bin/env bash
# Deploys the latest main to the DEV VM: pull, install, build, migrate, restart.
# Run on the VM:  bash ~/Language_App/scripts/deploy_vm.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/Language_App}"
export PATH="/home/ubuntu/tools/node/bin:$PATH"
cd "$APP_DIR"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Tracked files have local edits; refusing to deploy over them." >&2
  exit 1
fi

git pull --ff-only origin main

# The app is stopped for the whole update (npm ci and the build replace files it uses;
# PGlite allows one process at a time). It is started again even if a step fails.
if systemctl list-unit-files language-app.service >/dev/null 2>&1; then
  sudo systemctl stop language-app
  trap 'sudo systemctl start language-app' EXIT
fi
npm ci --no-audit --no-fund
NEXT_TELEMETRY_DISABLED=1 npm run build
npm run db:migrate
trap - EXIT
sudo systemctl start language-app

sleep 3
systemctl --no-pager --lines=5 status language-app
echo "Deployed $(git rev-parse --short HEAD)."
