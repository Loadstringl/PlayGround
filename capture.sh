#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
export RUNTIME_DIR

# Require the game menu to be visible and treat browser-side errors as defects.
export CAPTURE_READY_SELECTOR="${CAPTURE_READY_SELECTOR:-#mainmenu.active}"
export CAPTURE_STRICT="${CAPTURE_STRICT:-1}"

/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
