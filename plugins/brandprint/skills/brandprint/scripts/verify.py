#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""verify.py - check candidate launch videos with yt-dlp metadata (no download) and pick the top N.

    uv run verify.py candidates.json [--top 8] [--out films.json] [--max-minutes 5]

Input: a JSON array of {"url", "date", "title", "kind", "views"} (see SKILL.md).
Output: films.json, most viewed first, with id, url, title, date, duration_s, views, platform.
Also writes verify-log.json: every candidate with why it was kept or dropped.

Dropped: not a video, livestream, longer than --max-minutes, or unreachable.
If the platform answers "confirm you're not a bot" or asks for a login, the script STOPS and
exits 3. Do not work around it: tell the user and finish with what you have.
"""
import argparse, json, re, shutil, subprocess, sys, time

BLOCK = re.compile(r"not a bot|sign in to confirm|log ?in|cookies|rate.?limit|429|authenticat", re.I)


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("candidates")
    ap.add_argument("--top", type=int, default=8)
    ap.add_argument("--out", default="films.json")
    ap.add_argument("--max-minutes", type=float, default=5)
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
                "kind": c.get("kind", ""), "date": f"{d[:4]}-{d[4:6]}-{d[6:]}" if d else c.get("date", ""),
                "duration_s": round(dur, 1), "views": info.get("view_count") or c.get("views") or 0,
                "platform": info.get("extractor_key", "").lower()}
        kept.append(film)
        log.append({"url": url, "kept": True, "views": film["views"], "duration_s": film["duration_s"]})
        time.sleep(1)
    kept.sort(key=lambda f: -(f["views"] or 0))
    json.dump(kept[:a.top], open(a.out, "w"), indent=2)
    json.dump(log, open("verify-log.json", "w"), indent=2)
    print(f"{len(kept)} verified, {len(kept[:a.top])} picked -> {a.out}")
    sys.exit(3 if blocked else 0)


if __name__ == "__main__":
    main()
