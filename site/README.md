# The Brandprint site

The page at https://brandprint.refs.video. Plain HTML, CSS and JavaScript in `public/`, with no build step and no framework.

Everything the page shows about a brand comes from a real run of the skill. `tools/build-data.py` reads the run folders and writes `public/data.js`:

```bash
python3 tools/build-data.py /path/to/runs figma duolingo raycast
```

Each brand is a folder `brandprint-<slug>/` exactly as the skill writes it. If the run kept its videos (`keep`), the script also samples the colour of the frames through time with ffmpeg, which is what the colour strips are drawn from. An optional `site.json` in a run folder holds the few things the page needs that `kit.json` has no field for, copied by hand from that run's `kit.md` (short row labels, the title card that was measured, colours the kit set aside).

Preview it with any static server:

```bash
python3 -m http.server 4317 --directory public
```

Deploy with `npx wrangler deploy` from this folder.

The films are not in this repository, and no frame of any film is shown on the page: only measurements and colours averaged from the frames.
