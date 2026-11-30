# dissect, as shipped with Brandprint

Brandprint measures each film with [dissect](https://github.com/0xpratzyy/dissect) (MIT, same author).
These two files are copied from it unchanged, so installing Brandprint is enough:

- `dissect.py`: downloads a film and measures its cuts, pace, loudness, voice and music, and writes the frame sheets.
- `doctor.py`: checks that this computer has what the measuring needs, and prints the install command for anything missing.

`VERSION` holds the dissect release and commit they came from. To refresh them, run `sh tools/sync-dissect.sh` from the repo root.

Brandprint always runs `dissect.py` with `--no-timeline`. dissect's frame-level timeline lives in two more
scripts that are not shipped here; install the full dissect plugin if you want it.
