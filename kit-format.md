# Kit format

Write both files in the output folder `./brandprint-<handle>/`. Read every film's `facts.md`,
`data/analysis.json`, `data/palette.json` and frame sheets before writing.

## Method

A kit holds two kinds of finding, and both matter:

- **Constants**: what the films share. They become the rules (sections 1 to 8, 10 and 11).
- **Signatures**: the distinctive things this brand owns, the ones a viewer would recognise with the
  logo covered. They become the toolbox (section 9). A signature does not have to be in most films.

### Constants

Work across films, not film by film. A rule belongs in the kit only when it recurs: say in how many
of the N films it holds ("3 of 5 films") and name example film ids. Separate what every film does from
what changes with the kind of film. Prefer measured numbers over adjectives, and say where each came from:

| Number | Where it comes from |
|---|---|
| shot lengths, cuts per minute, first cut, picture changes, motion | `facts.md` / `analysis.json` (`pacing`, `shots`) |
| loudness (LUFS), music tempo (only when `confidence` is 0.5 or more), voice pace | `analysis.json` (`loudness`, `tempo`, `speech`) |
| dominant colours and brightness | `data/palette.json` (`scripts/palette.py`) |
| a brand colour you saw on a logo, button or card | `palette.py <video> --at S --box x,y,w,h` (median of that region; the box is left, top, width, height in the video's own pixels) |
| cap height of a title | `textbox.py <video> --at S --box x,y,w,h`, scaled to 1080 px tall |
| how fast something enters, whether it overshoots or bounces | a motion strip (below): count the frames |
| font family names, logo file, colour variables | the brand's own website (its CSS and header); label them "(site)" |
| typeface, easing, camera moves, transitions, layout | what you see on the sheets; label it "(seen)" and name a font only when you can recognise it |

Never invent a font name, hex or number you did not see or measure. If you are unsure, say so.
Palette from footage that shows people or rooms is skin, wood and lamps, not brand: take brand colours
only from graphics, UI, logos and title cards. Where films disagree, give the range and which kind of
film sits where. Note eras if the style changed (a rebrand), with dates; the newest era is the default.
Quotes from a film stay under 15 words.

### Signatures

Averages miss what makes a brand's films its own: a dot-grid pattern, a mascot, a bouncy way of
entering, a typeface with character, portraits lit one way. Collect these on purpose.

Go through every film's sheets again with one question: **what here would I recognise as this brand
with the logo covered, and could reuse in a new film?** Look for each of these kinds:

| Kind | What to look for |
|---|---|
| motif | a pattern or shape that repeats: dot grid, rings, orbs, grain, a line style, a recurring object |
| character | a mascot or figure: how it is drawn, what it does, how it reacts |
| graphic system | corner radius, stroke weight, shadows, flat or 3D, texture, how icons and illustrations are drawn |
| footage | how people and places are shot: portraits, lighting, grade, crop, real or staged |
| type | the font's personality, a distinctive letterform, how words are set and how they animate |
| motion | the way things move: bounce, overshoot, snap, glide, squash and stretch, stagger |
| ui | how the product is shown: device frame, floating card, zoomed crop, cursor, highlights |
| layout | a composition that repeats: one object centred, split screen, grid, text position |
| sound | a sting, a recurring effect, the character of the voice |
| copy | a headline pattern, a sign-off line, how the brand talks on screen |

Record a signature even when only one film uses it, if it is strong and reusable; say "1 of N films"
so the reader knows it is an experiment, not a habit. Aim for 5 to 12. For each one:

1. **Save a still**, cropped to the thing itself, in `signatures/`, at a moment when it is at rest and
   fully visible (not in the middle of a transition). `--box` is left,top,width,height in the video's own pixels:
   `uv run scripts/strip.py films/<id>/source.mp4 --still --at 12.3 --box 320,180,640,360 --out signatures/<slug>.jpg`
2. **If it moves, save a motion strip**: 24 frames in a row in one image, 6 to a row, each labelled with
   its frame number and time, cropped to the element so it is big enough to judge. Find the start of the
   move first with `--find` (24 frames spread over a few seconds, labelled with their times):
   `uv run scripts/strip.py films/<id>/source.mp4 --find --at 10 --seconds 4 --out find.jpg`
   `uv run scripts/strip.py films/<id>/source.mp4 --at 12.0 --box 320,180,640,360 --out signatures/<slug>-motion.jpg`
   Start it one or two frames before the move. A strip that shows no movement, or the wrong shot, is
   retaken. Read the strip and count: frames from first appearance to rest, whether it passes its resting place and comes back (overshoot), whether it bounces, whether
   the shape squashes or stretches, how many frames it then holds. The labels give the time of each frame; `strip.py`
   also prints the film's frame rate. If 24 frames do not cover the move, make a second strip that starts where the first
   ended. If the strip does not show whether it overshoots or squashes, write that you could not tell.
3. **Measure what can be measured**: its colour (`palette.py --box`), its size as a share of the frame
   width or height, a corner radius as a share of the element's height, the pitch of a pattern as a
   share of the frame width, a letter's cap height (`textbox.py`).
4. **Write how to rebuild it**: enough for someone who has not seen the film to draw or animate it.
   "A grid of round dots, each about 0.6% of the frame width, pitch about 1.6%, ivory at 40% on black;
   dots near the subject grow to twice the size" is a signature. "A cool dot pattern" is not.
5. **Write what it is used for** (background, transition, hero object, end card, emphasis) and when a
   new film should use it.
6. **Say which era it belongs to** when the brand's look has changed. A signature from an old look is
   worth recording, but section 11 picks from the current one.

The still and the strip are the evidence. A signature without a still, a film id and a time is cut.

### Feel

End with the character of the films in 3 to 5 plain words (playful, cute, cold, precise, loud, calm).
Each word needs its causes, things already recorded in the kit: "cute: the mascot's round eyes
(signature 2), corner radius near half the element height, entrances that overshoot and settle in 9
frames, a candy palette". A word with no cause is cut. This is what tells an agent how the film
should feel, so it can make choices the rules do not cover.

### The brand's own assets

The website was opened in stage 1. Take from it what the films cannot give you exactly:

- font family names, from the site's CSS (`font-family` on headings and body; follow the page's
  stylesheet links). Name the font from here, not from a guess at the frames. Do not download font files.
- the logo: its file address, or, when it is an inline SVG in the header, that markup saved as `logo.svg`.
- colour variables in the CSS, as a check on the palette.

Label each "(site)". If the films use a different typeface from the site, say so.

## kit.md (1,500 to 4,000 words; section 9 may take a third of it)

Exactly these headings. The text after the colon says what goes in the section.

```
# @<handle> brand kit
One paragraph: the house style in three sentences, and the N films it is drawn from. Then one line starting "Feel:" with the 3 to 5 words and their causes.
## 1. Palette: the brand's colours as hexes with roles (background, text, accent, UI surfaces, gradients), how often each appears, light vs dark films.
## 2. Type: typefaces (the site's font family when known, else name it when you can recognise it, else describe: geometric sans, grotesk, mono), weights, case, tracking, cap heights in px at 1080p for headline / supporting / UI, how text enters and leaves, lines per card, words per card.
## 3. Logo and end card: how and when the logo appears, the end-card layout, hold length in s, the call to action, any sound sting.
## 4. Motion and easing: the brand's characteristic moves (camera push, UI zooms, masks, morphs, 3D turns), easing, typical durations in frames from the motion strips, overshoot or not, cadence, motion blur.
## 5. Pacing and cut rhythm: length by film type, shots per film, average shot length, first cut, cuts per minute, how the hook is built (first 3 s), where the reveal lands.
## 6. Camera: virtual or real camera language, framing, depth of field, product-UI framing (device frames, floating panels, crops).
## 7. Transitions: the types that recur and their lengths, which are signatures.
## 8. Sound and VO: music style, tempo, pulse or not, loudness target, sound design, voice-over or none (a transcript of only stock phrases such as "thanks for watching" on a film where nobody speaks means none), captions.
## 9. Signature elements: the 5 to 12 signatures, strongest first. For each: a name, its kind, what it is and how to rebuild it, what it is used for, where it was seen (film id and time), in how many films, and its still (and motion strip) in `signatures/`.
## 10. Recurring formats: the 2 to 5 formats the brand reuses, each with a beat sheet in times and the film ids that follow it.
## 11. Rules for a new film: 10 to 20 imperative rules ("Always...", "Never...") an agent must follow to stay on-brand, then the brand slots filled in (font, background, accents, logo treatment), then which 2 to 4 signatures from the current era a new film should carry, then a 120-200 word starter prompt.
## Films
A table: film id, title, posted, length, format (from section 10).
```

Use only the short heading before the colon as the heading text (`## 1. Palette`).

Section 11's starter prompt reads like: "Make a <length> s <aspect> film for <the new feature> in the
@<handle> house style. Load kit.md. Open the stills in `signatures/` and use <two to four named
signatures>. Pick the closest film in `films/` (the one whose format in section 10 matches), read its
`facts.md` and `data/analysis.json`, and follow its shot list and timing. Use the palette, type, logo
and sound rules from the kit..." and ends with what to hand back (script, shot list, frame-by-frame
beat sheet or the rendered film). Keep the slots in the prompt as `<...>` for the user.

## kit.json

The same content as structured fields, exactly this shape, no comments:

```json
{"handle": "@handle", "films": 0, "summary": "", "eras": [{"from": "YYYY-MM", "to": "YYYY-MM or now", "note": ""}],
 "feel": [{"word": "", "because": [""]}],
 "palette": [{"hex": "#RRGGBB", "role": "", "share": "n of N films"}],
 "type": {"family": "", "family_source": "site | seen | unknown", "fallback": "", "weights": [], "case": "", "tracking": "", "cap_px_1080": {"headline": 0, "supporting": 0, "ui": 0}},
 "logo": {"placement": "", "end_card_hold_s": 0, "cta": "", "file": ""},
 "motion": {"easing": [], "signature_moves": [], "enter_frames": [0, 0], "overshoot": "", "cadence": "", "motion_blur": ""},
 "pacing": {"length_s": [0, 0], "avg_shot_s": [0, 0], "cuts_per_min": [0, 0], "first_cut_s": [0, 0]},
 "camera": [], "transitions": [{"type": "", "frames": 0, "share": ""}],
 "sound": {"music": "", "bpm": null, "lufs": null, "vo": "", "captions": ""},
 "signatures": [{"name": "", "kind": "motif | character | graphic system | footage | type | motion | ui | layout | sound | copy",
                 "what": "", "rebuild": "", "use": "", "era": "", "films": "n of N films",
                 "seen": [{"film": "", "at_s": 0}], "still": "signatures/<slug>.jpg", "motion_strip": null, "measured": {}}],
 "formats": [{"name": "", "length_s": [0, 0], "beats": [""], "films": [""]}],
 "rules": [""]}
```

Use `null` for anything you could not measure (`bpm`, a missing cap height, a transition's `frames`).
Do not fill it with a guess. A signature's `rebuild` carries the full recipe from section 9, not a
shortened one: an agent may read only `kit.json`.
