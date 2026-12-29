---
title: luccar.me — Vol. 02, Clear Edition
status: living document
owner: Carlos Lucero
last_updated: 2026-12-26
---

# luccar.me — Vol. 02, "Clear Edition"

This is the base brief for the portfolio. It says **what** the site is and
**why** it looks the way it does. `AGENTS.md` says **how** to work on it, and
`docs/stack/agent-first-development-stack-v1.3.md` is the engineering policy.

When something here changes, change it here first, then in the code.

---

## 1. The idea in one paragraph

A portfolio you can see through. Like the clear-shell Game Boy editions, the
site shows its own insides: the grid it sits on, the spacing between two
buttons, the font and line-height of a headline, the exact versions of the
frameworks it was built with. It is a finished site and a living draft at the
same time. Inside the shell lives a small pixel-art world (the "inside"), and
around it a calm, bold Swiss/Scandinavian layer (the "outside") that carries
the name and the navigation.

The message underneath: I use AI tools every day, and the value I bring is
human. **Taste, vision, agency, judgment.**

## 2. Audience and goals

| Who                                       | What they need in < 30 s                                  |
| ----------------------------------------- | --------------------------------------------------------- |
| Recruiters / hiring managers (Copenhagen) | Who I am, what I've done, how to reach me                 |
| Studio clients (Scandinavia Studio)       | Craft level, range, proof of shipping                     |
| Design engineers / peers                  | The craft itself: the inspector, the redlines, the source |
| Agents (Claude, Codex, any harness)       | A clean, machine-readable version of all of the above     |

Success = someone remembers the site a week later **and** can say what I do.

## 3. Principles

1. **Human first, tools second.** AI shows up as a method, never as the
   personality of the site.
2. **Transparent by design.** Every annotation shows a real, measured value
   read from the DOM or from the build, never a hard-coded label that could lie.
3. **Subtle until asked.** Redlines and specs are hairline and quiet by
   default; the full inspector ("Clear mode") is opt-in.
4. **One grid, one unit.** Everything snaps to an 8 px unit (`1u`). At that
   scale the whole page is pixel art.
5. **Color is an event.** The resting state is paper and ink. Bauhaus color
   arrives on interaction.
6. **Earn every dependency.** Follow the stack's minimality rule.
7. **Fast and accessible is part of the design.** Reduced motion, keyboard,
   contrast and no-WebGL fallbacks are acceptance criteria, not polish.
   Rules that came out of the audit (Dec 2026), true in every palette, with
   Clear mode on and off:
   - Redlines, specs and grid numbers are text: `--c-redline` reads at 4.5:1
     or more on `--c-bg` and `--c-surface` (a unit test enforces it). Quiet
     annotations get a quieter line, never a lower-contrast label.
   - No `opacity` on text to make it secondary; use `--c-muted`. Disabled
     controls are the one exception.
   - Every target is at least 24 × 24 px (a small chip gets an invisible hit
     area). Phones get one "next palette" swatch, since five do not fit at 320 px.
   - Copy follows the pointer: "Click" with a mouse, "Tap" on touch.

## 4. AI slop: the blacklist

Things that make a site read as generated. None of these ship.

**Visual**

- Purple/blue/pink gradients, gradient text, glowing orbs, blurred blobs.
- Glassmorphism, frosted cards, neon on near-black as the default theme.
- Everything in `rounded-2xl` cards with soft drop shadows; generic bento grids.
- Sparkle ✨ / magic-wand iconography for "AI".
- Stock 3D renders (floating spheres, chrome torus), random noise/grain on
  everything, particle fields with no meaning.
- Centered-everything hero with a pill badge on top.
- Infinite logo marquees and fake testimonial carousels.

**Typographic**

- Inter / default system UI as the only face; three weights of the same grey.
- Emoji as bullet points; Title Case On Every Heading.

**Copy**

- "Crafting delightful digital experiences", "pushing the boundaries",
  "passionate about", "let's build something amazing together".
- Triplets of adjectives, rhetorical questions as headings, em-dash chains.
- Claims without a number, a name or a link behind them.
- Any metric, book, country, rating or quote that is not real. Placeholder
  data never ships; empty states are designed instead.

**Behavioral**

- Scroll-jacking, mandatory intro animations, cursor followers with no job.
- Animations that hide content when disabled.

When in doubt: would a person with taste have chosen this on purpose?

## 5. Visual language

### 5.1 Sources and how they mix

| Source                      | What we take                                                                                           | Where it shows                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Swiss / International       | 12-column grid, flush-left ragged-right, huge bold grotesk, numbered sections, hairline rules, tables  | Name, nav, headings, work index                   |
| Scandinavian                | Warm paper, generous white space, restraint, calm rhythm                                               | Default palette, spacing, body copy               |
| Bauhaus                     | Primary triad (red, yellow, blue) + black; circle / square / triangle; Kandinsky's shape-color pairing | Palettes, the four skills, the Hartwig chess set  |
| Pixel art                   | 8 px unit, stepped edges, pixel mono font, sprites                                                     | The "inside": specs, game UI, stickers, chat, Kai |
| Isometric voxels (Fez-like) | Orthographic camera, flat three-tone faces, no realistic lighting                                      | The sculpture, the globe                          |

The two layers:

- **Outside**: the shell. Grotesk type, Swiss layout. Name, nav, headlines.
- **Inside**: the circuitry. Pixel mono, redlines, voxels, sprites, code.

### 5.2 Type

| Role                     | Face                                                                                                        | Notes                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Display + text (outside) | Helvetica Now (if installed or licensed) → **Helvetica Neue** (system, Apple) → Schibsted Grotesk (shipped) | See `src/lib/design/fonts.css`                 |
| Pixel + mono (inside)    | Departure Mono                                                                                              | Designed on an 11 px grid; use 11 / 22 / 33 px |

**About Helvetica Now:** it is a commercial Monotype typeface. It can only be
served on the web with a web license, so the repo does not include it. Once
licensed, drop the `.woff2` files in `static/fonts/helvetica-now/` and
uncomment the `@font-face` rules in `fonts.css`. Until then (decided Dec 2026)
the outside is Helvetica Neue where the system has it (every Mac and iPhone)
and Schibsted Grotesk, a free (OFL) grotesk, everywhere else. Specs and the
the stack layers name the face that actually renders on the visitor's device. Helvetica
Neue has no 800 weight: headlines render in its Bold.

Scale (px, line-height snapped to the 8 px grid):

| Token     | Size / line                 | Use                     |
| --------- | --------------------------- | ----------------------- |
| `pixel`   | 11 / 16                     | Redlines, labels, specs |
| `small`   | 14 / 24                     | Meta, table cells       |
| `body`    | 17 / 28                     | Paragraphs              |
| `lead`    | 22 / 32                     | Intros                  |
| `h3`      | 28 / 32                     | Item titles             |
| `h2`      | 48 / 48                     | Section titles          |
| `display` | clamp(64, 13vw, 200) / 0.88 | Name                    |

Tracking: display −0.045em, h2 −0.03em, body 0, pixel +0.02em.

**Two voices: when a thing is pixel (audited Dec 2026).** Sans is what Carlos
says. Pixel is what the machine says: what the page measures, numbers, labels
and operates. Decide by the role, never by the look you want:

| Pixel (Departure Mono)                                                     | Sans (outside)                                                      |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Numbers that index or measure: §, steps, years, counts, versions, readouts | Headings, group titles (`.subhead`), item names, body, descriptions |
| Labels: eyebrows, field names, table heads, counts                         | Big values and the marks printed on objects (stamp, case code)      |
| How to use the page: hints, loading and empty states                       | Choices a person makes: CTAs, mode cards, view toggles, palettes    |
| Utility controls (`.pxbtn`): play, rotate, copy, send, Clear, sound        | Links inside prose and the big email                                |
| Kai's replies in the chat, the prompt, code, URLs, file names              | What the visitor says: chat messages, the name on the cursor        |
| Everything in Clear mode: redlines, rulers, inspector, section labels      |                                                                     |

Case inside pixel: a label or an interaction hint (a few words, no period:
"Drag the globe", "Pull the lever") is UPPERCASE; a sentence (ends with a
period or an ellipsis: "Loading bricks…"), a value (12,345 voxels, v1.0, an
address) or a reply is as written.

Size inside pixel: 11 px, or a whole multiple (22, 33, 66, 110). Anything else
blurs the face. Inside an SVG that is scaled as a whole, the rule is the
drawing's, not the page's.

Hard offset shadows are not part of the pixel voice: they mark a thing you can
press or pick up (buttons, cards, post-its, the machine), in either face.

### 5.3 Space

- `1u = 8px`. Tailwind's spacing base is set to `0.5rem`, so `p-3` = 24 px = 3u.
- Page margin (`--margin`): 3u mobile, 5u tablet, 8u desktop. Max content width 90rem, 1440 px at the base size.
- The two belts (stamps, case files) ignore the margin: they run out to the screen's right edge, and on the left up to the ruler, or the screen's edge where there is none.
- A wide screen zooms in as Safari does one step in: from 1100 px the root size grows a px every 140 px of window, to 115 % from 1440 px. Type, space, margins and the page's width are in rem, so they grow together; the pixel layer stays on its 11 px grid. Clear mode reports the real px, and units of the size the unit is drawn at.
- Grid: 4 columns mobile, 8 tablet, 12 desktop; gutter 3u.
- One left edge (Dec 2026): every section starts on the page's first column, at every
  width. The section's number sits over its title, and the title, the subtitles, the
  lists and the objects all start on the same edge. The section's opening line (How I
  work, The part AI can't do, Anatomy) goes under the title; on a desktop beside it, from
  the first column of the grid clear of the title to the right margin, its capitals level
  with the title's and a hairline down its left side, so it reads as the title's and the
  width is used. Only a table keeps columns of its own (the years beside the companies);
  Where I've studied and Where I've volunteered stand side by side on a desktop, the four
  small patches in one column against the right margin and the schools spread across the
  rest.
- One size per role (Dec 2026): the section titles one size; everything a step under
  them (the group titles, the folds' rows, Human's four cards) one size, `--text-sub`;
  every section's opening line the lead; the name of a thing in a list (a company, a
  past role, a thesis) the lead in bold; paragraphs the body. Objects on the page
  (post-its, case files, stamps, the machine) keep their own type, as printed things do.
- Section rhythm: 10u of padding above and below each section (Dec 2026: tighter, a workspace, not a brochure), 6u on a phone (`--section-pad`). No divider lines between sections: the mat already draws the lines.

### 5.4 Color and palettes

Clicking any empty surface switches the whole site to the next palette, at once,
in a single frame (decided Dec 2026). The site opens in **Blau**
(decided Dec 2026). The order is the shapes' order, which is Kandinsky's 1923
questionnaire and the order of the four skills: blue circle (Taste), yellow
triangle (Vision), red square (Agency). Then the two neutrals: paper, and ink
(Judgment). Every place that repeats the three primaries (swatches, chips,
covers, markers) uses the same order: blue, yellow, red.

| Palette        | Background     | Ink        | Note                           |
| -------------- | -------------- | ---------- | ------------------------------ |
| Blau (default) | Bauhaus blue   | paper      | Taste, the circle              |
| Gelb           | Bauhaus yellow | ink        | Vision, the triangle           |
| Rot            | Bauhaus red    | paper      | Agency, the square             |
| Paper          | warm off-white | near-black | Blue / yellow / red as accents |
| Nacht          | ink            | paper      | Judgment; the only near-black  |

Every palette must pass WCAG AA for ink/bg and muted/bg. This is enforced by a
unit test (`src/lib/design/palettes.spec.ts`). How each slot behaves when the
palette changes, and every color rule with its test, is in `docs/design-system.md`.

### 5.5 Motion

- Default: CSS + Svelte transitions. GSAP is not added until a timeline needs it.
- Motion explains something (carving, a stamp landing). It is never decoration.
  A palette change has none: it is instant for everyone.
- `prefers-reduced-motion`: no autoplay; every 3D scene still has its final state
  and manual controls.
- The one thing that moves on its own is the stamp belt (Carlos's call, not a
  logo marquee): a slow drift, about one stamp every five seconds, that eases
  to a stop under the pointer, on focus or on a selected stamp, with a Pause
  button. Reduced motion starts it paused.
- Kai, the companion (§7.5), moves when the reader scrolls, and breathes and blinks
  while it stands. Reduced motion holds it still.
- A reload starts at the top of the page, on every screen (`src/app.html`). Going back
  to a page returns to where it was.

### 5.6 Sound

- A chip synth on Web Audio: square and triangle waves, no audio files. Every
  control clicks; palette changes play a note each (C E G A C), stamps thud,
  the album arpeggiates open and shut, the sticker lands with a "pa!".
- With a mouse: quiet, on by default, never before the first gesture. On touch: off by
  default, because an iPhone on silent mutes a page and no page can tell, so a button
  that began on could be lying. Toggle in the nav or M; the choice is remembered.
- On touch, one tap on the speaker turns it on, silent phone or not. It opens inside
  that tap and plays three times louder than on a desktop, for a phone's small speaker.
- The audio is let go when the page is hidden or a phone interrupts it, and the next
  tap opens it again.

### 5.7 Phones: the short version

Under 704 px (decided 26 Dec 2026 at 768, moved 27 Dec 2026) the page keeps only what a
phone needs. Tablet and desktop do not change. The lines sit where the layouts really
break, not at device sizes: the 8-column tablet page holds down to about 700 px and the
12-column desktop page down to about 944 px, so tablet starts at 704 and desktop at 960.

- Lists that would stack into long columns run sideways as rails (`.rail` in
  `layout.css`), edge to edge, the next item peeking in: the four skills, the
  manifesto's twelve, the schools, the patches and the capabilities.
- No Clear mode, in the nav or by key, and none of the specs and redlines (Carlos,
  29 Dec 2026). They start at 704 px.
- Left for a wider screen: the job descriptions in the index (names, roles and
  years stay), the schools' caption lines, the sentence under the Method steps, the
  travel intro and the tally's notes, the Anatomy specimen, and the projects belt with its buttons.
- The hobbies are three small post-its a row (six in one row from a tablet up, so none grows giant). The travel tally is six figures in
  two rows, with the flags of Denmark, Chile and Spain in place of their letters.
- The Stalker field hides on touch screens, where there is no cursor to label.
- Made for the phone, not only fitted to it (26 Dec 2026, from about ten screens of
  scrolling to seven). Work shows one part at a time under four tabs (Worked,
  Studied, Made, Can do), four words on a line, each job's role on its own line under
  the company, and nothing inside a part is swiped:
  the schools two by two, the projects a short list of small cards, what I can do one
  under another. The four skills are only their names, two by two, and the twelve
  theses are cards with the next one's edge showing, a count, a bar and arrows under
  them, and the row slides a little way and back the first time it opens. Method's two cards
  are one small switch, with no timeline and no turn buttons, and a tap on the car
  plays it again. Anatomy waits behind one row that opens it, like the manifesto.
  The agent block is one Copy the prompt button, outlined like My BCI project so only
  Visit my studio is filled, the hero's paragraph is its first sentence, it and the buttons run
  margin to margin and the buttons are lower, side by side, without their arrows where
  those do not fit, the opening statement of Human is a step
  lighter, the footer's eggs sit apart and centred, the
  stamps are smaller so a screen holds more and have no album, and Talk opens
  with the address, without "Or ask the human" since Kai stays on a desktop, and the
  favorites machine closes it, as long as the three files. The visitor's name field
  goes, since it labels a mouse cursor and a phone has none, and all six colors take
  its place on the left of the top bar. There is no bar at the bottom and no section
  menu: the page is read by scrolling. The easter eggs
  are off, and the footer keeps the three and says to look for them on a desktop.
  Swiping is left for the twelve theses. The stamps drift by themselves, on tablets
  too, and a finger only taps one, which holds the row: it cannot be dragged. A swipe
  hurries it that way for a moment, and it slows down by itself. The
  arrows and Pause stay with them, to get to a stamp without waiting for it.
  A finger on a post-it moves the note and never the page.

## 6. The transparency system ("Clear Edition")

Three levels:

1. **Always on, quiet.** Hairline redlines in Bauhaus red at low opacity: a
   pixel ruler on the page edges (on a desktop also the handle of the chat
   behind it, §7.5), section specs (`§02 · padding-block 128 ·
12 col`), a measured gap between key elements, the headline's font spec.
   Values are measured live. Under the page, a cutting mat: hairlines on the
   real column edges and every 8u down the page, in step with the ruler,
   almost invisible (14% / 24% of the line color). 3D viewports with their own
   floor grid cover it.
2. **Clear mode** (`X` key or the toggle in the nav). Shows the 12-column grid
   and turns the cursor into an inspector: margin, padding and content boxes,
   size, font, line-height, color token and the Svelte component name
   (`data-x`). On touch: tap to inspect. Not on a phone (§5.7).
3. **Anatomy section.** The open book: installed framework versions read at
   build time, the type scale, the spacing scale, the palettes, the build date
   and the page weight measured in the browser.

Rule: if an annotation can't be measured, it doesn't ship.

## 7. Site map (v1)

Single page, numbered like a Swiss document.

**The card (Dec 2026).** Every visit to the home page opens on a business card over the
whole screen, nothing to scroll at any size, and nothing like the page under it: near black
in every palette, Helvetica only, hairlines, no pixels, so peeling it off is a change of
room. His name and title as big as the grid is wide, to the right margin, set tight but
never touching (-0.035em), at the bottom; over them the facts in the order a stranger asks:
where he is (with the time there), what he does now, his own studio first and its name a
link to its site, his address at each of those jobs level with it (the studio's alone where
a short screen has no room for the jobs), and where else to find him, which a phone sets
beside where he is to save a line. Nothing else: no sentence about him (Carlos, 29 Dec 2026). All
read from the content files. Its top right corner is folded down: the pointer near it lifts the fold,
held it follows the pointer like paper, and let go far enough the card peels off to the
real site under it, its back paper white. A click, Enter on the corner or Escape peel it too. Every load of
the home page opens on it, a reload too; an address with a #section skips it, and
without scripts there is none. Not an intro: nothing moves on its own and nothing waits.
Kai comes once it is off. The tab's icon and the link's picture are the card too (Carlos, 29 Dec 2026): a
white circle on its black, no pixels, and the card itself with the site's blue in the
folded corner (`pnpm gen:favicon`, `pnpm gen:og`). A phone's bar is the card's black while
it is up. The page under it is the secret, found once in.

| §   | Section       | Content                                                                                                                                                                                                                                                                                             |
| --- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00  | Nav (outside) | "Stalker:" name field, fixed (labels the visitor's cursor), links, swatches, Clear, time                                                                                                                                                                                                            |
| 01  | Hero          | Name, role and two CTAs (studio, Silvia) on the left; **agent block** and shapes right                                                                                                                                                                                                              |
| 02  | Method        | "How I work": AI in the loop. Now (sculpting, by the Pareto rule: the block is 80% of the result in 20% of the time, carving the rest) first, then (brick by brick); a 911                                                                                                                          |
| —   | Motto         | One quiet line that opens, no box, not numbered and not in the nav. Festina lente with its meaning and story beside the Aldine mark (a dolphin round an anchor, in pixels)                                                                                                                          |
| 03  | Human         | Taste, Vision, Agency, Judgment. Statement on AI vs human value                                                                                                                                                                                                                                     |
| 04  | Work          | Index; schools by their classic emblem in ink, short name and flag (a foil square ranks the level) and patches; an endless belt of case files; big type                                                                                                                                             |
| 05  | Off-screen    | Hobbies as post-its you can move around; Travel (voxel globe + stamps)                                                                                                                                                                                                                              |
| 06  | Anatomy       | Stack, tokens, palettes, build info                                                                                                                                                                                                                                                                 |
| 07  | Talk          | Two sides from a tablet up: the human ("Or ask the human", where Kai is; the address, the three files, his links a size up, a flag and a level per language) and the extras (the favorites machine shuffled on every visit, his playlist as a cassette). No chat box: Kai answers, behind the ruler |
| —   | Colophon      | One line: ©, where it was built, and the easter eggs found so far                                                                                                                                                                                                                                   |

### 7.1 Agent block

At the top, like the "copy this into your agent" pattern: tabs for
**Prompt** (paste into any agent), **Claude Code skill** (one `curl` to install
the skill) and **JSON**. Backed by real, prerendered files generated from the
same content as the page:

- `/llms.txt`: plain-text profile for agents.
- `/skill/SKILL.md`: an Agent Skill (`name`, `description` frontmatter).
- `/portfolio.json`: structured content.

### 7.2 Method: the sculpture

Titled "How I work". The analogy: before, software was built brick by brick.
Now I give AI a lot of context (brief, references, constraints), get a rough
block in minutes, and the craft is in refining it. "Now" comes first, is the
default and is the bigger card; "then" is there for contrast.

- **The model**: a white rear-engined coupé in studded bricks, after the white
  911 brick kit (fastback, whale tail, round lamps, full-width tail light). No
  maker's badges or logos. The car keeps its printed colors in every palette;
  only the carved block takes the palette.
- **Then**: bricks placed one by one, layer by layer, with a brick counter (12 s).
- **Now**: the full block appears at once ("v0, from a prompt"), then
  iterations remove material outside-in until the car remains (4.5 s).
  Material layers are tinted red → yellow → blue so each pass is visible.
- **Viewport, as in a modelling tool**: a 3D floor grid that fades out, the X
  and Z axes on the floor and an axis gizmo (X red, Y yellow, Z blue: the
  Bauhaus primaries stand in for RGB, and follow the palette's slots). Drag to
  orbit (touch: sideways only, so the page still scrolls); ⟲ ⟳ turn it a
  quarter for keyboard users. The readout shows the camera's real angles and
  the renderer's draw calls.
- Scrubber + play/pause. Autoplay only when visible and motion is allowed.

### 7.2½ Motto

Festina lente, make haste slowly, is how I work in two words. Between How I work and
the part AI can't do it is a detail, one quiet line (Carlos, 26 Dec 2026). The Aldine
mark (a dolphin wrapped round an anchor, in pixels, one ink, a pixel a pixel), "My
motto", the Latin and a plus. It opens to the English and three short paragraphs that
run to the right margin. One name only, Augustus, the one the saying is known by;
the dolphin and anchor stay unnamed. What it means for the work, fast where speed is
cheap and slow where it counts. No box, no rules, no number, not in the nav.
llms.txt says all of it, the chat the short form. The footer still signs with it.

### 7.3 Off-screen (the human part)

- **Hobbies, as post-its**: Chess (a pixel Hartwig Bauhaus set, 1924), Shelf
  (books read; empty state until the list exists), Sailing (DTU Sailing),
  Cooking, Writing, Outdoors. Small printed notes in the object colors, a little
  crooked. Grab one and put it anywhere on the page (mouse, touch or pen; the
  arrow keys when focused); the one in hand comes to the front. Moving one is
  never a palette click or the pencil. They reset on reload.
- **Travel**: voxel globe, visited countries lit, one postage stamp per country.
  - Globe: all land at one height, places told apart by color only. One pin,
    where Carlos is based. Per palette, page, sea and visited countries are
    always three different Bauhaus primaries (a neutral page keeps blue sea and
    red countries); a unit test enforces it. England is cut out of the UK at
    build time so only England lights up.
  - Stamps: a Bauhaus composition built from each flag, never the flag itself.
    The shape is how the flag is built (stripes across, stripes down, cross,
    corner field, triangle, emblem); the colors are the flag's own; a circle is
    its emblem, sun or stars. Two stamps share a shape only when their flags
    share a construction. Rules in `src/lib/design/stamps.ts`, explained on the
    page under "How a stamp is made".
  - Stock: gold = citizen (Chile, Spain), silver = resident (Denmark),
    bronze = lived there (Australia, Canada, Italy), paper = visited.

### 7.4 Easter eggs

Three, and the colophon counts them: "Easter eggs found" and three pixel eggs,
faint until found, then blue, yellow and red in the order below (the shapes'
order). Found eggs are kept for the visit only: reload and they hide again.
They are for a desktop (Carlos, 27 Dec 2026): on a touch screen or the phone layout
all three are off, and the line over the pixel eggs reads "Open this on a desktop to
find the easter eggs."

All three unlock **Negativ**, a secret sixth palette. Its swatch waits in the nav
from the start as an empty dashed square. When the set is complete the page turns
into a photographic negative, growing out of the footer's eggs, with its hue
drifting a step a second like a slow acid. From then until a reload it is a sixth
swatch and part of the click cycle. See `docs/design-system.md` §3.

1. The pencil (below).
2. The eraser: shake the mouse, short and fast, and the cursor becomes an
   eraser that rubs the page back to its blank grid. It stays where it rubbed
   when the page scrolls, then fades in steps.
3. Acid mode, with the sticker: a pixel-art middle-finger sticker gets slapped
   on the page when acid mode trips. Click a sticker to peel it off.

- Acid mode: clicking the page fast (five palette changes inside two seconds)
  turns every hue through the rainbow for four seconds and the sticker lands;
  more clicks slap more stickers. Fast double and triple clicks on the page
  count as palette clicks and select no text; a drag (selecting text, turning
  the globe and letting go off it) and a press that started on a control do
  not change the palette. The sweep is slow (one turn per 1.6 s, well
  under three flashes a second). Reduced motion: sticker only.
- The pencil: hold the click down on the page (mouse or pen, about a third of
  a second without moving) and the cursor becomes a pencil that draws pixels in
  the cursor's color. Letting go keeps the drawing a moment, then it fades in
  hard steps. The drawing is on the page, not the window: a scroll carries it away
  with what it was drawn on. A quick click still changes the palette.
- On a phone every quick tap is a palette change: the page turns off double-tap
  zoom (touch-action: manipulation) so no tap is taken for a zoom.
- A message for whoever opens DevTools.

### 7.5 Kai, the companion

Kai, a small pixel creature that comes down the page with the reader (Carlos, Dec 2026).
It always stands on something: a line of text, a button, the edge of a card. When the
page scrolls its floor away it jumps to another one ahead, lower going down, higher
going up, faster the faster the page moves. On text it lands on the letters, never on
the empty end of a line.

One creature, a form for each palette, drawn by hand in `src/lib/companion/forms.ts`:

| Palette | Form  | What makes it                                                    |
| ------- | ----- | ---------------------------------------------------------------- |
| Blau    | water | foam white, round ears, a drop of water on its head              |
| Gelb    | spark | electric blue, two feelers with a bulb each, a plug for a tail   |
| Rot     | ember | a little candle, a flame for a head                              |
| Paper   | fold  | folded from a sheet: ears cut straight, a crease, a pleated tail |
| Nacht   | moon  | black as the page, drawn by its own light, a crescent            |
| Negativ | ghost | floats instead of jumping, three sparks over it                  |

A change of palette is a change of form, with three flashes between the two. It is an
original character on purpose: no game's creatures, art or names.

- It sees the page by casting rays down the screen (`motion.ts`, tested without a
  browser; `world.ts` says what is solid). Text, pictures, controls and anything with a
  border or a fill are floors; a drawing only where it is drawn, so on the pile in
  Anatomy it stands on the slab itself, never on the air of the box around it. A logo cut
  out of a fill (the schools' round seals) is solid only where the logo shows, and a
  rounded or tilted thing (the patches) only inside its shape. The belts,
  the 3D scenes and the nav are walls it never stands on, and it is never its own floor.
  When its floor moves (the pile turns or slides a slab out, a card lifts, a post-it is
  carried off) it hops back onto it, or off to another floor when nothing is left under
  its feet or its body no longer fits: it never stands on air.
- Its colors are objects (`--obj-*`): it lies on the page, it is not printed on it.
- It is who you ask, behind the ruler (Dec 2026). A click on Kai opens a chat column on
  the left, under the nav, as an editor keeps one beside its canvas: the nav stays across
  the whole window, only the ruler moves right, and the page narrows beside it instead of
  going under it. Kai jumps over and lives on the question field while the column is
  open, its mouth moving and blipping in the palette's note while an answer is typed out.
  Under the pointer Kai shows the palette's pixel hand, as everything that can be clicked
  does (and nothing else): a click on it opens the chat, and with the chat open a second
  click shuts it.
- The column opens with Carlos introducing it in his own voice, in sans ("This is Kai, my
  agent. He can answer questions about me."), then Kai saying in pixel what it knows.
  Under that, the conversation and the field, Kai standing on it, with no suggested
  questions. Beside Send, dictation and voice, there and switched off until a model
  does them well. Its cross, Escape or Kai shuts it: Kai rides the closing edge and
  lands on the page once it is still.
- It opens and shuts in one glide, 440 ms on the curve a drawer has, the same both ways,
  and the only eased motion on the page (§8 of the design system). The page is
  laid out once, at the start, and every piece in sight slides from where it was to its
  new place with the ruler and the column, on the same frames (`state/glide.ts`); what the
  reader has at the top of the window stays there. The globe is held at its size and
  resized once at the end. A sound waits for the glide to finish, so nothing drops a
  frame.
- The ruler is the column's edge and its handle. Dragged right it opens the chat or
  makes it wider, dragged back near the window's edge it shuts it. A keyboard has it too,
  as a window splitter: Enter opens and shuts, the arrows move it a unit, Home and End.
  It snaps to the 8 px unit, and the page keeps a desktop's 960 px at the size it is
  zoomed to (1104 px at 115 %) where the window has them. A window with no room for both
  (under about 1240 px) gets the chat over the page instead: the page stays as it is.
- It is the page's only chat: Talk has had no chat box since 29 Dec 2026, and keeps the
  human (the address, the files, the links). The answers come from the chat transport
  (offline from the content files now, the v2 service when it is plugged in).
- Talk reads the human the same way at every width (Carlos, 29 Dec 2026): the address,
  the three files under it, and his four links under them, spread across the first two
  files, CV and Portfolio, then what he speaks. From a tablet up Talk has two sides,
  both from the same line: the human on the left, and the extras beside it. On a desktop
  with room the human is one block as wide as the address (five columns), the files
  sharing its width, the links a size up and the languages on one line across it, and
  the machine stands beside the cassette. A narrower page (a tablet, half the grid each;
  a desktop with the chat open, or about 1100 px and under) keeps the two sides, a little
  tighter, with the machine over the cassette. The address is always one line,
  sized by the page's own width, so it still fits with the chat open, and every file's
  name is one line too.
- What he speaks: a flag and a level for each (Spain, the United Kingdom, Denmark,
  France, all one size at 3:2, each drawn for it rather than stretched); the name stays
  for screen readers. The extras are two retro objects with the same hard shadow and
  height. The favorites machine:
  a cream case, an amber screen that says what and which ("Coffee", "Flat White"), its
  grill and count, the lever on its side. His playlist on Tidal: the whole box is a
  cassette, its shell, screws and foot, the window with its two reels, and a label
  printed with the album of a song on it, the song and who plays it written across the
  top. Until the playlist is in (`content/music.ts`) the label says Soon over a blank
  tape's stripes, nothing to press. The machine and the cassette are always one size,
  as wide and as tall as each other, side by side or one over the other. A phone has no
  cassette: the human's order, then the machine, as long as the files.
- Now and then, standing in sight on the page, Kai says so in a small bubble over its
  head ("Ask me something"), for three seconds: soon after it first lands, then at most
  twice more, 45 s apart, and never once the chat has been opened. Page UI colors, the
  pixel face, hidden from screen readers since the button's name already says it.
- With the chat open, everything that follows the pointer still lands under it: the
  pencil, the eraser, the post-its (which also keep off the chat), the ruler's readout
  (x counted on the page).
- With the column open the page keeps its zoom, and the size of its type with it; what
  grows with the window (the name, the big email, the belts) grows with the page's own
  width instead.
- A desktop only, from 960 px: a phone and a tablet keep the page as it was, without Kai
  and without the column. One button with a name (Ask Kai), so a keyboard and a screen
  reader reach it; only the creature takes a click, never the space around it. Not
  printed. It loads after the page, in its own chunk, outside the first-load budget.
- Reduced motion: it appears where it would have landed and stands still, the column
  opens at once, and so do the answers.

## 8. Content rules

- English on the site; tone is direct, short, first person, no hype.
- Content lives in `src/lib/content/`. The page, `/llms.txt`, the skill, the
  JSON and the chat all read from there. Never duplicate copy in components.
- No fabricated data. Unknown → empty state + TODO in the data file.

## 9. Architecture (summary)

- SvelteKit 3 + Svelte 5 (runes) + TypeScript, `adapter-static`, everything
  prerendered. Hosting stays on Vercel as a static output; no Vercel SDK.
- Tailwind CSS 4 with tokens bridged to CSS variables so palettes are runtime.
- Three.js + Threlte for the two 3D scenes, lazy-loaded when near the viewport.
- Globe land data is precomputed at build time from Natural Earth (via
  `world-atlas`) by `scripts/build-globe.ts`; the client only gets points.
- Chat: `ChatTransport` interface. v1 uses an offline transport that answers
  from the content files. v2 adds an HTTP transport pointed at a Rust (Axum)
  service, per the stack policy. No model keys ever touch the browser.

## 10. Roadmap

| Version       | Scope                                                                                   |
| ------------- | --------------------------------------------------------------------------------------- |
| **v1 (this)** | Everything in §7, static, offline chat, real content from Vol. 01                       |
| v1.1          | Real lists: countries + years, books, chess profile. Licensed Helvetica Now. OG images. |
| v1.2          | Project case-study pages (`/work/[slug]`), redlines inside case studies                 |
| v2            | Rust (Axum) chat service + model provider, streaming, rate limits; OpenAPI contract     |
| v2.1          | Book reviews (Markdown), RSS                                                            |
| v3            | Playable bits: a small pixel game layer, achievements for finding easter eggs           |

## 11. Open questions (for Carlos)

- [ ] Countries visited (and year, and whether "lived" or "visited").
- [ ] Books read, plus which ones get reviews first.
- [ ] Chess profile (Lichess / Chess.com) and whether to show a rating.
- [ ] Helvetica Now web license: yes / no.
- [ ] Which projects get full case-study pages first.
- [ ] Model/provider for the chat in v2.
