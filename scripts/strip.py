#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = ["pillow"]
# ///
"""strip.py - frames you can count: stills and motion strips for a kit's signature elements.

    uv run strip.py <video> --still --at 12.3 [--box x,y,w,h] --out signatures/orb.jpg
    uv run strip.py <video> --find  --at 10 --seconds 4 [--box x,y,w,h] --out find.jpg
    uv run strip.py <video>         --at 12.0 [--box x,y,w,h] --out signatures/orb-motion.jpg

--still   one frame, cropped to the box.
--find    a coarse sheet: 24 frames spread evenly over --seconds, each labelled with its time. Use it to
          find the moment a move starts before you make the strip.
(default) a motion strip: 24 frames in a row from --at, each labelled with its number and the time since
          the first. Films at 50 or 60 frames a second are sampled every second frame, so a strip always
          covers about 0.8 to 1 second; the label shows the real frame number either way.

--box is left,top,width,height in the video's own pixels, the same as palette.py and textbox.py.
It prints the film's frame rate, the step and the time covered, so frame counts turn into seconds.
"""
import argparse, json, subprocess, sys, tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

COLS, ROWS, TILE_W = 6, 4, 480


def probe(path):
    p = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height,r_frame_rate", "-of", "json", path], capture_output=True, text=True)
    try:
        st = json.loads(p.stdout)["streams"][0]
        num, den = st["r_frame_rate"].split("/")
        return int(st["width"]), int(st["height"]), float(num) / float(den or 1)
    except (KeyError, IndexError, ValueError, ZeroDivisionError):
        sys.exit("ffprobe could not read the video: " + p.stderr[-200:])


def parse_box(text, w, h):
    try:
        x, y, bw, bh = (int(v) for v in text.split(","))
    except ValueError:
        sys.exit("--box is left,top,width,height in pixels, for example --box 320,180,640,360")
    if bw <= 0 or bh <= 0 or x < 0 or y < 0 or x + bw > w or y + bh > h:
        sys.exit(f"--box {text} does not fit inside the {w}x{h} frame (left,top,width,height)")
    return x, y, bw, bh


def grab(path, at, vf, count, out_dir, extra=()):
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{at}", *extra, "-i", path, "-vf", vf, "-fps_mode", "vfr",
           "-frames:v", str(count), str(out_dir / "%03d.png")]
    p = subprocess.run(cmd, capture_output=True, text=True)
    files = sorted(out_dir.glob("*.png"))
    if p.returncode != 0 or not files:
        sys.exit("ffmpeg could not read frames: " + p.stderr[-300:])
    return files


def label_font(size):
    for name in ("/System/Library/Fonts/Menlo.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
                 "C:/Windows/Fonts/consola.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def sheet(files, labels, out):
    tiles = [Image.open(f).convert("RGB") for f in files]
    tw, th = tiles[0].size
    rows = -(-len(tiles) // COLS)
    img = Image.new("RGB", (COLS * tw, rows * th), (0, 0, 0))
    font = label_font(max(13, tw // 26))
    d = ImageDraw.Draw(img)
    for i, (t, text) in enumerate(zip(tiles, labels)):
        x, y = (i % COLS) * tw, (i // COLS) * th
        img.paste(t, (x, y))
        box = d.textbbox((0, 0), text, font=font)
        d.rectangle((x, y, x + box[2] + 12, y + box[3] + 10), fill=(0, 0, 0))
        d.text((x + 6, y + 4), text, fill=(255, 255, 255), font=font)
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    img.save(out, quality=88)
    return img.size


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--at", type=float, required=True, help="start time in seconds")
    ap.add_argument("--box", help="left,top,width,height in the video's own pixels")
    ap.add_argument("--out", required=True)
    ap.add_argument("--still", action="store_true", help="one frame")
    ap.add_argument("--find", action="store_true", help="24 frames spread over --seconds, to locate a move")
    ap.add_argument("--seconds", type=float, default=4.0, help="window for --find (default 4)")
    ap.add_argument("--step", type=int, default=0, help="take every Nth frame (default: 1, or 2 at 50 fps and above)")
    a = ap.parse_args()

    w, h, fps = probe(a.video)
    crop = ""
    if a.box:
        x, y, bw, bh = parse_box(a.box, w, h)
        crop = f"crop={bw}:{bh}:{x}:{y},"
    count = COLS * ROWS

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        if a.still:
            f = grab(a.video, a.at, f"{crop}null", 1, tmp)[0]
            Path(a.out).parent.mkdir(parents=True, exist_ok=True)
            Image.open(f).convert("RGB").save(a.out, quality=92)
            print(json.dumps({"still": a.out, "at_s": a.at, "fps": round(fps, 3)}))
            return
        if a.find:
            every = a.seconds / count
            files = grab(a.video, a.at, f"{crop}fps={count / a.seconds:.4f},scale={TILE_W}:-2", count, tmp,
                         extra=("-t", f"{a.seconds + every}"))
            labels = [f"{a.at + i * every:.2f}s" for i in range(len(files))]
            size = sheet(files, labels, a.out)
            print(json.dumps({"find": a.out, "from_s": a.at, "to_s": round(a.at + a.seconds, 2),
                              "one_tile_every_s": round(every, 3), "tiles": len(files), "size": size}))
            return
        step = a.step or (2 if fps >= 49 else 1)
        vf = f"{crop}select='not(mod(n\\,{step}))',scale={TILE_W}:-2"
        files = grab(a.video, a.at, vf, count, tmp)
        labels = [f"f{i * step} +{i * step / fps:.2f}s" for i in range(len(files))]
        size = sheet(files, labels, a.out)
        print(json.dumps({"strip": a.out, "from_s": a.at, "fps": round(fps, 3), "every_nth_frame": step,
                          "frames_shown": len(files), "covers_s": round(len(files) * step / fps, 2), "size": size}))


if __name__ == "__main__":
    main()
