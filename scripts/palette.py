#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = ["numpy", "pillow"]
# ///
"""palette.py - measure a film's real colours from its frames.

    uv run palette.py <video-file> [--fps 2] [--top 6] [--out palette.json]

Samples frames with ffmpeg (default 2 a second, scaled to 192 px wide), groups pixels into
colour bins, and reports the dominant colours as hexes with their share of all pixels, plus the
mean brightness and the share of frames that are dark. These are measured numbers: use these
hexes in the kit, never ones you guessed from looking at a sheet.

Notes: video compression shifts colours slightly (a few steps per channel), so say "measured
from the encoded video". Near-duplicate colours (distance < 36) are merged into the bigger one.
"""
import argparse, json, subprocess, sys
import numpy as np

W = 192


def frames(path, fps):
    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=width,height", "-of", "csv=p=0", path], capture_output=True, text=True)
    w, h = map(int, probe.stdout.strip().split(",")[:2])
    H = max(2, int(round(W * h / w / 2)) * 2)
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={fps},scale={W}:{H}",
                        "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
    if p.returncode != 0 or not p.stdout:
        sys.exit("ffmpeg could not read frames: " + p.stderr.decode()[-200:])
    return np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W, 3)


def sample_box(path, t, box):
    """Median colour of one region of one frame: palette.py V --at 49.0 --box x,y,w,h (source pixels)."""
    x, y, w, h = box
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", path, "-frames:v", "1",
                        "-vf", f"format=rgb24,crop={w}:{h}:{x}:{y}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                       capture_output=True)
    px = np.frombuffer(p.stdout, np.uint8).reshape(-1, 3)
    return "#%02X%02X%02X" % tuple(int(v) for v in np.median(px, axis=0))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--at", type=float, help="with --box: second of the frame to sample")
    ap.add_argument("--box", help="x,y,w,h in source pixels: print the median hex of that region and exit")
    ap.add_argument("--fps", type=float, default=2)
    ap.add_argument("--top", type=int, default=6)
    ap.add_argument("--out", default="palette.json")
    a = ap.parse_args()
    if a.box:
        print(sample_box(a.video, a.at or 0, [int(v) for v in a.box.split(",")]))
        return
    f = frames(a.video, a.fps)
    px = f.reshape(-1, 3).astype(np.int32)
    key = (px[:, 0] >> 4) * 256 + (px[:, 1] >> 4) * 16 + (px[:, 2] >> 4)
    bins, counts = np.unique(key, return_counts=True)
    order = np.argsort(-counts)
    cols = []
    for i in order[:200]:
        m = key == bins[i]
        mean = px[m].mean(axis=0)
        n = int(counts[i])
        for c in cols:
            if np.linalg.norm(c["rgb"] - mean) < 36:
                c["n"] += n
                break
        else:
            cols.append({"rgb": mean, "n": n})
    cols.sort(key=lambda c: -c["n"])
    tot = len(px)
    out_cols = [{"hex": "#%02X%02X%02X" % tuple(int(round(v)) for v in c["rgb"]),
                 "share_pct": round(100 * c["n"] / tot, 1)} for c in cols[:a.top]]
    # accents: the most common saturated, reasonably bright colours (often tiny shares of the frame)
    mx, mn = px.max(axis=1), px.min(axis=1)
    sat = (mx - mn) / np.maximum(mx, 1)
    s_mask = (sat > 0.45) & (mx > 90)
    acc = []
    if s_mask.any():
        sk = key[s_mask]
        sb, sc = np.unique(sk, return_counts=True)
        for i in np.argsort(-sc)[:60]:
            mean = px[s_mask][sk == sb[i]].mean(axis=0)
            for c in acc:
                if np.linalg.norm(c["rgb"] - mean) < 48:
                    c["n"] += int(sc[i]); break
            else:
                acc.append({"rgb": mean, "n": int(sc[i])})
        acc.sort(key=lambda c: -c["n"])
    accents = [{"hex": "#%02X%02X%02X" % tuple(int(round(v)) for v in c["rgb"]),
                "share_pct": round(100 * c["n"] / tot, 2)} for c in acc[:3]]
    luma = (0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]).mean(axis=(1, 2)) / 255
    res = {"frames_sampled": int(len(f)), "dominant": out_cols, "accents": accents,
           "mean_luma": round(float(luma.mean()), 3),
           "dark_frames_pct": round(float((luma < 0.25).mean() * 100), 1),
           "light_frames_pct": round(float((luma > 0.65).mean() * 100), 1)}
    json.dump(res, open(a.out, "w"), indent=2)
    print(json.dumps(res))


if __name__ == "__main__":
    main()
