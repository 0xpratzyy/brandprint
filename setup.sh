#!/usr/bin/env bash
# One-time setup for Brandprint. It needs two tools, uv and ffmpeg. This checks for them, installs what is
# missing, and lets uv fetch the measuring engine's Python packages so the first run is quick.
#
#   ./setup.sh           install what is missing, then warm up
#   ./setup.sh --check   only report; install nothing
set -euo pipefail
cd "$(dirname "$0")"

CHECK=0
[ "${1:-}" = "--check" ] && CHECK=1
have() { command -v "$1" >/dev/null 2>&1; }

NEED_UV=0; NEED_FFMPEG=0
have uv || NEED_UV=1
{ have ffmpeg && have ffprobe; } || NEED_FFMPEG=1

if [ $NEED_UV -eq 1 ] || [ $NEED_FFMPEG -eq 1 ]; then
  LIST=""
  [ $NEED_UV -eq 1 ] && LIST="uv"
  [ $NEED_FFMPEG -eq 1 ] && LIST="${LIST:+$LIST }ffmpeg"
  echo "Brandprint needs: $LIST"
  if [ $CHECK -eq 1 ]; then
    echo "Run ./setup.sh (without --check) to install."
    exit 1
  fi
  if have brew; then
    echo "== brew install $LIST"
    # shellcheck disable=SC2086
    brew install $LIST
  else
    if [ $NEED_FFMPEG -eq 1 ]; then
      echo "setup: ffmpeg is missing and this script only installs it with Homebrew." >&2
      echo "  macOS:          install Homebrew (https://brew.sh), then run ./setup.sh again" >&2
      echo "  Debian, Ubuntu: sudo apt install ffmpeg" >&2
      echo "  Fedora:         sudo dnf install ffmpeg" >&2
      echo "  Arch:           sudo pacman -S ffmpeg" >&2
      echo "  Windows:        winget install Gyan.FFmpeg" >&2
      [ $NEED_UV -eq 1 ] && echo "  Then run ./setup.sh again; it will install uv." >&2
      exit 1
    fi
    echo "== installing uv with its own installer (https://astral.sh/uv)"
    curl -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="$HOME/.local/bin:$PATH"
  fi
  have uv || { echo "setup: uv is still not on the PATH. Open a new terminal and run ./setup.sh again." >&2; exit 1; }
  { have ffmpeg && have ffprobe; } || { echo "setup: ffmpeg is still not on the PATH. Open a new terminal and run ./setup.sh again." >&2; exit 1; }
fi

# The check itself is dissect's doctor. Show its result rows, not its own header and command list.
rows() { printf '%s\n' "$1" | grep -E '^(ok|MISSING|optional) |^ +-> ' || true; }

if [ $CHECK -eq 1 ]; then
  if OUT=$(uv run python scripts/dissect/doctor.py 2>&1); then
    rows "$OUT"
    echo
    echo "Ready. Nothing to install."
    exit 0
  fi
  printf '%s\n' "$OUT"
  exit 1
fi

echo "== checking this computer, and fetching the Python packages Brandprint measures with (one time, a minute or two)"
if OUT=$(uv run python scripts/dissect/doctor.py --warmup 2>&1); then
  rows "$OUT"
  echo
  echo "Ready. The speech model downloads the first time Brandprint measures a film."
  echo "Done. In Claude Code, say: brandprint @linear"
else
  printf '%s\n' "$OUT"
  echo
  echo "setup: the check did not pass. Fix what it lists above and run ./setup.sh again." >&2
  exit 1
fi
