#!/bin/sh
# Refresh the copy of dissect that ships inside the Brandprint skill.
#
#   sh tools/sync-dissect.sh [path to a dissect checkout]     (default: ../dissect)
#
# Brandprint measures each film with dissect (https://github.com/0xpratzyy/dissect, MIT, same author).
# It carries the two files it needs, unchanged, so one install is enough. Run this after a dissect
# release, read the diff, test a film, then commit.
set -eu

here=$(cd "$(dirname "$0")/.." && pwd)
src=${1:-"$here/../dissect"}
from="$src/plugins/dissect/skills/dissect/scripts"
to="$here/plugins/brandprint/skills/brandprint/scripts/dissect"

[ -f "$from/dissect.py" ] || { echo "no dissect checkout at $src" >&2; exit 1; }

cp "$from/dissect.py" "$from/doctor.py" "$to/"
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$src/plugins/dissect/.claude-plugin/plugin.json" | head -1)
commit=$(git -C "$src" rev-parse --short HEAD)
printf '%s %s\n' "$version" "$commit" > "$to/VERSION"
echo "dissect $version ($commit) -> $to"
