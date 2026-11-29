#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = ["numpy"]
# ///
"""textbox.py - measure on-screen text height from one frame.

    uv run textbox.py <video> --at 49.0 --box x,y,w,h

You choose the box (in source pixels) around ONE line of text, found by looking at a frame.
The script finds the rows and columns where pixels differ clearly from the box's background and
prints the ink height and width, scaled to a 1080-pixel-tall frame.

Cap height: put the box around a line of capitals (or a word without descenders, like "NEW" or
"Public"), so the ink height IS the cap height. For a line with descenders (g, p, y) the ink
height is larger than the cap height; say so ("ink height") or box a capital letter only.
Accuracy is about +-1 source pixel. Report it as "measured from one frame at <t> s".
"""
import argparse, json, subprocess
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("video")
ap.add_argument("--at", type=float, required=True)
ap.add_argument("--box", required=True, help="x,y,w,h in source pixels")
a = ap.parse_args()
x, y, w, h = [int(v) for v in a.box.split(",")]
vh = int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=height",
                         "-of", "csv=p=0", a.video], capture_output=True, text=True).stdout.strip())
p = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(a.at), "-i", a.video, "-frames:v", "1",
                    "-vf", f"format=gray,crop={w}:{h}:{x}:{y}", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True)
g = np.frombuffer(p.stdout, np.uint8).reshape(h, w).astype(int)
bg = int(np.median(np.concatenate([g[0], g[-1], g[:, 0], g[:, -1]])))
ink = np.abs(g - bg) > 0.45 * max(1, np.abs(g - bg).max())
rows, cols = np.where(ink.any(axis=1))[0], np.where(ink.any(axis=0))[0]
if not len(rows):
    raise SystemExit("no text found in that box")
s = 1080 / vh
print(json.dumps({"ink_height_src_px": int(rows[-1] - rows[0] + 1), "ink_width_src_px": int(cols[-1] - cols[0] + 1),
                  "ink_height_1080p": round((rows[-1] - rows[0] + 1) * s), "ink_width_1080p": round((cols[-1] - cols[0] + 1) * s),
                  "source_height": vh, "at_s": a.at}))
