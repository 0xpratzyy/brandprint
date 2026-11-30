#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""verify.py - check candidate launch videos with yt-dlp metadata (no download) and pick N of them.

    uv run verify.py candidates.json [--top 8] [--out films.json] [--max-minutes 5] [--recent-months 24]

Input: a JSON array of {"url", "date", "title", "kind", "source", "views"} (see SKILL.md).
Output: films.json, most viewed first, with id, url, title, kind, source, date, duration_s, views, platform.
Also writes verify-log.json: every candidate with why it was kept or dropped, and why a film was picked.

Dropped: not a video, livestream, longer than --max-minutes, or unreachable.
A video file on the brand's own site has no platform metadata; its length is read with ffprobe.

Picking the N: by views, because that is the best sign a film mattered, with one guarantee, because raw
views alone favour old films: at least half of the N are from the last --recent-months months, when that
many exist. On top of the N, one video from the brand's own site ("source": "site") is added when one
verified. It is an extra, not one of the N, because a site video can turn out to be a customer's clip.

If the platform answers "confirm you're not a bot" or asks for a login, the script STOPS and
exits 3. Do not work around it: tell the user and finish with what you have.
"""
import argparse, datetime, json, re, shutil, subprocess, sys, time
from urllib.parse import urlparse

BLOCK = re.compile(r"not a bot|sign in to confirm|log ?in|cookies|rate.?limit|429|authenticat", re.I)
MEDIA_FILE = re.compile(r"\.(mp4|webm|mov|m4v|m3u8)$", re.I)


def ytdlp():
    """yt-dlp on PATH, or the newest release fetched by uv (so yt-dlp needs no install of its own)."""
    if shutil.which("yt-dlp"):
        return [shutil.which("yt-dlp")]
    if shutil.which("uvx"):
        return [shutil.which("uvx"), "--from", "yt-dlp[default,curl-cffi]@latest", "yt-dlp"]
    sys.exit("yt-dlp not found. Install uv (it fetches yt-dlp on demand) or yt-dlp itself, then run again.")


YTDLP = None


def meta(url):
    global YTDLP
    YTDLP = YTDLP or ytdlp()
    p = subprocess.run(YTDLP + ["--skip-download", "--dump-json", "--no-playlist", "--no-warnings",
                                "--no-update", url], capture_output=True, text=True, timeout=180)
    if p.returncode != 0:
        return None, (p.stderr.strip().splitlines() or ["failed"])[-1]
    return json.loads(p.stdout.splitlines()[0]), ""


def file_duration(url):
    """Length in seconds of a video file at a direct address, read with ffprobe; 0 when it can't be read."""
    if not shutil.which("ffprobe"):
        return 0
    try:
        p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", url],
                           capture_output=True, text=True, timeout=90)
        return float(p.stdout.strip().splitlines()[0])
    except (subprocess.TimeoutExpired, ValueError, IndexError):
        return 0


def is_file_url(url, info):
    return bool(info.get("direct")) or bool(MEDIA_FILE.search(urlparse(url).path))


def pick(kept, top, recent_months, today=None):
    """Choose `top` films from the verified ones. Returns (films most viewed first, {id: reason})."""
    today = today or datetime.date.today()
    cutoff = (today - datetime.timedelta(days=round(recent_months * 30.44))).isoformat()
    by_views = sorted(kept, key=lambda f: -(f["views"] or 0))
    chosen, why = [], {}

    def take(f, reason):
        if f not in chosen and len(chosen) < top:
            chosen.append(f)
            why[f["id"]] = reason

    site = [f for f in kept if f.get("source") == "site"]
    ranked = [f for f in by_views if f not in site[:1]]
    recent = [f for f in ranked if f["date"] and f["date"] >= cutoff]
    need = min(len(recent), -(-top // 2))
    for f in recent[:need]:
        take(f, f"most viewed of the last {recent_months:g} months")
    for f in ranked:
        take(f, "most viewed")
    chosen.sort(key=lambda f: -(f["views"] or 0))
    if site:
        chosen.append(site[0])
        why[site[0]["id"]] = "extra: from the brand's own site"
    return chosen, why


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("candidates")
    ap.add_argument("--top", type=int, default=8)
    ap.add_argument("--out", default="films.json")
    ap.add_argument("--max-minutes", type=float, default=5)
    ap.add_argument("--recent-months", type=float, default=24)
    a = ap.parse_args()
    cands = json.load(open(a.candidates))
    seen, kept, log, blocked = set(), [], [], False
    for c in cands:
        url = c["url"]
        if url in seen:
            continue
        seen.add(url)
        info, err = meta(url)
        if info is None:
            log.append({"url": url, "dropped": err})
            if BLOCK.search(err) and "no video" not in err.lower():
                blocked = True
                print(f"STOP: {url}: {err}", file=sys.stderr)
                break
            continue
        dur = info.get("duration") or 0
        if not dur and is_file_url(url, info):
            dur = file_duration(info.get("url") or url)
        why = None
        if info.get("is_live") or info.get("was_live"):
            why = "livestream"
        elif not dur:
            why = "no duration (not a video)"
        elif dur > a.max_minutes * 60:
            why = f"longer than {a.max_minutes:g} min"
        if why:
            log.append({"url": url, "dropped": why})
            continue
        d = info.get("upload_date") or ""
        film = {"id": info.get("id"), "url": url, "title": c.get("title") or info.get("title"),
                "kind": c.get("kind", ""), "source": c.get("source", ""),
                "date": f"{d[:4]}-{d[4:6]}-{d[6:]}" if d else c.get("date", ""),
                "duration_s": round(dur, 1), "views": info.get("view_count") or c.get("views") or 0,
                "platform": info.get("extractor_key", "").lower()}
        kept.append(film)
        log.append({"url": url, "id": film["id"], "kept": True, "views": film["views"], "duration_s": film["duration_s"]})
        time.sleep(1)
    films, why = pick(kept, a.top, a.recent_months)
    for row in log:
        if row.get("kept"):
            row["picked"] = why.get(row["id"], False)
    json.dump(films, open(a.out, "w"), indent=2)
    json.dump(log, open("verify-log.json", "w"), indent=2)
    extra = sum(1 for f in films if why.get(f["id"], "").startswith("extra"))
    print(f"{len(kept)} verified, {len(films) - extra} picked" + (f" plus {extra} from the brand's site" if extra else "") + f" -> {a.out}")
    sys.exit(3 if blocked else 0)


if __name__ == "__main__":
    main()
