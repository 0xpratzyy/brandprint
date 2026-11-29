# Kit format

Write both files in the output folder `./brandprint-<handle>/`. Read every film's `facts.md`,
`data/analysis.json`, `data/palette.json` and frame sheets before writing.

## Method

Work across films, not film by film. A rule belongs in the kit only when it recurs: say in how many
of the N films it holds ("3 of 5 films") and name example film ids. Separate the CONSTANTS (what every
film does) from the VARIABLES (what changes with the kind of film). Prefer measured numbers over
adjectives, and say where each came from:

| Number | Where it comes from |
|---|---|
| shot lengths, cuts per minute, first cut, picture changes, motion | `facts.md` / `analysis.json` (`pacing`, `shots`) |
| loudness (LUFS), music tempo (only when `confidence` is 0.5 or more), voice pace | `analysis.json` (`loudness`, `tempo`, `speech`) |
| dominant colours and brightness | `data/palette.json` (`scripts/palette.py`) |
| a brand colour you saw on a logo, button or card | `palette.py <video> --at S --box x,y,w,h` (median of that region) |
| cap height of a title | `textbox.py <video> --at S --box x,y,w,h`, scaled to 1080 px tall |
| typeface, easing, camera moves, transitions, layout | what you see on the sheets; label it "(seen)" and name a font only when you can recognise it |

Never invent a font name, hex or number you did not see or measure. If you are unsure, say so.
Palette from footage that shows people or rooms is skin, wood and lamps, not brand: take brand colours
only from graphics, UI, logos and title cards. Where films disagree, give the range and which kind of
film sits where. Note eras if the style changed (a rebrand), with dates; the newest era is the default.
Quotes from a film stay under 15 words.

## kit.md (1,200 to 2,500 words)

Exactly these headings. The text after the colon says what goes in the section.

```
# @<handle> brand kit
One paragraph: the house style in three sentences, and the N films it is drawn from.
## 1. Palette: the brand's colours as hexes with roles (background, text, accent, UI surfaces, gradients), how often each appears, light vs dark films.
## 2. Type: typefaces (name when you can recognise it, else describe: geometric sans, grotesk, mono), weights, case, tracking, cap heights in px at 1080p for headline / supporting / UI, how text enters and leaves, lines per card, words per card.
## 3. Logo and end card: how and when the logo appears, the end-card layout, hold length in s, the call to action, any sound sting.
## 4. Motion and easing: the brand's characteristic moves (camera push, UI zooms, masks, morphs, 3D turns), easing, typical durations, cadence, motion blur.
## 5. Pacing and cut rhythm: length by film type, shots per film, average shot length, first cut, cuts per minute, how the hook is built (first 3 s), where the reveal lands.
## 6. Camera: virtual or real camera language, framing, depth of field, product-UI framing (device frames, floating panels, crops).
## 7. Transitions: the types that recur and their lengths, which are signatures.
## 8. Sound and VO: music style, tempo, pulse or not, loudness target, sound design, voice-over or none, captions.
## 9. Recurring formats: the 2 to 5 formats the brand reuses, each with a beat sheet in times and the film ids that follow it.
## 10. Rules for a new film: 10 to 20 imperative rules ("Always...", "Never...") an agent must follow to stay on-brand, then the brand slots filled in (font, background, accents, logo treatment), then a 120-200 word starter prompt.
## Films
A table: film id, title, posted, length, format (from section 9).
```

Use only the short heading before the colon as the heading text (`## 1. Palette`).

Section 10's starter prompt reads like: "Make a <length> s <aspect> film for <the new feature> in the
@<handle> house style. Load kit.md. Pick the closest film in `films/` (the one whose format in section 9
matches), read its `facts.md` and `data/analysis.json`, and follow its shot list and timing. Use the
palette, type, logo and sound rules from the kit..." and ends with what to hand back (script, shot list,
frame-by-frame beat sheet or the rendered film). Keep the slots in the prompt as `<...>` for the user.

## kit.json

The same content as structured fields, exactly this shape, no comments:

```json
{"handle": "@handle", "films": 0, "summary": "", "eras": [{"from": "YYYY-MM", "to": "YYYY-MM or now", "note": ""}],
 "palette": [{"hex": "#RRGGBB", "role": "", "share": "n of N films"}],
 "type": {"family": "", "fallback": "", "weights": [], "case": "", "tracking": "", "cap_px_1080": {"headline": 0, "supporting": 0, "ui": 0}},
 "logo": {"placement": "", "end_card_hold_s": 0, "cta": ""},
 "motion": {"easing": [], "signature_moves": [], "cadence": "", "motion_blur": ""},
 "pacing": {"length_s": [0, 0], "avg_shot_s": [0, 0], "cuts_per_min": [0, 0], "first_cut_s": [0, 0]},
 "camera": [], "transitions": [{"type": "", "frames": 0, "share": ""}],
 "sound": {"music": "", "bpm": null, "lufs": null, "vo": "", "captions": ""},
 "formats": [{"name": "", "length_s": [0, 0], "beats": [""], "films": [""]}],
 "rules": [""]}
```

Use `null` for anything you could not measure (`bpm`, a missing cap height). Do not fill it with a guess.
