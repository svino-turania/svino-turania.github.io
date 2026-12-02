# The wine list is published

- **Status:** accepted
- **Date:** 2026-12-02
- **Amends:** ADR-0027 (the shared sentence that announced the list of wines is
  fulfilled and removed; the four wine panels carry a wine list in its place;
  every other panel, the provider line and the copy rule stand); ADR-0032 (the
  seal is re-derived from a panel with no provider that lists its wines; the
  disc, the cream glass, the bloom ring and the print and no-script fallbacks
  stand)
- **Amended by:** ADR-0035 (the wine list gains the wine's type beside the
  wine's name; the description list, its registers, the seal and the four
  panels stand)
- **Related:** ADR-0022, ADR-0026, `GLOSSARY.md` (*Cantina*, *Mappa del
  Borgo*), README (*Composition*, *Editorial workflow*, *Content policy*,
  *Tests*), `index.html`, `assets/css/style.css`, `tests/site.test.mjs`

## Context

ADR-0027 put one shared sentence on the four Cantine that serve only wine: it
said the list of wines would arrive on this page, and it was the content
policy's one deliberate exception to the no-placeholder rule. The Comitato has
now supplied the list. Betta's handwritten sheet of 28 November 2026 groups
eight wines into four supplier pairs, fifteen bottles each — 120 bottles for
four Cantine, two types each — and the 1 December 2026 messages assign most
pairs. The issue settles the last placement: the Ripasso moves to Santu for the
polenta, its paired Cerasuolo goes with it, and Buzzarone fills Casianu. The
page follows that split, which is recorded on the ticket; it is not a direct
chat confirmation of every pair. The promise can be kept, so the sentence must
not stay.

## Decision

**The four wine panels replace the shared sentence with the list of the wines
they serve, each wine paired with its producer. The seal is re-derived from
that list: a panel with no provider that lists its wines.**

### The confirmed content

The pairs are published in this order, exactly as the ticket confirms them:

| Panel heading | Panel id | Wine | Producer |
|---|---|---|---|
| Quissi de Casianu | `cantina-casianu` | Montepulciano La Grondaia | Olivastri |
| | | Cerasuolo | Buzzarone |
| Quissi de Santuccella | `cantina-santuccella` | Pecorino | Gentile |
| | | Montepulciano Paries | La Valle Dei Parete |
| Quissi de Gabriele | `cantina-gabriele` | Montepulciano Incanto | Marramiero |
| | | Pecorino Scuderie Ducali | Centorame |
| Quissi de Santu | `cantina-macellaru` | Ripasso della Valpolicella | Tommasi |
| | | Cerasuolo Scuderie Ducali | Centorame |

- **No supplier line.** V'Incanto is the supplier, but it is not named on the
  panels: the producer is the label on the bottle, and the page adds no
  provider line where the Comitato has confirmed none.
- **No extra facts.** The list carries no price, vintage, denomination,
  tasting note, allergen or quantity, and no wine outside these eight.

### The markup

- **A description list in the sentence's place.** Each of the four panels
  carries `<dl class="mappa__dialog-wines" aria-label="I vini">`, one
  `<div class="mappa__dialog-wine">` per pair, a
  `<dt class="mappa__dialog-wine-name">` for the wine and a
  `<dd class="mappa__dialog-wine-producer">` for the producer.
- **The accessible name, not a visible heading.** The `aria-label` introduces
  the list to assistive technology as `I vini`; there is no visible list
  heading. A screen reader hears the heading, then each wine followed by its
  producer, in reading order.
- **No new focus stop.** Tab still reaches only the dot and `Chiudi`; the list
  is ordinary text already in the DOM, so print and the no-script fallback
  need no change.

### The visual register

- **The wine is the dialog's prose.** `--serif`, `--step-0`, `--ink`,
  `line-height: 1.5`, the same register as the sentence it replaces.
- **The producer is a printed label.** The provider line's register — `--sans`,
  uppercase via CSS, `--step--1`, weight 700, `0.16em` tracking,
  `--ink-muted`, `line-height: 1.2` — so the panel keeps two registers and the
  producer reads as a caption, not as part of the wine's name.
- **Spacing is spacing.** The list sits `--space-3` below the heading, and each
  pair `--space-2` below the previous one. No new colour, font, rule, shadow,
  radius or frame.

### The seal rule

- **The predicate changes, the four ids do not.** A dot is a seal if and only
  if its panel has no provider and a non-empty wine list. Today those are
  `cantina-casianu`, `cantina-santuccella`, `cantina-macellaru` and
  `cantina-gabriele`; the suite keeps pinning those four ids.
- **The mark itself stands.** The 22 px bordeaux disc, the cream `wine_bar`
  glass, the hover and focus fill, the bloom ring and the print rule are
  ADR-0032's and are untouched.
- **A provider still turns the seal back into a dot.** Confirming a provider
  for one of the four would put the provider line back and replace the list
  with a sentence written from the new facts; the dot would return to plain in
  the same edit.

### The promise, retired

- **The sentence is removed from the page, the README and the current ADRs.**
  It is not rewritten as a new invitation and not kept beside the list: the
  list is now the fact, and the content policy has no exception.
- **The content-policy test guards the page.** It fails if the promise returns
  to the served page, and the old assertion that required four copies is gone.
  The README and the current ADRs record the removal for the editor.

## Consequences

- **A visitor can see what each wine Cantina pours before walking there**, and
  a screen reader meets the same pairs in reading order.
- **The content policy loses its only exception.** The no-placeholder rule now
  holds without qualification, and the wine list is ordinary confirmed content.
- **The seal is simpler to derive.** Its rule reads the panel's fact — no
  provider, a list of wines — rather than a sentence that no longer exists.
- **The docs and the suite move with the page.** The README's composition,
  editor workflow, content policy and test sections, the glossary's *Cantina*
  and *Mappa del Borgo* entries and the two amending records describe the list
  and the re-derived seal.
- **Nothing else moves.** The plan drawing, the other eight panels, the Casse,
  the Bagni, the scripts, the motion, print and the no-script fallback are
  unchanged, and no script, request, colour, font, image or plan export is
  added.

## Considered options

- **A table in the panel.** Rejected: a table is a data grid for comparing
  columns, and these are two short strings per pair in a 34 rem dialog; a
  description list pairs the wine with its producer without adding a second
  axis.
- **A visible heading above the list.** Rejected: `I vini` is the accessible
  name, and a visible heading would repeat the seal's meaning four times over
  panels that already sit under a Cantina title.
- **A single sentence naming both wines and both producers.** Rejected: it
  would read as prose and bury the pairing; the list makes each wine and its
  producer one object.
- **A provider line naming V'Incanto.** Rejected: the supplier is not the
  producer served at the Cantina, and the Comitato confirmed no provider line
  for these four panels.
- **Keeping the promise beside the list.** Rejected: the promise said the list
  was coming; with the list on the page it would be false, and the content
  policy allows no placeholder.
- **Marking every panel with a wine list as a seal, whatever else it says.**
  Rejected: the mark means *only wine*. A panel that also names a provider —
  and, say, a dish — is not wine-only, so the predicate keeps the provider
  condition.
