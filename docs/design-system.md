# Design system — luccar.me

How the site decides what color, size and shape a thing gets. `PORTFOLIO.md` §5 says
why the site looks the way it does. This file says how to build with it, and every rule
in it is enforced by a test where a test can enforce it.

Source of truth for values: `src/lib/design/palettes.ts`. If a number here and the code
disagree, the code wins and this file is out of date (the tests below catch the palette
table).

---

## 1. Color is a role, never a hue

A component never says "blue". It says what the color is _for_ (`--c-ink`, `--c-line`,
`--c-redline`), and the palette decides the value. Clicking the page swaps the palette,
so every value changes and every role stays.

This is why the rules below are written in roles. "Red text on the page" is not a
rule this system can keep in five palettes. "Redline marks a measurement" is.

There are two families, and they never mix in one element:

| Family           | Variables | Changes with the palette | Used for                                             |
| ---------------- | --------- | ------------------------ | ---------------------------------------------------- |
| **Page** (slots) | `--c-*`   | yes                      | everything printed _on_ the page: text, lines, fills |
| **Objects**      | `--obj-*` | never                    | things lying _on top of_ the page (§6)               |

No raw hex in components. Tailwind's own palette is removed in `layout.css`
(`--color-*: initial`), so `bg-purple-500` does not exist.

---

## 2. The slots

| Slot                                    | Role                                                               | Never                                      | Enforced                    |
| --------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------ | --------------------------- |
| `bg`                                    | the page                                                           |                                            |                             |
| `surface`                               | the one raised or hovered ground (a row that is all link, a panel) | a second background for decoration         | ink and muted ≥ 4.5:1 on it |
| `ink`                                   | text, outlines, the shadow of anything you can press               |                                            | ≥ 4.5:1 on bg and surface   |
| `muted`                                 | secondary text: meta, captions, labels                             | anything that must be read to use the page | ≥ 4.5:1 on bg and surface   |
| `line`                                  | hairlines, the grid, dashed outlines                               | text                                       |                             |
| `red` `yellow` `blue`                   | the three primaries, as **fills**: covers, shapes, swatches        | body text, or a fill under body text       | visible on bg (≥ 1.3:1)     |
| `redline`                               | the signal: measurements, Clear mode, the focus ring (§5)          | decoration, headings                       | ≥ 4.5:1 on bg and surface   |
| `stone` `sea` `land` `visited` `picked` | the globe and the sculpture only                                   | anything outside the 3D scenes             | §7                          |

### The values

| Slot      | Blau      | Gelb      | Rot       | Paper     | Nacht     |
| --------- | --------- | --------- | --------- | --------- | --------- |
| `bg`      | `#1C3F8F` | `#F1B81C` | `#B92A1F` | `#F4F0E6` | `#131313` |
| `surface` | `#193880` | `#E5AC12` | `#A92418` | `#EAE5D8` | `#1C1C1B` |
| `ink`     | `#F4F0E6` | `#141414` | `#F4F0E6` | `#141414` | `#EFEAE0` |
| `muted`   | `#C9D3EA` | `#4A3B0E` | `#F4DCD5` | `#5C574D` | `#A29D92` |
| `line`    | `#4D69AA` | `#C99412` | `#D4685D` | `#CFC8B8` | `#3A3935` |
| `red`     | `#E0483A` | `#B92A1F` | `#F4F0E6` | `#D3382B` | `#E5493B` |
| `yellow`  | `#F1B81C` | `#141414` | `#F1B81C` | `#F1B81C` | `#F1BE2C` |
| `blue`    | `#F4F0E6` | `#1F4CA6` | `#16336F` | `#1F4CA6` | `#4F7FE3` |
| `redline` | `#F1B81C` | `#861A12` | `#FADF7A` | `#B82E22` | `#EE5546` |
| `stone`   | `#F4F0E6` | `#F4F0E6` | `#F4F0E6` | `#FBF8F1` | `#EFEAE0` |
| `sea`     | `#D3382B` | `#1F4CA6` | `#16336F` | `#1F4CA6` | `#1D3F8F` |
| `land`    | `#F4F0E6` | `#F4F0E6` | `#F4F0E6` | `#F4F0E6` | `#EFEAE0` |
| `visited` | `#F1B81C` | `#E0483A` | `#F1B81C` | `#D3382B` | `#E5493B` |
| `picked`  | `#141414` | `#141414` | `#141414` | `#141414` | `#141414` |

`palettes.spec.ts` checks this table against `palettes.ts`. Change a value, change the
row.

---

## 3. How a palette is built

Five palettes, in the shapes' order: **Blau** (the circle, the default), **Gelb** (the
triangle), **Rot** (the square), then the two neutrals, **Paper** and **Nacht**.

A sixth, **Negativ**, is secret. Its swatch sits in the nav from the start as an empty
dashed square, and fills only when a visitor finds all three easter eggs
(`state/eggs.svelte.ts`); the page turns negative right then, growing out of the eggs.
Reload and it is locked again.

It holds Blau's slots, and the page is shown through a negative: one layer over
everything inverts it (photos, 3D and printed objects too) and turns its hue a step a
second, one turn in 30, a slow acid. Reduced motion holds it still. Only its `redline`
differs from Blau's, picked so that, inverted, it still reads. The slots pass every rule
as they are, and `seen()` in `palettes.ts` gives what each one looks like at each step of
the drift: the tests check text at 4.5:1 and shapes at 1.3:1 on all thirty.

Each one follows the same four steps.

1. **The page is one color.** A primary for the first three, paper or near-black for the
   neutrals.
2. **Ink is whichever of paper or black reads on it.** Paper on blue and red, black on
   yellow and paper, paper on Nacht.
3. **The primary that _is_ the page gives its slot to ink.** A blue circle on a blue page
   disappears, so in Blau the `blue` slot holds paper. Gelb's `yellow` is black, Rot's
   `red` is paper. Paper and Nacht have no such primary and keep all three.
4. **Everything else is tuned, not picked.** `surface` is the page one step darker,
   `muted` is ink pulled toward the page and kept above 4.5:1, `line` sits between the
   page and muted, and `redline` is the strongest color left
   that reads as text on the page (yellow on blue, dark red on yellow, pale yellow on red,
   red on paper and on black).

That is the whole "when the page is blue, some colors change" logic. A primary
never changes its _role_, only its value, and in one palette per primary its value
becomes ink.

A palette is **dark** when its ink is lighter than its page (Blau, Rot, Nacht). Native
scrollbars and form controls follow it (`color-scheme`), and nothing else needs to know.

---

## 4. Text on a color

Body text only ever sits on `bg` or `surface`. Large type (24 px bold and up: a case
cover's title, the 911's axis letters) may sit on a primary.

Which color that text is never depends on contrast math or on the palette. **A hue
always carries the same text:**

| Fill                                  | Text on it        | Variable        |
| ------------------------------------- | ----------------- | --------------- |
| yellow                                | black (`#141414`) | `--c-on-yellow` |
| red                                   | paper (`#F4F0E6`) | `--c-on-red`    |
| blue                                  | paper (`#F4F0E6`) | `--c-on-blue`   |
| the slot that became ink (§3, step 3) | the page (`bg`)   | same variable   |

So a yellow cover reads black in Blau, Rot, Paper and Nacht, and in Gelb, where the
yellow slot _is_ black, the cover is black and its title is the yellow page punched
through. The rule lives in `onPrimary()` in `palettes.ts` and reaches components as
`--c-on-*`. `cover(n)` in `src/lib/design/cover.ts` pairs the n-th primary, in the order
blue, yellow, red, with its `--c-on-*`.

What it measures (the lowest is 3.4:1, so every pair passes AA for large text):

| Cover  | Blau         | Gelb        | Rot          | Paper        | Nacht        |
| ------ | ------------ | ----------- | ------------ | ------------ | ------------ |
| blue   | page 8.6:1   | paper 7.0:1 | paper 10.6:1 | paper 7.0:1  | paper 3.4:1  |
| yellow | black 10.2:1 | page 10.2:1 | black 10.2:1 | black 10.2:1 | black 10.7:1 |
| red    | paper 3.6:1  | paper 5.4:1 | page 5.4:1   | paper 4.2:1  | paper 3.5:1  |

Enforced: every pair ≥ 3:1, and every hue carries the same text in every palette.

---

## 5. Redline, the one signal

`redline` is what the page _says about itself_. It marks three things and only these.

1. **Measurements.** Every spec, redline and ruler in Clear mode, the "edited" date
   under a section title, the readouts on the 911 canvas. All measured from the DOM or
   the build, never typed.
2. **Focus.** The `:focus-visible` ring, everywhere.
3. **The shadow of a control already filled with ink.** Pressable things cast an ink
   shadow (§8). A button that is _itself_ ink (the first hero button, the chosen Now/Then
   card) cannot, because the shadow would merge with it. It casts redline, the one
   color guaranteed to stand off both ink and the page.

Never as decoration, never for a heading, never at reduced opacity as text.

Enforced: redline ≥ 4.5:1 on bg and on surface; redline is a different color from ink
in every palette.

---

## 6. Objects: things on the page, not of it

Stamps, the volunteering patches, the post-its, the sticker, the hobby icons, the
pencil and the eraser are **printed objects**. A sticker does not change color when you
repaint the wall behind it, so they use `--obj-*` and never `--c-*`.

| Object                  | Stock                                                      | Printed in                                                                                                       |
| ----------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Post-it, patch          | `--obj-yellow` `--obj-cream` `--obj-blue` `--obj-red`      | `printedOn[stock]`                                                                                               |
| Passport stamp          | `--obj-cream` / `gold` / `silver` / `bronze`, `-dark` edge | `--obj-ink`                                                                                                      |
| Hobby icons             | the `printed` map in `sprites.ts`                          | `--obj-ink` outlines                                                                                             |
| Sticker, pencil, eraser | fixed drawings                                             | `--obj-ink` outlines                                                                                             |
| Kai, the companion      | a stock per form (`companion/forms.ts`)                    | `--obj-ink` outlines, `--obj-paper` on the night form; the chat it lives on and its bubble are page UI (`--c-*`) |

The rule that keeps them legible: **text on an object is printed in `--obj-ink` or
`--obj-paper`, never in a slot.** A slot is tuned for the page, and the page is not under
the object. Which of the two goes on which stock is one map, `printedOn` in
`palettes.ts`: ink on yellow and cream, paper on blue and red.

Enforced: every `printedOn` pairing ≥ 4.5:1, ink ≥ 7:1 on every stamp stock.

---

## 7. The globe and the sculpture

The 3D scenes read their colors from the same palette, through their own slots.

- **Page, sea and visited countries are always three different primaries.** A blue
  page gets a red sea and yellow countries; a neutral page keeps the default, blue sea
  and red countries.
- `picked` (the selected country, the pin's head) is black in every palette: one
  selection, one color. The pin's stem is an object, steel (`--obj-silver-dark`).
- `stone` is the sculpture's raw block, `land` the unvisited countries.

Enforced in `palettes.spec.ts`.

---

## 8. Shape and depth

- **Hard offset shadows, no blur.** They mean _you can press or pick this up_: buttons,
  cards, post-its, the favorites machine and the cassette beside it. Nothing else gets one.
- Sizes: 2 px on utility buttons (`.pxbtn`), 4 px on cards and calls to action, 6 to
  8 px while lifted on hover. Lifting moves the thing up-left by the difference, so the
  shadow's corner stays put.
- Pressing (`:active`, `aria-pressed`) drops the shadow to 0 and moves the thing into
  its place.
- Shadow color is ink. On an ink-filled control it is redline (§5). On an object it is
  `--obj-ink`, at 35 % for paper things that lie flat and 85 % for the sticker.
- Corners on the page are square. Objects keep the shape of the real thing: a patch
  is a pill, the lever's knob is round.
- Every `:hover` sits in `@media (hover: hover)`: a finger leaves the hover behind on
  what it tapped. On touch the same look comes from `:active`, only while the finger is
  down (what lifts under a mouse sinks into its shadow instead), then back to rest.
- Motion is stepped (`steps(n)`), never eased, and goes away under
  `prefers-reduced-motion`. One exception: the chat behind the ruler glides open and
  shut, eased, since the page itself moves aside and a stepped page reads as a stutter.
  Its curve and length live once in `layout.css` (`--side-ms`, `--side-ease`).

---

## 9. Hover, pressed, chosen

| State            | Outlined control (`.pxbtn`, `.cta.alt`) | Ink-filled control (`.cta`) | Row or card                         |
| ---------------- | --------------------------------------- | --------------------------- | ----------------------------------- |
| rest             | bg fill, ink text, ink outline          | ink fill, bg text           | bg                                  |
| hover            | inverts: ink fill, bg text              | lifts                       | `surface`, or lifts if it is a card |
| pressed / chosen | shadow 0, moved into place              | shadow 0                    |                                     |
| focus            | redline ring, 2 px, 3 px off            | same                        | same                                |
| disabled         | 40 % opacity, not clickable             |                             |                                     |

Hover on something that already sits on `surface` (the agent block's tabs) is ink at
8 % over the surface, the one place a tint is used.

A mark alone (his links in Talk, the chat's cross) has no ground on hover: the mark
itself lifts 2 px, stepped, as a file tile lifts; a finger presses it 1 px in. Only
what can be clicked answers the pointer, and the pointer turns to the pixel hand over it.

---

## 10. Type, space, the cursor

- **Type:** two voices. Sans (Helvetica Neue, then Schibsted Grotesk) is what Carlos
  says; Departure Mono is what the machine says. The table of which is which, and the
  size scale, are in `PORTFOLIO.md` §5.2. Pixel labels are 11 px or a whole multiple; a
  sentence in the pixel face (the prompt, the chat's answers, the small print) is
  13 px, the size a line reads at.
- **Space:** `1u = 8 px`. Tailwind's `p-1` is 8 px. Page margin 3u / 5u / 8u, grid 4 /
  8 / 12 columns, gutter 3u, 10u above and below each section. On a wide screen the whole
  page zooms in to 115 %, as one step of Safari's zoom (`PORTFOLIO.md` §5.3).
- **One left edge:** every section starts on the first column at every width, the
  number over the title. The opening line goes under the title; on a desktop beside it
  from the first column clear of the title, capitals level (`text-box`), a hairline on
  its left. Only a table keeps columns of its own.
- **One size per role:** section titles; `--text-sub` for everything a step under them
  (group titles, folds' rows, Human's cards); the lead for every opening line and, bold,
  for the names in a list; the body for paragraphs. Objects keep their own type.
- **The card over the home page:** its own colors, `--card-*` in `palettes.ts`, the same
  in every palette (near black, paper white where the corner turns over, tested for
  contrast), Helvetica only and no pixel face, hard shadow or pixel cursor: it is a
  different room from the page under it.
- **Cursor:** an arrow in the first of red, blue or ink that reaches 3:1 on the page,
  outlined in whichever of white or black reads on it (`cursor.ts`, tested in
  `cursor.spec.ts`). The pencil's lead uses the same color.

---

## 11. Adding something new

1. Is it on the page or lying on it? Page → `--c-*`. Object → `--obj-*`.
2. Name the role, not the color. If no slot fits the role, the thing probably should
   not be colored.
3. Text on a primary? Only if it is large, and then in its `--c-on-*` (or through `cover`).
4. Can you press it? Ink shadow (redline if it is ink-filled). If not, no shadow.
5. Is it a number the page knows? Measure it and print it in redline. Never type it.
6. Look at it in all five palettes, not two. Gelb and Rot are where the slot swaps
   (§3) bite.

---

## 12. Where each rule is enforced

| Rule                                                | Test                                       |
| --------------------------------------------------- | ------------------------------------------ |
| ink and muted ≥ 4.5:1 on bg and surface             | `src/lib/design/palettes.spec.ts`          |
| primaries visible on bg, redline ≥ 4.5:1            | `src/lib/design/palettes.spec.ts`          |
| text on every primary ≥ 3:1, one text color per hue | `src/lib/design/palettes.spec.ts`          |
| redline stands apart from ink                       | `src/lib/design/palettes.spec.ts`          |
| globe primaries never repeat                        | `src/lib/design/palettes.spec.ts`          |
| printed text on every object stock                  | `src/lib/design/palettes.spec.ts`          |
| this file's palette table matches the code          | `src/lib/design/palettes.spec.ts`          |
| cursor colors                                       | `src/lib/design/cursor.spec.ts`            |
| stamp colors by kind                                | `src/lib/design/stamps.spec.ts`            |
| each companion form reads on its page (3:1)         | `src/lib/companion/forms.spec.ts`          |
| one left edge, the number over the title            | `e2e/site.e2e.ts`                          |
| first load under budget                             | `pnpm build` (`src/lib/content/budget.ts`) |
