# brandprint

**Work out a brand's video house style from its own launch videos.**

Give it anything that points at the brand: an X handle, a website, any channel (YouTube, TikTok, Instagram, Vimeo, LinkedIn), or just its name. It finds the brand's official launch videos (on its own site and its accounts), measures them, and writes the brand's house style as a kit that people and agents can follow to make a *new* film that looks, moves and sounds like the brand.

```text
brandprint @linear
```

It runs on your computer, with no account, no API key and no login.

See it with real kits for three brands: **[brandprint.refs.video](https://brandprint.refs.video)**.

## What it does

1. **Finds** the brand's own launch videos: first on its website (homepage, product pages, changelog, blog: embedded YouTube/Vimeo players and the site's own video files, including background loops), then the uploads on its official channels (YouTube, TikTok, Vimeo; Instagram and LinkedIn where they can be read without a login), then at least eight web searches. It only keeps URLs it actually saw, and never guesses an id.
2. **Verifies** them with yt-dlp metadata (no download): title, date, duration, views. It drops livestreams, talks and anything over five minutes, and picks N (default 8) by views, keeping at least half from the last two years, plus one video from the brand's own site as an extra.
3. **Measures** each film with its built-in copy of [dissect](https://github.com/0xpratzyy/dissect): every cut, pace, loudness, voice, music, frame sheets. Three small helpers add what dissect doesn't: the real colours from the frames (`palette.py`), the on-screen text height in pixels (`textbox.py`), and stills and numbered frame strips of anything worth a closer look (`strip.py`).
4. **Writes the kit** across the films. A rule goes in only when it recurs, and the kit says in how many films ("3 of 5"). Measured numbers come before adjectives; a font, hex or number it didn't see or measure is never invented.

## What it picks up

**What the films share** (the rules):

| | |
|---|---|
| Palette | hexes with roles, how often each appears, light or dark |
| Type | typeface (named from the brand's own site when it can), weights, case, cap heights in px, how text enters and leaves |
| Logo and end card | when the logo appears, the end-card layout, how long it holds, the call to action |
| Motion | characteristic moves, how many frames an entrance takes, overshoot or not |
| Pacing | length, shots, average shot, first cut, cuts per minute, how the hook is built |
| Camera | framing, depth of field, how product UI is shown |
| Transitions | the types that recur |
| Sound | music, tempo, loudness, voice, captions |
| Formats | the 2 to 5 film formats the brand reuses, each with a beat sheet |

**What is the brand's own** (the toolbox): 5 to 12 signature elements, the things you'd recognise with the logo covered. A dot-grid pattern, a mascot, a bouncy way of entering, a typeface with character, portraits lit one way. Each one gets a name, a description precise enough to rebuild it, where it was seen, and a cropped still in `signatures/`. Anything that moves also gets a strip of 24 numbered frames (`strip.py`), so "jumpy" becomes "enters in 8 frames, overshoots, settles in 4". A signature is recorded even when only one film uses it, and the kit says so.

**How it feels**: three to five plain words (playful, cute, cold, precise), each tied to the things in the kit that cause it.

## Install

Brandprint is a skill: a folder your agent reads. Clone it into the agent's skills folder and run the setup once.

**Claude Code**:

```bash
git clone https://github.com/0xpratzyy/brandprint ~/.claude/skills/brandprint && ~/.claude/skills/brandprint/setup.sh
```

**Codex**:

```bash
git clone https://github.com/0xpratzyy/brandprint ~/.agents/skills/brandprint && ~/.agents/skills/brandprint/setup.sh
```

**OpenCode**:

```bash
git clone https://github.com/0xpratzyy/brandprint ~/.config/opencode/skills/brandprint && ~/.config/opencode/skills/brandprint/setup.sh
```

`setup.sh` checks for the two tools Brandprint needs, installs what is missing, and fetches the measuring engine's Python packages so the first run is quick. The measuring engine itself ([dissect](https://github.com/0xpratzyy/dissect)) ships inside the skill, so there is nothing else to add. To update later: `git -C ~/.claude/skills/brandprint pull`.

| Tool | Why | What `setup.sh` does |
|---|---|---|
| [uv](https://docs.astral.sh/uv/) | Runs the scripts and installs their Python packages; also fetches yt-dlp on demand | `brew install uv`, or uv's own installer where there is no Homebrew |
| ffmpeg | Frames, audio, loudness | `brew install ffmpeg`; without Homebrew it prints the command for your system |

`./setup.sh --check` only reports and installs nothing. If you skip setup, the skill runs the same check on its first use and tells you before it installs anything.

The repo is also a Claude Code plugin, for anyone who prefers that: `claude plugin marketplace add 0xpratzyy/brandprint && claude plugin install brandprint@brandprint`.

## Use

Just talk to Claude:

- `brandprint @raycast`
- `brandprint linear.app`
- `brandprint https://www.youtube.com/@vercel`
- `brandprint tiktok.com/@duolingo`
- `brandprint @linear, use 12 films`
- `what's the video house style of @vercel?`
- `make a launch video that looks like Notion's launches`

Each run writes a folder `./brandprint-<slug>/`:

```text
kit.md          the house style, readable by people and agents
kit.json        the same, structured
signatures/     a still for each signature element, and a frame strip for each one that moves
films/<id>/     each film's dissect output: facts.md, data/ (analysis, palette), sheets/
sources.md      every URL used
candidates.json, films.json, verify-log.json
```

To make a new film, hand an agent the kit: `make a 30 s film for <new feature> in the style of ./brandprint-raycast/kit.md`. The kit ends with a starter prompt that tells the agent to pick the closest existing film and follow its shot list and timing.

## What you get

A short excerpt from a real run on `@raycast` with five films (a teaser, three presenter-led update explainers and a product reveal, all from its official YouTube channel; the X posts it found couldn't be read by yt-dlp):

```text
## 5. Pacing and cut rhythm
| Film | Length | Shots | Mean shot | Cuts/min | First cut |
| Mi173xGb0ZA teaser | 38.6 s | 7 | 5.51 s | 9.3 | 5.67 s |
| 73pdeHCGerA product reveal | 84.5 s | 26 | 3.25 s | 17.8 | 4.04 s |
| uJ70iGerYzE explainer | 160.7 s | 29 | 5.54 s | 10.5 | 2.08 s |
...
- Constant: no cut in the first 3 s in 4 of 5 films; the first change of
  any kind lands at 0.95 to 2.35 s.

## 2. Type
- Cap height at 1080p (textbox.py): 118 px for "Public Beta" (0:49 in
  uJ70iGerYzE), 106 px for the capital A of "AI Chat Upgrades".
- Teaser: monospaced capitals centred on pure black, about 30 px cap height.

## 10. Rules for a new film
1. Always make the film dark: a near-black base (#030303 to #070809), with
   at most one red accent in small amounts.
4. Always hold the first 3 s without a cut; give the hook as a change inside
   the first shot between 1 and 2.5 s.
11. Keep the music tonal and low: 8 to 25 dB under the voice, a mix near
    -14 LUFS, peaks near -1 dBFS. No hits on cuts.
```

The kit also says what it couldn't measure (here: easing curves, transition lengths in frames, the exact brand red on a flat graphic).

## How long it takes

On a laptop, dissect at quick depth takes about 20 to 40 seconds for a film of one to five minutes (the first run also downloads a speech model). Five films measured in about two minutes; finding and verifying the films, and writing the kit, is most of the rest.

## Rules

- **Public posts only.** No logins, no cookies, no user-agent spoofing.
- **Blocked means stopped.** If a site asks you to prove you're not a bot, Brandprint stops downloading, says so, and finishes with the films it has. No workarounds.
- **Your own downloads are temporary.** Raw videos are deleted after the run (kept only if you ask).
- **Learn a style, don't copy a film.** The kit describes how a brand's films are built. Quotes from films stay under 15 words. Respect each brand's trademarks and the platforms' terms.
- **Honest about gaps.** If the brand mostly posts presenter explainers and few produced films, the kit says so and labels each film's format.

## Limits

- yt-dlp can't always read an X post, especially one whose link card points elsewhere. Then the brand's YouTube uploads are used.
- Easing curves and transition lengths aren't measured by dissect; the kit says "not measured" rather than guessing.
- Fonts are named only when recognisable from the frames.
- A kit drawn from five films is a sketch; use more films (`use 12 films`) for a firmer one.

If you want real reference films for the new video, [Refs](https://refs.video) is a library of launch videos broken down shot by shot.

## License

MIT
