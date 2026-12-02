# The split Cantina opens two servings

- **Status:** accepted
- **Date:** 2026-12-02
- **Amends:** ADR-0027 (the shared provider paragraph and its "the Comitato has
  not assigned them" sentence: the 26 November 2026 list assigns the two
  providers to their food, and the Cantina splits into two servings);
  ADR-0022 (a dot keeps its role, its target, its leader and its panel, but the
  plan now carries two dots that start from the same true point); ADR-0032
  (the plan gains a second 22 px disc, with a beer glass, in its own class; the
  four wine seals and their rule stand)
- **Related:** ADR-0026, ADR-0030, `GLOSSARY.md` (*Cantina*, *Provider*,
  *Mappa del Borgo*), README (*Composition*, *Editorial workflow*, *Content
  policy*, *Tests*, *The Material pictograms*), `index.html`,
  `assets/css/style.css`, `tests/site.test.mjs`

## Context

The Mappa's model was one dot per Cantina. `Quissi de Callaru` was one of the
eleven entries, and its panel put its two confirmed providers, `La Forcella -
7 Capocce` and `Palaterra`, on two equal lines in one paragraph. ADR-0027
justified that arrangement because the Comitato had not said which provider
served which food: the panel could name both without choosing.

The Comitato's 26 November 2026 list removes that reason. It assigns
`7 Capocce` the ravioli al tartufo and `Palaterra` the birra artigianale. The
WhatsApp request behind this record is direct: split the two, and give
Palaterra its own dot with a beer glass. One panel that names two providers
now hides the very fact the Comitato has just fixed — who serves what.

The glossary already carries the serving model: a serving is one confirmed
provider at a place, or the place itself where no provider is confirmed, and
a Cantina with two providers opens two servings under one house title. This
record adopts that model on the plan.

## Decision

**A Cantina with two confirmed providers opens one dot and one panel per
provider, under the same house title. The two dots share the Cantina's true
point on the plan, each joined to it by a gold leader, and the serving that
serves beer wears a bordeaux disc with a beer glass.**

### The serving model

- **A serving is the unit of the Mappa.** Each serving is one dot and one
  panel; the dialogs remain the only entries, and there is still no list.
- **The place is still one place.** The two panels share the visible heading
  — `Quissi de Callaru` — and differ only in the provider line and the
  sentence. The plan does not pretend there are two venues; it says one place
  serves two things.
- **Only a confirmed provider splits a Cantina.** Today only
  `Quissi de Callaru` does. A Cantina with one provider or none stays one
  serving, and the suite pins the serving set so a future split is a reviewed
  content change, not a silent one.

### The approved copy

- **The sentences are the brief's approved wording.** The Comitato's list gives
  `7 Capocce` the ravioli al tartufo and `Palaterra` the birra artigianale, and
  the page says exactly that: `Assaggiate i ravioli al tartufo. Un momento da
  condividere.` and `Gustate la birra artigianale, per una pausa che sa di
  festa.` The first is two clauses rather than one, and its second clause is
  the approved invitation, not a fact about the food. ADR-0027's copy rule —
  derive every sentence from confirmed facts, invite once, avoid a stock
  closing formula — continues to govern any sentence the editor writes later;
  a sentence supplied as approved copy is quoted as given.

### The two dots and their leaders

- **One true point, two marks.** Both dots carry `--x: 54.04%` and
  `--y: 49.44%`, the Comitato's confirmed point. Each carries a
  `span.mappa__leader` gold hairline back to that point, as every stepped-aside
  dot does. The leader is not a route and carries no arrow.
- **The 18 px nudge limit has one declared exception.** The limit is the rule
  for a single dot stepping around a neighbour. The pair needs a spread that
  also keeps both off the `Piazzale della chiesa` to the west and the church
  Bagno's sign to the north, so the chosen east and south-east orientations
  put each dot past 18 px: 30 px east (7 Capocce) and 12/29 px south-east
  (Palaterra). Their centres are 34.1 px apart — more than the 22 px radius of
  the 44 px target, which is the rule that matters here: neither target covers
  the other's centre, and neither visible mark sits inside the other's target.
  Every other dot keeps the 18 px ceiling.
- **The orientation clears the neighbours.** The pair leaves the `Piazzale
  della chiesa` west of the point and the church Bagno's sign to the north;
  the beer disc stays 44.7 px from the piazzale and 33.9 px from the
  ammazzatora at the narrowest 280 px plan, with no mark touching. The two
  dots take consecutive `--bloom` steps, so the plan's ripple stays coherent.

### The beer disc

- **It is the seal's recipe, not the seal.** Palaterra's dot is a filled
  bordeaux disc 22 px across with the Material `sports_bar` beer glass knocked
  out in cream at 16 px, hover and focus moving the fill to `--link-hover`,
  the 44 px target, the focus outline, the bloom ring and
  `print-color-adjust: exact` unchanged. It carries `mappa__dot--beer`, not
  `mappa__dot--seal`.
- **A distinct class, a distinct meaning.** The wine seal says *only wine*;
  the beer disc says *beer*. They share a form because they share a job — a
  second food fact made visible on a dense plan — but the suite pins the four
  wine seals and the one beer dot separately, so neither can absorb the other.
- **The glyph is inlined and licensed.** `sports_bar` is Google's Material
  icon, taken unaltered apart from `currentColor`, from the Apache-2.0 set
  already inlined for the Bagni and the wine glass. It adds no request, no
  font, no colour and no script.

### The accessible names

- **The provider distinguishes the two controls.** Both panels announce the
  same heading, so the heading alone would give the two dots identical
  accessible names. Each dot and its dialog therefore take
  `aria-labelledby` with two ids — the heading and the provider paragraph —
  and a screen reader hears `Quissi de Callaru La Forcella - 7 Capocce` and
  `Quissi de Callaru Palaterra`.
- **The provider paragraph gains an `id`.** It is the second half of the name;
  the heading remains the visible title.
- **The other dots keep one id.** Their names are already unique; adding the
  provider to every name would be noise, and the panel still carries it in
  reading order.

## Consequences

- **A visitor can find each provider on the plan.** 7 Capocce and Palaterra
  are individually openable, and each panel says what that provider serves.
- **The plan carries two new crowded pairs.** The split pair and the beer
  disc's approach to the ammazzatora both sit under 44 px centre-to-centre; the
  suite lists them explicitly, as it lists every tight pair, and still requires
  the visible marks to keep their clearance.
- **The nudge rule is now a rule with an exception.** Any future shared-origin
  pair must document its orientation and clearance; the suite's position test
  asserts the shared true point and the minimum centre separation.
- **The old two-provider paragraph is gone.** No `<br>` remains in a provider
  line; ADR-0027's shared-paragraph arrangement stays only as history.
- **The docs move with the page.** The README's composition, content table,
  editor workflow, pictogram and test sections, and the page's Mappa comments,
  describe two servings, the shared-origin pair and the beer glyph.

## Considered options

- **A single non-interactive badge beside the existing dot.** Rejected: it
  could show two providers without splitting the dot, but it would be a second
  kind of mark that opens nothing and says nothing on its own, and the two
  providers would still share one panel and one sentence.
- **A chooser on one dot.** Rejected: a dot that opens a dialog which then asks
  which provider you meant adds a step and a mode the page has nowhere else;
  the plan should answer the question, not ask it.
- **A split 44 px target on the one dot.** Rejected: two invisible halves of
  one target are not discoverable and cannot be named separately; a screen
  reader would still meet one control.
- **A second real position for the venue.** Rejected: the Comitato confirmed
  one point for `Quissi de Callaru`; inventing a second address for the same
  cellar would misstate the place. The two dots share the true point, and the
  leaders say so.
- **Naming the dot `Quissi de Callaru (7 Capocce)` in visible text.** Rejected:
  the house title is the Comitato's name for the place and stays the heading;
  the provider belongs on the provider line and, for the split controls, in the
  accessible name.
- **A beer glass on every serving that serves beer, wherever it is.** Rejected
  as a rule: only Palaterra's serving confirms beer today. The class is applied
  to that one serving and pinned by the suite; a second beer provider would be
  a reviewed content change.
