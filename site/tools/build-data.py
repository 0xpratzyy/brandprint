#!/usr/bin/env python3
"""Build public/data.js from real Brandprint run folders.

    python3 tools/build-data.py /path/to/runs raycast figma duolingo

Each brand is a folder `<runs>/brandprint-<slug>/` exactly as the skill writes it. The site shows only what
those runs measured: kit.json, each film's shots, pacing, loudness and palette from its dissect output, and
(when the run kept `source.*`) the colour of the frames through time, sampled with ffmpeg.

An optional `site.json` in a run folder holds the few things the page needs that kit.json has no field for,
all copied by hand from that run's kit.md: short row labels, the title card that was measured, colours the
kit set aside. Nothing in it is invented.
"""
import base64
import colorsys
import json
import re
import subprocess
import sys
from pathlib import Path

COLS, ROWS = 144, 4
CANVAS = (0x0C, 0x0C, 0x0D)

runs = Path(sys.argv[1])
slugs = sys.argv[2:]
out = Path(__file__).resolve().parent.parent / "public" / "data.js"


def rgb(hex_):
    h = hex_.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def to_hex(c):
    return "#%02X%02X%02X" % tuple(max(0, min(255, round(v))) for v in c)


def lum(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (f(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def chroma_score(c):
    h, s, v = colorsys.rgb_to_hsv(*(x / 255 for x in c))
    return s * (0.35 + 0.65 * v), s


def readable(c, floor=5.0):
    """Lighten a colour until it reads as text on the page background."""
    c = list(c)
    for _ in range(40):
        if contrast(c, CANVAS) >= floor:
            break
        c = [v + (255 - v) * 0.08 for v in c]
    return tuple(c)


def strip(video, duration):
    """COLS x ROWS average colours of the film through time, column by column."""
    fps = max(0.2, COLS * 1.25 / duration)
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(video), "-an", "-vf", f"fps={fps:.4f},scale=1:{ROWS}:flags=area",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True, check=True).stdout
    n = len(raw) // (ROWS * 3)
    if n == 0:
        return None
    cols = bytearray()
    for i in range(COLS):
        k = min(n - 1, int(i * n / COLS))
        cols += raw[k * ROWS * 3:(k + 1) * ROWS * 3]
    return bytes(cols)


def short_label(fmt):
    f = fmt.lower()
    for key, label in (("teaser", "teaser"), ("explainer", "explainer"), ("reveal", "product reveal"), ("site loop", "site loop"),
                       ("brand film", "brand film"), ("campaign", "campaign"), ("feature", "feature launch"), ("launch", "launch film")):
        if key in f:
            return label
    return " ".join(f.split()[:2])


def film_formats(kit_md):
    """id -> format, from the Films table that ends kit.md."""
    out_ = {}
    block = kit_md.split("## Films")[-1]
    for line in block.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 5 and not set(cells[0]) <= set("-: ") and cells[0].lower() != "film":
            out_[cells[0].strip("`")] = cells[-1]
    return out_


brands = []
for slug in slugs:
    run = runs / f"brandprint-{slug}"
    kit = json.loads((run / "kit.json").read_text())
    kit_md = (run / "kit.md").read_text()
    site = json.loads((run / "site.json").read_text()) if (run / "site.json").exists() else {}
    meta = {f["id"]: f for f in json.loads((run / "films.json").read_text())}
    formats = film_formats(kit_md)
    labels = site.get("labels", {})

    films = []
    for fid in meta:
        d = run / "films" / fid
        if not (d / "data" / "analysis.json").exists():
            continue
        a = json.loads((d / "data" / "analysis.json").read_text())
        p = json.loads((d / "data" / "palette.json").read_text()) if (d / "data" / "palette.json").exists() else {}
        shots = a["shots"]
        speech, bed, tempo = a.get("speech") or {}, a.get("bed") or {}, a.get("tempo") or {}
        video = next((v for v in sorted(d.glob("source.*")) if v.suffix in (".mp4", ".webm", ".mkv", ".mov")), None)
        colours = strip(video, a["video"]["duration"]) if video else None
        films.append({
            "id": fid,
            "title": meta[fid].get("title", ""),
            "date": meta[fid].get("date", ""),
            "views": meta[fid].get("views"),
            "format": formats.get(fid, meta[fid].get("kind", "")),
            "label": labels.get(fid) or short_label(formats.get(fid, meta[fid].get("kind", "film"))),
            "length": round(a["video"]["duration"], 1),
            "fps": a["video"].get("fps"),
            "shots": [[round(s["start"], 2), round(s["end"], 2)] for s in shots],
            "cpm": a["pacing"]["cuts_per_min"],
            "first_cut": round(a["pacing"]["first_cut_at"], 2) if a["pacing"].get("first_cut_at") is not None else None,
            "mean_shot": a["pacing"]["shot_len"]["mean"],
            "lufs": a["loudness"]["integrated_lufs"],
            "peak": a["loudness"]["true_peak_dbfs"],
            "wpm": speech.get("wpm"),
            "bed_below_voice_db": bed.get("bed_below_voice_db"),
            "bpm": tempo.get("bpm"),
            "bpm_confidence": tempo.get("confidence"),
            "luma": p.get("mean_luma"),
            "strip": base64.b64encode(colours).decode() if colours else None,
        })
    films.sort(key=lambda f: f["length"])

    # what happened to every candidate
    log = json.loads((run / "verify-log.json").read_text()) if (run / "verify-log.json").exists() else []
    dropped = {}
    for item in log:
        why = item.get("dropped")
        if not why:
            continue
        key = "over 5 minutes" if "longer" in why else ("a livestream" if "live" in why.lower() else "unreadable by yt-dlp" if "ERROR" in why else why[:40])
        dropped[key] = dropped.get(key, 0) + 1
    found = len(json.loads((run / "candidates.json").read_text())) if (run / "candidates.json").exists() else len(log)
    # one entry per candidate, in the order the run listed them: where it was, and what verify decided
    cands = []
    for item in log:
        url = item.get("url", "")
        host = re.sub(r"^www\.", "", re.sub(r"^https?://", "", url).split("/")[0])
        src = ("youtube" if "youtu" in host else "x" if host in ("x.com", "twitter.com") else "tiktok" if "tiktok" in host
               else "vimeo" if "vimeo" in host else "instagram" if "instagram" in host else "linkedin" if "linkedin" in host else "site")
        vid = re.search(r"(?:v=|youtu\.be/|/shorts/)([\w-]{6,})", url)
        if item.get("kept"):
            state = "pick" if (vid and vid.group(1) in meta) or any(m.get("url") == url for m in meta.values()) else "spare"
            cands.append({"src": src, "state": state, "id": vid.group(1) if vid and state == "pick" else None})
        else:
            why = item.get("dropped", "")
            cands.append({"src": src, "state": "drop",
                          "why": "over 5 min" if "longer" in why else "livestream" if "live" in why.lower() else "unreadable" if "ERROR" in why else "dropped"})

    # the page's accent for this brand: the most colourful hex the kit measured
    measured = [rgb(p["hex"]) for p in kit["palette"] if re.fullmatch(r"#[0-9A-Fa-f]{6}", p["hex"])]
    ranked = sorted(measured, key=lambda c: chroma_score(c)[0], reverse=True)
    vivid = [c for c in ranked if chroma_score(c)[1] > 0.28]
    accent = rgb(site["accent"]) if site.get("accent") else (vivid[0] if vivid else (0xF2, 0xF3, 0xF4))
    mesh = [rgb(h) for h in site["mesh"]] if site.get("mesh") else (vivid[:4] or ranked[:2] or [accent])

    brands.append({
        "slug": slug,
        "handle": kit["handle"],
        "kit": kit,
        "films": films,
        "kit_words": len(kit_md.split()),
        "found": found,
        "kept": sum(1 for i in log if i.get("kept")),
        "dropped": dropped,
        "cands": cands,
        "accent": to_hex(accent),
        "accent_ink": to_hex(readable(accent)),
        "on_accent": "#0C0C0D" if lum(accent) > 0.32 else "#FFFFFF",
        "mesh": [to_hex(c) for c in mesh],
        "site": site,
    })
    print(slug, kit["handle"], len(films), "films", sum(len(f["shots"]) for f in films), "shots",
          "strips:", sum(1 for f in films if f["strip"]), "accent", to_hex(accent), "found", found, "dropped", dropped)

data = {"cols": COLS, "rows": ROWS, "brands": brands}
out.write_text(
    "/* Real output of the Brandprint skill, one run per brand. Built by tools/build-data.py; do not edit by hand. */\n"
    "window.BP=" + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";\n")
print(out, out.stat().st_size, "bytes")
