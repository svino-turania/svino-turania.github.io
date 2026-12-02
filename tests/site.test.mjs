import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { DOMParser, parseHTML } from 'linkedom';

const ROOT = resolve(import.meta.dirname, '..');

// The single seam: the repository root, as a static server serves it.
const SITE = ROOT;
const SITE_ORIGIN = 'https://svino-turania.github.io';

// Both photographs run edge to edge at every width: they are full-bleed
// sections of the cover, so the browser sizes them against the viewport.
const PHOTO_SIZES = '100vw';
const HERO_SIZES = '100vw';

const CANTINA_PARAGRAPH =
  "Per la seconda edizione si torna nelle cantine del borgo: si assaggia il vino e da una cantina si passa alla successiva. Lungo il percorso ci si ferma a mangiare, si cammina piano. Si parla con chi si incontra, e non si guarda l'orologio. Questa pagina sarà aggiornata con tutte le novità dell'evento. Vi aspettiamo.";

/*
 * The Programma the Comitato confirmed for the second edition: the one act it
 * has announced, and the one paragraph approved for it. The Comitato has set an
 * end time that the page deliberately does not publish, and the date band
 * already carries the start, so the paragraph holds no time and the suite fails
 * if a clock time appears.
 */
const PROGRAMMA_PARAGRAPH =
  "I Menestrelli del Cicolano girano per il borgo con organetto, fisarmonica, chitarra e tamburo. Suonano stornelli e canti popolari in dialetto, e i saltarelli delle feste di paese. Si fermano, suonano, ripartono; chi li ascolta resta lì, e poi la passeggiata prosegue con il bicchiere in mano.";

/*
 * The Mercatino the Comitato confirmed for the second edition: the market is
 * part of sVino and existed in the first edition, and this is the paragraph it
 * approved. It names no exhibitor, count, place, time or specific goods; the
 * glossary's `produttori locali` describe the producers, not the wine.
 */
const MERCATINO_PARAGRAPH =
  "Come nella prima edizione, anche quest'anno c'è un mercatino: produttori locali espongono i loro prodotti. Si gira tra le bancarelle con curiosità, si guarda, si chiede, e ci si porta a casa qualcosa. La cosa migliore, qui come nelle cantine, è fermarsi a parlare.";

/*
 * Il bicchiere del sigillo è Google's Material Icons `wine_bar`, preso
 * invariato e riempito con `currentColor`, come i due pictogrammi dei Bagni.
 * Il `d` è quello dell'icona scaricata, con le virgole portate a spazi dalla
 * sola riscrittura: nessuna forma ridisegnata a mano. La licenza Apache 2.0
 * che lo copre è quella già in `docs/licenses/Apache-2.0.txt`.
 */
const WINE_BAR_PATH =
  'M6 3l0 6c0 2.97 2.16 5.43 5 5.91V19H8v2h8v-2h-3v-4.09c2.84-.48 5-2.94 5-5.91l0-6H6z M16 8H8l0-3h8C16 5 16 8 16 8z';

/*
 * Il boccale del servizio che serve birra è Google's Material Icons
 * `sports_bar`, anch'esso preso invariato e riempito con `currentColor`: le
 * virgole sono portate a spazi, come per il bicchiere. La stessa licenza
 * Apache 2.0 lo copre.
 */
const SPORTS_BAR_PATH =
  'M19 9h-1.56C17.79 8.41 18 7.73 18 7c0-2.21-1.79-4-4-4c-0.34 0-0.66 0.05-0.98 0.13C12.2 2.45 11.16 2.02 10 2.02 c-1.89 0-3.51 1.11-4.27 2.71C4.15 5.26 3 6.74 3 8.5c0 1.86 1.28 3.41 3 3.86L6 21h11v-2h2c1.1 0 2-0.9 2-2v-6C21 9.9 20.1 9 19 9z M7 10.5c-1.1 0-2-0.9-2-2c0-0.85 0.55-1.6 1.37-1.88l0.8-0.27l0.36-0.76C8 4.62 8.94 4.02 10 4.02c0.79 0 1.39 0.35 1.74 0.65 l0.78 0.65c0 0 0.64-0.32 1.47-0.32c1.1 0 2 0.9 2 2c0 0-3 0-3 0C9.67 7 9.15 10.5 7 10.5z M19 17h-2v-6h2V17z';

const PHOTO_ALT =
  "Interno di una cantina scavata nella roccia: soffitto e pareti di pietra grezza, una lampadina nuda appesa a un filo, damigiane di vetro anche dentro cesti di vimini, una botte coricata e un grande tino chiaro con il coperchio; un palo di legno regge la volta.";

const HERO_ALT =
  "Primo piano di un grappolo d'uva nera: acini fitti e tondi, di un viola quasi nero, con riflessi chiari e un rametto verde tra gli acini.";

/*
 * The two profiles the Comitato confirmed in November 2026: the name the
 * anchor exposes, its destination, and the two values the counter records.
 */
const PROFILES = Object.freeze([
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/comitato_feste_turania',
    click: 'apri-instagram',
    title: 'Apri Instagram',
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/comitato.feste.turania',
    click: 'apri-facebook',
    title: 'Apri Facebook',
  },
]);

/*
 * The four photographs in the gallery, in page order. The landscape is the
 * one wide frame; the three portraits follow in one row.
 */
const GALLERY_PHOTOS = Object.freeze([
  {
    src: 'assets/img/svino-cantina-pietro-1195.jpg',
    webp: 'assets/img/svino-cantina-pietro-1195.webp',
    width: 1195,
    height: 896,
    alt: "Due archi di mattoni in una cantina sotterranea: sotto il primo, una botte di legno coricata; oltre il secondo, la parete di tufo e un'apertura illuminata da una luce calda.",
  },
  {
    src: 'assets/img/svino-cantina-vale-896.jpg',
    webp: 'assets/img/svino-cantina-vale-896.webp',
    width: 896,
    height: 1195,
    alt: 'Una cantina scavata nella roccia: in primo piano un torchio a vite con il cestello di doghe, a destra una passerella di tavole con damigiane e cesti, in fondo un arco buio.',
  },
  {
    src: 'assets/img/svino-botte-896.jpg',
    webp: 'assets/img/svino-botte-896.webp',
    width: 896,
    height: 1195,
    alt: 'Una grande botte di legno coricata sotto una volta scavata nella roccia: doghe scure cerchiate di ferro, una lampada accesa sulla parete di tufo.',
  },
  {
    src: 'assets/img/svino-torchio-896.jpg',
    webp: 'assets/img/svino-torchio-896.webp',
    width: 896,
    height: 1195,
    alt: 'Un torchio a vite in legno e ferro: il cestello di doghe cerchiato di ferro, la vite e il volano; dietro, tini di plastica, una bilancia appesa e attrezzi della cantina.',
  },
]);

const IMAGE_TYPE_BY_EXTENSION = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
]);

/*
 * The eight cartoline d'epoca, in page order: the Turania montage is the
 * anchor, with the two Turania piazzas beside it; the Petescia row follows —
 * the Piazza Umberto I card, the montage and the piazza with the beetle — and
 * the chapter closes on the oldest panorama and the country chapel. Petescia
 * is the village's earlier name, printed inside the cards, never written into
 * the page. The alt sentences quote the printed lettering, because the chapter
 * carries no visible caption and the alt is where a screen reader meets it.
 */
const POSTCARDS = Object.freeze([
  {
    src: 'assets/img/cartolina-turania-montaggio-800.jpg',
    webp: 'assets/img/cartolina-turania-montaggio-800.webp',
    width: 800,
    height: 534,
    alt: "Cartolina d'epoca di Turania: in alto la piazza con il campanile e, a destra, l'altare della Madonna del Carmine; in basso la piazza e il panorama verso Monte Cervia. Un nastro stampato porta la scritta «TURANIA (Rieti) alt. m. 700» e una quartina sui castagneti e sulle acque.",
  },
  {
    src: 'assets/img/cartolina-turania-piazza-800.jpg',
    webp: 'assets/img/cartolina-turania-piazza-800.webp',
    width: 800,
    height: 549,
    alt: "Fotografia d'epoca in bianco e nero: la piazza con il campanile, i balconi di ferro e un gruppo di persone ferme a parlare; una donna è seduta sui gradini con un bambino davanti, e un'automobile è parcheggiata a destra. Sulla parete di destra una targa recita «PIAZZA UMBERTO I».",
  },
  {
    src: 'assets/img/cartolina-turania-piazza-vasca-800.jpg',
    webp: 'assets/img/cartolina-turania-piazza-vasca-800.webp',
    width: 800,
    height: 493,
    alt: "Fotografia d'epoca in bianco e nero: la piazza del paese con le case a balconi; a sinistra un gruppo di donne e bambini, al centro una fila di bambini e ragazzi e una vasca di pietra, a destra un mulo fermo accanto a un tavolo di legno.",
  },
  {
    src: 'assets/img/cartolina-petescia-piazza-umberto-800.jpg',
    webp: 'assets/img/cartolina-petescia-piazza-umberto-800.webp',
    width: 800,
    height: 483,
    alt: "Cartolina d'epoca con la scritta stampata «Petescia - Piazza Umberto I»: la piazza con la casa a torre al centro, le scale sulla destra e i balconi delle case; alcune figure attraversano lo spiazzo e due uomini stanno in piedi sulla destra. I bordi della stampa sono consumati.",
  },
  {
    src: 'assets/img/cartolina-petescia-montaggio-800.jpg',
    webp: 'assets/img/cartolina-petescia-montaggio-800.webp',
    width: 800,
    height: 549,
    alt: "Cartolina d'epoca di Petescia: in alto il paese visto dai campi, sotto la piazza con la torre e il campanile, a destra una via stretta fra le case di pietra. La stampa recita «Saluti da PETESCIA SABINA Alt. m. 703», con le didascalie «PANORAMA PARZIALE», «PIAZZA DELLA LIBERTÀ» e «VIA RINASCIMENTO».",
  },
  {
    src: 'assets/img/cartolina-petescia-piazza-800.jpg',
    webp: 'assets/img/cartolina-petescia-piazza-800.webp',
    width: 800,
    height: 552,
    alt: "Fotografia d'epoca in bianco e nero: una piazza con una torre ad archi, le case con i balconi e un gruppo di uomini fermi a conversare; a destra due automobili parcheggiate, fra cui una Volkswagen Maggiolino.",
  },
  {
    src: 'assets/img/cartolina-petescia-panorama-800.jpg',
    webp: 'assets/img/cartolina-petescia-panorama-800.webp',
    width: 800,
    height: 621,
    alt: "Riproduzione a stampa di una fotografia molto antica: il paese arroccato sul crinale, con le case che seguono il profilo della collina. Sotto, la didascalia stampata recita «(Fig. 3) - La più antica foto-panoramica di Petescia».",
  },
  {
    src: 'assets/img/cartolina-turania-cappella-800.jpg',
    webp: 'assets/img/cartolina-turania-cappella-800.webp',
    width: 800,
    height: 521,
    alt: "Fotografia d'epoca in bianco e nero: una piccola cappella di campagna con il campanile a vela, davanti alla quale stanno due donne e un bambino; dietro la cappella il bosco e la montagna, e in primo piano dei tronchi accatastati.",
  },
]);

/*
 * Every image the site ships. The ground adds no image file: its grain is a
 * data URI. This is an exact inventory, like the font allowlist, so a new
 * image fails whatever it is called, not only one named after the grain.
 */
const SHIPPED_IMAGE_FILES = Object.freeze([
  'assets/download/locandina-svino-ii-edizione.jpg',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/favicon-256.png',
  'assets/icons/favicon.svg',
  'assets/img/cartolina-petescia-montaggio-800.jpg',
  'assets/img/cartolina-petescia-montaggio-800.webp',
  'assets/img/cartolina-petescia-panorama-800.jpg',
  'assets/img/cartolina-petescia-panorama-800.webp',
  'assets/img/cartolina-petescia-piazza-800.jpg',
  'assets/img/cartolina-petescia-piazza-800.webp',
  'assets/img/cartolina-petescia-piazza-umberto-800.jpg',
  'assets/img/cartolina-petescia-piazza-umberto-800.webp',
  'assets/img/cartolina-turania-cappella-800.jpg',
  'assets/img/cartolina-turania-cappella-800.webp',
  'assets/img/cartolina-turania-montaggio-800.jpg',
  'assets/img/cartolina-turania-montaggio-800.webp',
  'assets/img/cartolina-turania-piazza-800.jpg',
  'assets/img/cartolina-turania-piazza-800.webp',
  'assets/img/cartolina-turania-piazza-vasca-800.jpg',
  'assets/img/cartolina-turania-piazza-vasca-800.webp',
  'assets/img/mappa-del-borgo.svg',
  'assets/img/svino-botte-896.jpg',
  'assets/img/svino-botte-896.webp',
  'assets/img/svino-cantina-1200.jpg',
  'assets/img/svino-cantina-1200.webp',
  'assets/img/svino-cantina-2048.jpg',
  'assets/img/svino-cantina-2048.webp',
  'assets/img/svino-cantina-pietro-1195.jpg',
  'assets/img/svino-cantina-pietro-1195.webp',
  'assets/img/svino-cantina-vale-896.jpg',
  'assets/img/svino-cantina-vale-896.webp',
  'assets/img/svino-quadrato-og.jpg',
  'assets/img/svino-torchio-896.jpg',
  'assets/img/svino-torchio-896.webp',
  'assets/img/svino-uva-1152.jpg',
  'assets/img/svino-uva-1152.webp',
  'assets/img/svino-uva-1536.jpg',
  'assets/img/svino-uva-1536.webp',
  'assets/img/svino-uva-768.jpg',
  'assets/img/svino-uva-768.webp',
]);

function normalize(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function servedStylesheet() {
  const file = join(SITE, 'assets', 'css', 'style.css');
  assert.ok(existsSync(file), 'manca il foglio di stile nel sito');
  return readFileSync(file, 'utf8');
}

/*
 * The span of every at-rule block whose header matches. Brace counting is
 * enough for this stylesheet: it has no braces inside strings, and it lets a
 * @media block nested in @supports be found as its own block.
 */
function atRuleBlocks(css, header) {
  const blocks = [];
  const pattern = new RegExp(header, 'gi');
  let match;
  while ((match = pattern.exec(css)) !== null) {
    let depth = 0;
    let index = match.index;
    for (; index < css.length; index += 1) {
      if (css[index] === '{') {
        depth += 1;
      } else if (css[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          break;
        }
      }
    }
    blocks.push({ start: match.index, end: index });
  }
  return blocks;
}

/*
 * The selector of the rule that owns the declaration at `index`. The nearest
 * `{` backwards opens the rule; the previous `{` or `}` is the edge of the
 * surrounding at-rule (or of the previous rule).
 */
function selectorAt(css, index) {
  const open = css.lastIndexOf('{', index);
  assert.ok(open !== -1, 'dichiarazione fuori da una regola');
  const start = Math.max(
    css.lastIndexOf('}', open - 1),
    css.lastIndexOf('{', open - 1),
  );
  return normalize(css.slice(start + 1, open));
}

/* The selectors whose rules carry animation-timeline: view(). */
function viewTimelines(css) {
  const supports = atRuleBlocks(
    css,
    '@supports\\s*\\(animation-timeline:\\s*view\\(\\)\\)',
  );
  const selectors = [];
  for (const block of supports) {
    const open = css.indexOf('{', block.start);
    const body = css.slice(open + 1, block.end);
    for (const use of body.matchAll(/animation-timeline\s*:\s*view\(\)/g)) {
      selectors.push(selectorAt(css, open + 1 + use.index));
    }
  }
  return selectors;
}

/* The declarations of the first rule matching `selector`, comments removed. */
function ruleBodyFor(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`${escaped}\\s*\\{([^{}]*)\\}`, 's'))?.[1] ?? '';
}

/* The start percentage of a rule's `entry N%` animation range. */
function rangeStart(body) {
  const start = body.match(/animation-range:\s*entry\s+(\d+)%/)?.[1];
  assert.ok(start !== undefined, 'manca l’intervallo entry di una regola');
  return Number(start);
}

function withoutBlocks(css, blocks) {
  let result = css;
  for (const { start, end } of [...blocks].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, start) + result.slice(end + 1);
  }
  return result;
}

function paletteToken(name) {
  const source = servedStylesheet().match(
    new RegExp(`--${name}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`),
  );
  assert.ok(source, `manca il token --${name} nel foglio di stile`);
  return source[1].toLowerCase();
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/* The declarations of one named cascade layer, braces included. */
function layerBlock(css, name, source = servedStylesheet()) {
  const clean = stripCssComments(source);
  const blocks = atRuleBlocks(clean, `@layer\\s+${name}\\s*\\{`);
  assert.equal(blocks.length, 1, `manca il layer ${name} nel foglio di stile`);
  return clean.slice(blocks[0].start, blocks[0].end + 1);
}

/* The body's rule: the cream ground the page is painted on. */
function bodyRule(css = servedStylesheet()) {
  const clean = stripCssComments(css);
  const rule = clean.match(/(?:^|})\s*body\s*\{([^}]*)\}/s);
  assert.ok(rule, 'manca la regola del corpo');
  return rule[1];
}

/* One token's declared value, as the stylesheet ships it. */
function tokenValue(name, css = servedStylesheet()) {
  const tokens = layerBlock(css, 'tokens');
  const match = tokens.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`));
  assert.ok(match, `manca il token --${name}`);
  return match[1].trim();
}

/* The inline SVG behind a data URI token, decoded to the markup a browser reads. */
function inlineSvg(value) {
  const uri = value.match(/^url\("(data:image\/svg\+xml,([^"]+))"\)$/s);
  assert.ok(uri, 'il valore non è un data URI SVG in linea');
  return decodeURIComponent(uri[2]);
}

/*
 * The page has one base composition and one desktop composition at 64 rem.
 * No 48 rem override may return, the 64 rem block is the only min-width
 * threshold, and no max-width override exists at all. The gallery's phone
 * rhythm asks the gallery's own content box instead (see the gallery test),
 * so it adds no viewport breakpoint; the helper is the suite's single
 * statement of that contract.
 */
function assertDesktopComposition(css) {
  assert.equal(
    atRuleBlocks(css, '@media\\s*\\(min-width:\\s*48rem\\)').length,
    0,
    'il foglio di stile conserva un blocco da 48 rem: la pagina ha ancora due soglie',
  );
  assert.equal(
    atRuleBlocks(css, '@media\\s*\\(min-width:\\s*64rem\\)').length,
    1,
    'la pagina non ha una sola composizione desktop a 64 rem',
  );
  assert.equal(
    atRuleBlocks(css, '@media\\s*\\([^)]*max-width').length,
    0,
    'la pagina aggiunge una soglia da viewport stretto: una componente chiede la propria larghezza',
  );
}

/* The body of the one desktop block, for the rules that only exist there. */
function desktopComposition(css) {
  const block = atRuleBlocks(css, '@media\\s*\\(min-width:\\s*64rem\\)')[0];
  assert.ok(block, 'manca la composizione desktop a 64 rem');
  return css.slice(block.start, block.end);
}

function rgb(hexColour) {
  return {
    r: Number.parseInt(hexColour.slice(1, 3), 16),
    g: Number.parseInt(hexColour.slice(3, 5), 16),
    b: Number.parseInt(hexColour.slice(5, 7), 16),
  };
}

/*
 * WCAG 2.1 relative luminance, computed from the served primitives. Accepts a
 * served hex or a colour the suite has already mixed and composited.
 */
function relativeLuminance(colour) {
  const channel = (value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const { r, g, b } = typeof colour === 'string' ? rgb(colour) : colour;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/* WCAG 2.1 relative-luminance contrast, computed from the served primitives. */
function contrastRatio(foreground, background) {
  const lighter = Math.max(
    relativeLuminance(foreground),
    relativeLuminance(background),
  );
  const darker = Math.min(
    relativeLuminance(foreground),
    relativeLuminance(background),
  );
  return (lighter + 0.05) / (darker + 0.05);
}

/* A token's colour, following role aliases back to the served primitive. */
function resolveTokenColour(name, css = servedStylesheet()) {
  const value = tokenValue(name, css);
  const alias = value.match(/^var\(--([a-z-]+)\)$/);
  if (alias) {
    return resolveTokenColour(alias[1], css);
  }
  return paletteToken(name);
}

/*
 * A two-role tone as the browser resolves it: the sRGB colour-mix the token
 * declares, mixed from the served palette. The suite reads the mix, not a
 * copy of its result, so a palette change moves both together.
 */
function mixedTone(name, css = servedStylesheet()) {
  const value = tokenValue(name, css);
  const mix = value.match(
    /^color-mix\(\s*in srgb\s*,\s*var\(--([a-z-]+)\)\s+(\d+(?:\.\d+)?)%\s*,\s*var\(--([a-z-]+)\)\s*\)$/,
  );
  assert.ok(
    mix,
    `--${name} non è una mescolanza sRGB di due ruoli: ${value}`,
  );
  const first = rgb(resolveTokenColour(mix[1], css));
  const second = rgb(resolveTokenColour(mix[3], css));
  const firstShare = Number(mix[2]) / 100;
  const secondShare = 1 - firstShare;
  return {
    r: first.r * firstShare + second.r * secondShare,
    g: first.g * firstShare + second.g * secondShare,
    b: first.b * firstShare + second.b * secondShare,
  };
}

/*
 * The field under the grain. The tile's RGB is neutral black, but its alpha is
 * the turbulence's own and averages about 0.55 in a browser, so a rect at
 * --grain-opacity darkens each channel by about 0.55 x the token. The measured
 * ends in the tokens note are read through this composite, which the captured
 * ground confirms: the old 0.03 tile moved cream to rgb(233 221 195).
 */
const GRAIN_MEAN_ALPHA = 0.55;
function groundUnderGrain(tone, css = servedStylesheet()) {
  const grain = Number(tokenValue('grain-opacity', css)) * GRAIN_MEAN_ALPHA;
  return {
    r: tone.r * (1 - grain),
    g: tone.g * (1 - grain),
    b: tone.b * (1 - grain),
  };
}

/* A mixed colour as the served hex a note records. */
function hexOf(colour) {
  return `#${[colour.r, colour.g, colour.b]
    .map((value) => Math.round(value).toString(16).padStart(2, '0'))
    .join('')}`;
}

/*
 * The circles of the tab icon, as a browser drawing it would: the cream disc
 * that is its ground and the bordeaux ring that holds it off a light tab bar.
 */
function svgCircles(svg) {
  return [...svg.matchAll(/<circle\b([^>]*)\/>/gi)].map(([, attributes]) => {
    const attribute = (name) => {
      const match = attributes.match(new RegExp(`\\b${name}="([^"]+)"`));
      return match ? match[1].trim() : null;
    };
    return {
      cx: Number(attribute('cx')),
      cy: Number(attribute('cy')),
      r: Number(attribute('r')),
      fill: attribute('fill')?.toLowerCase() ?? null,
      stroke: attribute('stroke')?.toLowerCase() ?? null,
      strokeWidth: Number(attribute('stroke-width') ?? 0),
    };
  });
}

/*
 * Read the IHDR of a PNG and the first decoded pixel, as a browser drawing the
 * touch icon would: its size, its colour model and the colour of its corner.
 */
function pngFrame(bytes) {
  assert.equal(
    bytes.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    'il file non è un PNG',
  );
  assert.equal(bytes.subarray(12, 16).toString('ascii'), 'IHDR');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    bitDepth: bytes[24],
    colorType: bytes[25],
  };
}

function pngTopLeftPixel(bytes) {
  const { bitDepth, colorType } = pngFrame(bytes);
  assert.equal(bitDepth, 8, `profondità PNG non attesa: ${bitDepth}`);
  assert.ok(
    colorType === 2 || colorType === 6,
    `modello di colore PNG non atteso: ${colorType}`,
  );

  const chunks = [];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString('ascii');
    if (type === 'IDAT') {
      chunks.push(bytes.subarray(offset + 8, offset + 8 + length));
    }
    if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  const scanlines = inflateSync(Buffer.concat(chunks));
  // For the first pixel of the first row every filter predictor is zero, so
  // the stored samples are the pixel's RGB values.
  return { r: scanlines[1], g: scanlines[2], b: scanlines[3] };
}

/*
 * Everything a static server publishes from the repository root: the page
 * document and the assets tree. This is an allowlist, so node_modules, the
 * tests, the repository documents and .git are never in scope for the
 * directory-walking assertions below.
 */
function shippedFiles() {
  const files = ['index.html', 'robots.txt', 'sitemap.xml'];
  const assets = join(SITE, 'assets');
  if (existsSync(assets)) {
    for (const name of readdirSync(assets, { recursive: true })) {
      files.push(join('assets', String(name)));
    }
  }
  return files;
}

/*
 * The shipped entries that are files on disk. The directory walk also reports
 * directories; the assertions that read every shipped file skip those.
 */
function shippedFilesOnDisk() {
  return shippedFiles().filter((file) => statSync(join(SITE, file)).isFile());
}

/*
 * Read the SOF header of a JPEG as a browser loading the file would: the
 * type, the pixel size and the colour model. One parser serves the download,
 * the photograph and the social preview.
 */
function jpegFrame(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, 'il file non è un JPEG');
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    if (marker === 0xda) {
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    const isFrameHeader =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrameHeader) {
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7),
        components: bytes[offset + 9],
      };
    }
    offset += 2 + length;
  }
  assert.fail('dimensioni JPEG non trovate');
}

function jpegSize(file) {
  const { width, height } = jpegFrame(readFileSync(file));
  return { width, height };
}

function siteFileFor(rawUrl) {
  assert.ok(
    !/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(rawUrl),
    `la risorsa non è un percorso relativo: ${rawUrl}`,
  );
  const url = new URL(rawUrl, `${SITE_ORIGIN}/`);
  assert.equal(url.origin, SITE_ORIGIN, `la risorsa punta a un altro host: ${rawUrl}`);
  const file = join(SITE, decodeURIComponent(url.pathname));
  assert.ok(existsSync(file), `la risorsa non esiste nel sito: ${url.pathname}`);
  return { url, file };
}

function sameOriginUrl(rawUrl) {
  const url = new URL(rawUrl, `${SITE_ORIGIN}/`);
  assert.equal(url.origin, SITE_ORIGIN, `risorsa di terze parti: ${rawUrl}`);
  return url;
}

function loadSite() {
  const file = join(SITE, 'index.html');
  assert.ok(existsSync(file), 'manca index.html alla radice del sito');
  const { document } = parseHTML(readFileSync(file, 'utf8'));
  return document;
}

/*
 * Read the candidates a browser sees in a srcset: each one is a URL and the
 * width descriptor that lets it choose against the layout width.
 */
function parseSrcset(value) {
  return value
    .split(',')
    .map((candidate) => candidate.trim())
    .filter(Boolean)
    .map((candidate) => {
      const [url, descriptor] = candidate.split(/\s+/);
      return {
        url,
        width: descriptor && /^\d+w$/.test(descriptor)
          ? Number.parseInt(descriptor, 10)
          : null,
      };
    });
}

/* The candidates wide enough for a laptop screen: 2048 px and up. */
function wideCandidates(value) {
  return parseSrcset(value).filter(
    (candidate) => candidate.width !== null && candidate.width >= 2048,
  );
}

function metaContent(document, attribute, key) {
  const meta = document.querySelector(`meta[${attribute}="${key}"]`);
  assert.ok(meta, `manca il meta ${attribute}="${key}"`);
  return normalize(meta.getAttribute('content') ?? '');
}

function accessibleName(document, element) {
  const labelledBy = normalize(element.getAttribute('aria-labelledby') ?? '');
  if (labelledBy !== '') {
    return labelledBy
      .split(/\s+/)
      .map(
        (id) =>
          document.getElementById(id) ?? element.querySelector(`[id="${id}"]`),
      )
      .filter(Boolean)
      .map((node) => normalize(node.textContent))
      .join(' ');
  }
  const ariaLabel = normalize(element.getAttribute('aria-label') ?? '');
  if (ariaLabel !== '') {
    return ariaLabel;
  }
  const text = normalize(element.textContent ?? '');
  if (text !== '') {
    return text;
  }
  return normalize(element.querySelector('img[alt]')?.getAttribute('alt') ?? '');
}

/*
 * All the text a visitor or a link checker receives: the title, the body and
 * every meta value (description, Open Graph, Twitter, image alt). Attributes
 * are read from the parsed document, so entities are already resolved.
 */
function wholeDocumentText(document) {
  const parts = [document.title, document.body.textContent];
  for (const meta of document.querySelectorAll('meta[content]')) {
    parts.push(meta.getAttribute('content'));
  }
  return normalize(parts.join(' ')).toLowerCase();
}

/*
 * The text a visitor reads in the body, with metadata out of scope. Comments
 * are not part of textContent; scripts, styles, templates and hidden nodes are
 * removed so the count reflects what is on the page.
 */
function visibleBodyText(document) {
  const body = document.body.cloneNode(true);
  for (const node of body.querySelectorAll('script, style, template, [hidden]')) {
    node.remove();
  }
  return normalize(body.textContent);
}

function occurrences(text, fact) {
  return text.split(fact).length - 1;
}

test('la pagina servita riporta i fatti stampati sulla Locandina', () => {
  const document = loadSite();
  const text = normalize(document.body.textContent);

  const date = document.querySelector('time[datetime="2026-12-06"]');
  assert.ok(date, 'manca un elemento time con la data del 6 dicembre 2026');
  assert.match(normalize(date.textContent), /^6\s+DOMENICA\s+DICEMBRE 2026$/);

  for (const fact of [
    '12:00',
    'DALLE ORE',
    'DOVE',
    'A CURA DI',
    'Turania (RI)',
    'Comitato Feste Turania',
    'Per le cantine di Turania',
    'II EDIZIONE',
  ]) {
    assert.ok(text.includes(fact), `manca il fatto stampato "${fact}"`);
  }

  assert.ok(
    text.includes(CANTINA_PARAGRAPH),
    'il paragrafo delle Cantine non è riportato alla lettera',
  );
});

test('ogni fatto compare una sola volta nel testo visibile della pagina', () => {
  const document = loadSite();
  const text = visibleBodyText(document);

  for (const fact of ['12:00', 'Turania (RI)', 'Comitato Feste Turania']) {
    assert.equal(
      occurrences(text, fact),
      1,
      `il fatto "${fact}" compare ${occurrences(text, fact)} volte, non una`,
    );
  }

  for (const label of ['DALLE ORE', 'DOVE', 'A CURA DI']) {
    assert.equal(
      occurrences(text, label),
      1,
      `l’etichetta "${label}" compare ${occurrences(text, label)} volte, non una`,
    );
  }
});

test('la prosa delle Cantine sta alla lettera dentro la regione modificabile', () => {
  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  const startMarker = 'CANTINA — INIZIO REGIONE MODIFICABILE';
  const endMarker = 'CANTINA — FINE REGIONE MODIFICABILE';
  assert.equal(html.split(startMarker).length, 2, 'manca o si ripete il segnaposto d’inizio');
  assert.equal(html.split(endMarker).length, 2, 'manca o si ripete il segnaposto di fine');

  const start = html.indexOf(startMarker) + startMarker.length;
  const end = html.indexOf(endMarker);
  assert.ok(start < end, 'la regione modificabile è vuota o rovesciata');

  const fragment = html.slice(start, end).replace(/-->/g, '').replace(/<!--/g, '');
  const { document } = parseHTML(`<!doctype html><html><body>${fragment}</body></html>`);
  const paragraphs = [...document.querySelectorAll('p')].map((node) =>
    normalize(node.textContent),
  );

  assert.equal(paragraphs.length, 2, 'la regione non contiene i due paragrafi approvati');
  assert.equal(
    normalize(paragraphs.join(' ')),
    CANTINA_PARAGRAPH,
    'i paragrafi dentro la regione non sono quelli approvati, alla lettera',
  );
});

test('il Programma confermato segue la prosa e non porta un orario', () => {
  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  const document = loadSite();

  const programme = document.querySelector(
    'section.programma[aria-labelledby="programma-title"]',
  );
  assert.ok(programme, 'manca il Programma come capitolo dopo la prosa');

  const heading = programme.querySelector('h2#programma-title');
  assert.ok(heading, 'manca il titolo PROGRAMMA con l’ancora che la sezione nomina');
  assert.equal(
    normalize(heading.textContent),
    'PROGRAMMA',
    'il titolo del Programma non è l’etichetta stampata',
  );
  assert.equal(
    document.querySelectorAll('h2').length,
    3,
    'la pagina non ha esattamente i tre titoli dei capitoli',
  );
  assert.deepEqual(
    [...document.querySelectorAll('h2')].map((node) =>
      normalize(node.textContent),
    ),
    ['LA MAPPA DEL BORGO', 'PROGRAMMA', 'MERCATINO'],
    'i titoli di secondo livello non sono le tre etichette dei capitoli',
  );

  const paragraphs = [...programme.querySelectorAll('p')].map((node) =>
    normalize(node.textContent),
  );
  assert.equal(paragraphs.length, 1, 'il Programma ha un solo paragrafo approvato');
  assert.equal(
    paragraphs[0],
    PROGRAMMA_PARAGRAPH,
    'il paragrafo del Programma non è quello approvato, alla lettera',
  );
  assert.doesNotMatch(
    paragraphs[0],
    /\d{1,2}:\d{2}/,
    'il Programma stampa un orario: la finestra del gruppo non si pubblica',
  );
  assert.equal(
    programme.querySelector('time, dt, dd'),
    null,
    'il Programma contiene un orario o una lista di fatti',
  );

  // Source order: after the approved prose's closing marker, before the
  // gallery. The Programma is the chapter after the prose.
  const endMarker = html.indexOf('CANTINA — FINE REGIONE MODIFICABILE');
  const sectionAt = html.indexOf('aria-labelledby="programma-title"');
  const galleryAt = html.indexOf('id="galleria"');
  assert.ok(endMarker !== -1, 'manca il segnaposto di fine della regione');
  assert.ok(sectionAt !== -1, 'manca la sezione del Programma');
  assert.ok(galleryAt !== -1, 'manca la galleria');
  assert.ok(endMarker < sectionAt, 'il Programma precede la fine della regione');
  assert.ok(sectionAt < galleryAt, 'il Programma non precede la galleria');
});

test('il Mercatino segue il Programma, precede la galleria e porta il paragrafo approvato', () => {
  const document = loadSite();

  const programme = document.querySelector(
    'section.programma[aria-labelledby="programma-title"]',
  );
  const market = document.querySelector(
    'section.mercatino[aria-labelledby="mercatino-title"]',
  );
  assert.ok(programme, 'manca il Programma dopo la prosa');
  assert.ok(market, 'manca il Mercatino dopo il Programma');

  const heading = market.querySelector('h2#mercatino-title');
  assert.ok(heading, 'manca il titolo MERCATINO con l’ancora che la sezione nomina');
  assert.equal(
    normalize(heading.textContent),
    'MERCATINO',
    'il titolo del Mercatino non è l’etichetta stampata',
  );

  const paragraphs = [...market.querySelectorAll('p')].map((node) =>
    normalize(node.textContent),
  );
  assert.equal(paragraphs.length, 1, 'il Mercatino ha un solo paragrafo approvato');
  assert.equal(
    paragraphs[0],
    MERCATINO_PARAGRAPH,
    'il paragrafo del Mercatino non è quello approvato, alla lettera',
  );
  assert.doesNotMatch(
    paragraphs[0],
    /\d{1,2}:\d{2}/,
    'il Mercatino stampa un orario',
  );
  assert.equal(
    market.querySelector('time, dt, dd'),
    null,
    'il Mercatino contiene un orario o una lista di fatti',
  );

  // Source order: after the Programma, before the gallery. The Mercatino is
  // the chapter after the Programma.
  const gallery = document.querySelector('.gallery');
  assert.ok(gallery, 'manca la galleria');
  const elements = [...document.querySelectorAll('*')];
  const programmeAt = elements.indexOf(programme);
  const marketAt = elements.indexOf(market);
  const galleryAt = elements.indexOf(gallery);
  assert.ok(programmeAt < marketAt, 'il Mercatino non segue il Programma');
  assert.ok(marketAt < galleryAt, 'il Mercatino non precede la galleria');
});

test('il banco del Mercatino è decorativo e nomina il mercatino', () => {
  const document = loadSite();
  const market = document.querySelector('section.mercatino');
  assert.ok(market, 'manca il Mercatino dopo il Programma');

  const plate = market.querySelector('svg.mercatino__plate');
  assert.ok(plate, 'manca il banco del Mercatino');
  assert.equal(
    plate.getAttribute('aria-hidden'),
    'true',
    'il banco non è nascosto alle tecnologie assistive',
  );
  assert.equal(
    plate.getAttribute('focusable'),
    'false',
    'il banco può ricevere il fuoco',
  );
  assert.equal(
    plate.querySelector('title, text, image, use'),
    null,
    'il banco porta un titolo, del testo, un’immagine o un riferimento',
  );
  assert.equal(
    [...plate.querySelectorAll('*')].filter(
      (node) => node.hasAttribute('href') || node.hasAttribute('xlink:href'),
    ).length,
    0,
    'il banco porta un riferimento esterno',
  );

  const figure = plate.querySelector('[data-figure]');
  assert.ok(figure, 'manca il gruppo del banco');
  assert.equal(
    figure.getAttribute('data-figure'),
    'mercatino',
    'il disegno non nomina il mercatino',
  );
  assert.ok(
    MERCATINO_PARAGRAPH.includes('mercatino'),
    'il paragrafo non nomina più il mercatino che il banco disegna',
  );

  const paragraph = market.querySelector('p');
  assert.ok(paragraph, 'manca il paragrafo del Mercatino');
  assert.equal(
    market.querySelectorAll('p').length,
    1,
    'il banco ha aggiunto un paragrafo al Mercatino',
  );
  assert.equal(
    plate.previousElementSibling,
    market.querySelector('h2'),
    'il banco non segue l’etichetta del Mercatino',
  );
  assert.equal(
    plate.nextElementSibling,
    paragraph,
    'il banco non sta fra l’etichetta e il paragrafo',
  );
});

test('il banco del Mercatino sta accanto al paragrafo: 12 rem, 22 rem e la colonna da 34 rem', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);

  const market = css.match(/(?:^|})\s*\.mercatino\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(market, 'manca la regola del Mercatino');
  assert.match(market, /display:\s*grid/, 'il Mercatino non è una griglia');
  assert.match(
    market,
    /grid-template-areas:\s*"label"\s*"stage"/,
    'il Mercatino non impagina etichetta e banco',
  );
  assert.match(
    market,
    /padding-inline:\s*var\(--chapter-pad\)/,
    'il Mercatino non usa la misura dei capitoli',
  );
  assert.match(
    market,
    /margin-block-start:\s*0/,
    'il Mercatino non apre un capitolo nuovo dopo il Programma',
  );

  /*
   * The label is the printed register of DOVE, DALLE ORE and PROGRAMMA. The
   * three chapter labels are asserted equal, so they cannot drift apart.
   */
  const mappaLabel = css.match(/(?:^|})\s*\.mappa\s+h2\s*\{([^}]*)\}/s)?.[1] ?? '';
  const label = css.match(/(?:^|})\s*\.mercatino\s+h2\s*\{([^}]*)\}/s)?.[1] ?? '';
  const programmeLabel =
    css.match(/(?:^|})\s*\.programma\s+h2\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(mappaLabel, 'manca la regola dell’etichetta MAPPA');
  assert.ok(label, 'manca la regola dell’etichetta MERCATINO');
  assert.ok(programmeLabel, 'manca la regola dell’etichetta PROGRAMMA');
  assert.equal(
    normalize(mappaLabel),
    normalize(programmeLabel),
    'l’etichetta della Mappa non ha il registro stampato del Programma',
  );
  assert.equal(
    normalize(label),
    normalize(programmeLabel),
    'l’etichetta del Mercatino non ha il registro stampato del Programma',
  );

  const plate = css.match(/(?:^|})\s*\.mercatino__plate\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(plate, 'manca la regola del banco');
  assert.match(plate, /grid-area:\s*stage/, 'il banco non impagina nella sua area');
  assert.match(plate, /justify-self:\s*end/, 'il banco non sta a destra');
  assert.match(plate, /inline-size:\s*12rem/, 'il banco del telefono non è di 12 rem');
  assert.match(
    plate,
    /aspect-ratio:\s*224 \/ 162/,
    'il banco non ha la proporzione del disegno',
  );
  assert.match(plate, /color:\s*var\(--ornament\)/, 'il banco non usa l’oro tinto');
  assert.match(plate, /fill:\s*none/, 'il banco è riempito');
  assert.match(plate, /stroke-width:\s*1\.6/, 'il banco non ha il tratto unico');
  assert.match(plate, /pointer-events:\s*none/, 'il banco intercetta il puntatore');
  assert.match(
    plate,
    /margin-block-start:\s*var\(--space-7\)/,
    'il banco del telefono non è abbassato',
  );

  const proseBase = css.match(/(?:^|})\s*\.mercatino\s*>\s*p\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(proseBase, 'manca la regola del paragrafo del Mercatino');
  assert.match(
    proseBase,
    /text-shadow:\s*0 0 2px var\(--surface\)/,
    'il paragrafo non ha l’alone crema sul telefono',
  );
  assert.match(
    proseBase,
    /font-family:\s*var\(--serif\)/,
    'il paragrafo del Mercatino non porta il serif della prosa',
  );
  assert.match(
    proseBase,
    /font-size:\s*var\(--step-1\)/,
    'il paragrafo del Mercatino non ha il corpo della prosa',
  );

  const desktop = desktopComposition(css);
  assert.match(
    desktop,
    /\.mercatino\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*34rem\)\s*minmax\(0,\s*1fr\)/s,
    'la colonna del paragrafo non è di 34 rem',
  );
  assert.match(
    desktop,
    /\.mercatino\s*>\s*p\s*\{[^}]*grid-area:\s*text/s,
    'il paragrafo desktop non sta nella colonna del testo',
  );
  assert.match(
    desktop,
    /\.mercatino__plate\s*\{[^}]*inline-size:\s*22rem/s,
    'il banco desktop non è di 22 rem',
  );
  assert.match(
    desktop,
    /\.mercatino__plate\s*\{[^}]*justify-self:\s*end/s,
    'il banco desktop non sta a destra',
  );
  assert.doesNotMatch(
    desktop,
    /\.mercatino__plate\s*\{[^}]*max-inline-size:\s*none/s,
    'il banco è liberato dalla sua traccia senza doverci stare',
  );
  assert.match(
    desktop,
    /\.mercatino__plate\s*\{[^}]*margin-block-start:\s*0/s,
    'il banco desktop resta abbassato',
  );
  const desktopProse = desktop.match(/\.mercatino > p\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(desktopProse, 'manca la regola desktop del paragrafo del Mercatino');
  assert.doesNotMatch(
    desktopProse,
    /text-shadow/,
    'il paragrafo desktop azzera le due passate crema',
  );
});

test('il Mercatino si stampa dopo il Programma: etichetta, banco, prosa', () => {
  const css = stripCssComments(servedStylesheet());

  const label = ruleBodyFor(css, '.chapter.mercatino > h2');
  assert.ok(label, 'manca il movimento dell’etichetta del Mercatino');
  assert.match(
    label,
    /animation:\s*ink-in\b/,
    'l’etichetta del Mercatino non si inchiostra',
  );
  assert.match(
    label,
    /animation-timeline:\s*view\(\)/,
    'l’etichetta del Mercatino non segue lo scorrimento',
  );

  const plate = ruleBodyFor(css, '.chapter.mercatino > .mercatino__plate');
  assert.ok(plate, 'manca il movimento del banco');
  assert.match(plate, /animation:\s*ink-in\b/, 'il banco non si inchiostra');
  assert.match(
    plate,
    /animation-timeline:\s*view\(\)/,
    'il banco non segue lo scorrimento',
  );

  const prose = ruleBodyFor(css, '.chapter.mercatino > p');
  assert.ok(prose, 'manca il movimento del paragrafo del Mercatino');
  assert.match(
    prose,
    /animation:\s*section-rise\b/,
    'il paragrafo del Mercatino non sale come la prosa',
  );
  assert.match(
    prose,
    /animation-timeline:\s*view\(\)/,
    'il paragrafo del Mercatino non segue lo scorrimento',
  );

  assert.ok(
    rangeStart(label) < rangeStart(plate) && rangeStart(plate) < rangeStart(prose),
    'il Mercatino non si stampa etichetta, banco, prosa',
  );

  // The chapter adds no word to the motion vocabulary: no keyframe is named
  // after it, and it borrows the two the page already has.
  assert.equal(
    atRuleBlocks(css, '@keyframes\\s+[\\w-]*mercatino[\\w-]*\\s*\\{').length,
    0,
    'il Mercatino aggiunge una sequenza di movimento propria',
  );
});

test('il fregio dei Menestrelli è decorativo e nomina i quattro strumenti', () => {
  const document = loadSite();
  const programme = document.querySelector('section.programma');
  assert.ok(programme, 'manca il Programma dopo la prosa');

  const plate = programme.querySelector('svg.programma__plate');
  assert.ok(plate, 'manca il fregio del Programma');
  assert.equal(
    plate.getAttribute('aria-hidden'),
    'true',
    'il fregio non è nascosto alle tecnologie assistive',
  );
  assert.equal(
    plate.getAttribute('focusable'),
    'false',
    'il fregio può ricevere il fuoco',
  );
  assert.equal(
    plate.querySelector('title, text, image, use'),
    null,
    'il fregio porta un titolo, del testo, un’immagine o un riferimento',
  );
  assert.equal(
    [...plate.querySelectorAll('*')].filter(
      (node) => node.hasAttribute('href') || node.hasAttribute('xlink:href'),
    ).length,
    0,
    'il fregio porta un riferimento esterno',
  );

  const instruments = [...plate.querySelectorAll('[data-instrument]')]
    .map((node) => node.getAttribute('data-instrument'))
    .sort();
  assert.deepEqual(
    instruments,
    ['chitarra', 'fisarmonica', 'organetto', 'tamburo'],
    'il fregio non nomina esattamente i quattro strumenti del paragrafo',
  );
  for (const instrument of instruments) {
    assert.ok(
      PROGRAMMA_PARAGRAPH.includes(instrument),
      `il fregio nomina uno strumento che il paragrafo non nomina: ${instrument}`,
    );
  }

  const paragraph = programme.querySelector('p');
  assert.ok(paragraph, 'manca il paragrafo del Programma');
  assert.equal(
    programme.querySelectorAll('p').length,
    1,
    'il fregio ha aggiunto un paragrafo al Programma',
  );
  assert.equal(
    plate.nextElementSibling,
    paragraph,
    'il fregio non sta fra l’etichetta e il paragrafo',
  );
});

test('il fregio del Programma sta accanto al paragrafo e si sovrappone', () => {
  const css = stripCssComments(servedStylesheet());
  const base = css.match(/(?:^|})\s*\.programma\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(base, 'manca la regola del Programma');
  assert.match(base, /display:\s*grid/, 'il Programma non è una griglia');
  assert.match(
    base,
    /grid-template-areas:\s*"label"\s*"stage"/,
    'il Programma non impagina etichetta e fregio',
  );

  const plate = css.match(/(?:^|})\s*\.programma__plate\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(plate, 'manca la regola del fregio');
  assert.match(plate, /inline-size:\s*14rem/, 'il fregio non ha la misura del telefono');
  assert.match(plate, /color:\s*var\(--ornament\)/, 'il fregio non usa l’oro tinto');
  assert.match(plate, /stroke-width:\s*1\.6/, 'il fregio non ha il tratto unico');
  assert.match(plate, /pointer-events:\s*none/, 'il fregio intercetta il puntatore');
  assert.match(
    plate,
    /margin-block-start:\s*var\(--space-7\)/,
    'il fregio del telefono non è abbassato',
  );

  const proseBase = css.match(/(?:^|})\s*\.programma > p\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(proseBase, 'manca la regola del paragrafo del Programma');
  assert.match(
    proseBase,
    /text-shadow:\s*0 0 2px var\(--surface\)/,
    'il paragrafo non ha l’alone crema sul telefono',
  );
  assert.match(
    proseBase,
    /font-family:\s*var\(--serif\)/,
    'il paragrafo del Programma non porta il serif della prosa',
  );
  assert.match(
    proseBase,
    /font-size:\s*var\(--step-1\)/,
    'il paragrafo del Programma non ha il corpo della prosa',
  );

  const desktop = desktopComposition(css);
  assert.match(
    desktop,
    /\.programma\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*34rem\)\s*minmax\(0,\s*1fr\)/s,
    'la colonna del paragrafo non è di 34 rem',
  );
  assert.match(
    desktop,
    /\.programma__plate\s*\{[^}]*inline-size:\s*34rem/s,
    'il fregio desktop non è di 34 rem',
  );
  assert.match(
    desktop,
    /\.programma__plate\s*\{[^}]*justify-self:\s*end/s,
    'il fregio non è allineato a destra',
  );
  assert.match(
    desktop,
    /\.programma__plate\s*\{[^}]*max-inline-size:\s*none/s,
    'il fregio non può eccedere la propria traccia per sovrapporsi',
  );
  assert.match(
    desktop,
    /\.programma__plate\s*\{[^}]*margin-block-start:\s*0/s,
    'il fregio desktop resta abbassato',
  );
  const desktopProse = desktop.match(/\.programma > p\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(desktopProse, 'manca la regola desktop del paragrafo del Programma');
  assert.doesNotMatch(
    desktopProse,
    /text-shadow/,
    'il paragrafo desktop azzera l’ombra che eredita dalla pagina',
  );
});

test('il calice della prosa è decorativo e apre il capitolo della prosa', () => {
  const document = loadSite();
  const prose = document.querySelector('.cantina');
  assert.ok(prose, 'manca la prosa delle Cantine');

  const opening = prose.querySelector('.apertura');
  assert.ok(opening, 'manca il capitolo della prosa');
  const paragraphs = opening.querySelectorAll('.apertura__prose > p');
  assert.equal(
    paragraphs.length,
    2,
    'il capitolo non tiene i due paragrafi approvati',
  );

  const plate = opening.querySelector('svg.cantina__plate');
  assert.ok(plate, 'manca il calice della prosa');
  assert.equal(
    plate.parentElement,
    opening,
    'il calice non è il disegno del capitolo della prosa',
  );
  assert.equal(
    plate.nextElementSibling,
    opening.querySelector('.apertura__prose'),
    'il calice non precede la prosa del capitolo',
  );
  assert.equal(
    plate.getAttribute('aria-hidden'),
    'true',
    'il calice non è nascosto alle tecnologie assistive',
  );
  assert.equal(
    plate.getAttribute('focusable'),
    'false',
    'il calice può ricevere il fuoco',
  );
  assert.equal(
    plate.querySelector('title, text, image, use'),
    null,
    'il calice porta un titolo, del testo, un’immagine o un riferimento',
  );
  assert.equal(
    [...plate.querySelectorAll('*')].filter(
      (node) => node.hasAttribute('href') || node.hasAttribute('xlink:href'),
    ).length,
    0,
    'il calice porta un riferimento esterno',
  );

  const figure = plate.querySelector('[data-figure]');
  assert.ok(figure, 'manca il gruppo del calice');
  assert.equal(
    figure.getAttribute('data-figure'),
    'calice',
    'il disegno non nomina il calice',
  );
  assert.ok(
    CANTINA_PARAGRAPH.includes('vino'),
    'il paragrafo non nomina più il vino che il calice disegna',
  );
});

test('il calice è il secondo disegno, alla stessa altezza del fregio', () => {
  const css = stripCssComments(servedStylesheet());

  const opening = css.match(/(?:^|})\s*\.apertura\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(opening, 'manca la regola del capitolo della prosa');
  assert.match(opening, /display:\s*grid/, 'il capitolo non è una griglia');
  assert.match(
    opening,
    /grid-template-areas:\s*"stage"/,
    'il capitolo non impagina il disegno',
  );

  const prose = css.match(/(?:^|})\s*\.apertura__prose\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(prose, 'manca la regola della prosa del capitolo');
  assert.match(prose, /position:\s*relative/, 'la prosa non sta sopra il calice');
  assert.match(prose, /z-index:\s*1/, 'la prosa non sta sopra il calice');

  const halo =
    css.match(/(?:^|})\s*\.apertura__prose\s*>\s*p\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(halo, 'manca la regola dei paragrafi della prosa');
  assert.match(
    halo,
    /text-shadow:\s*0 0 2px var\(--surface\)/,
    'la prosa non ha l’alone crema sul calice',
  );

  const plate = css.match(/(?:^|})\s*\.cantina__plate\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(plate, 'manca la regola del calice');
  assert.match(plate, /grid-area:\s*stage/, 'il calice non impagina nella sua area');
  assert.match(plate, /justify-self:\s*end/, 'il calice non sta a destra');
  assert.match(
    plate,
    /inline-size:\s*calc\(14rem \* 376 \/ 358 \* 120 \/ 149\)/,
    'il calice del telefono non ha l’altezza del fregio del Programma',
  );
  assert.match(
    plate,
    /aspect-ratio:\s*120 \/ 149/,
    'il calice non ha la proporzione del disegno',
  );
  assert.match(plate, /color:\s*var\(--ornament\)/, 'il calice non usa l’oro tinto');
  assert.match(plate, /fill:\s*none/, 'il calice è riempito');
  assert.match(plate, /stroke-width:\s*1\.6/, 'il calice non ha il tratto unico');
  assert.match(plate, /pointer-events:\s*none/, 'il calice intercetta il puntatore');
  assert.match(
    plate,
    /margin-block-start:\s*var\(--space-7\)/,
    'il calice del telefono non è abbassato',
  );

  const desktop = desktopComposition(css);
  assert.match(
    desktop,
    /\.apertura\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*34rem\)\s*minmax\(0,\s*1fr\)/s,
    'la colonna della prosa non è di 34 rem',
  );
  assert.match(
    desktop,
    /\.apertura__prose\s*\{[^}]*grid-area:\s*text/s,
    'la prosa desktop non sta nella colonna del testo',
  );
  assert.match(
    desktop,
    /\.cantina__plate\s*\{[^}]*inline-size:\s*calc\(34rem \* 376 \/ 358 \* 120 \/ 149\)/s,
    'il calice desktop non ha l’altezza del fregio del Programma',
  );
  assert.match(
    desktop,
    /\.cantina__plate\s*\{[^}]*justify-self:\s*end/s,
    'il calice desktop non sta a destra',
  );
  assert.match(
    desktop,
    /\.cantina__plate\s*\{[^}]*max-inline-size:\s*none/s,
    'il calice non può eccedere la propria traccia per sovrapporsi',
  );
  assert.match(
    desktop,
    /\.cantina__plate\s*\{[^}]*margin-block-start:\s*0/s,
    'il calice desktop resta abbassato',
  );
});

test('il calice si inchiostra per primo e condivide l’idioma dei tre disegni', () => {
  const css = stripCssComments(servedStylesheet());

  const motion =
    css.match(/\.apertura\s*>\s*\.cantina__plate\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(motion, 'manca il movimento del calice');
  assert.match(motion, /animation:\s*ink-in\b/, 'il calice non si inchiostra');
  assert.match(
    motion,
    /animation-timeline:\s*view\(\)/,
    'il calice non segue lo scorrimento',
  );

  const first =
    css.match(/\.apertura__prose\s*>\s*p:nth-of-type\(1\)\s*\{([^}]*)\}/s)?.[1] ??
    '';
  assert.ok(first, 'manca il movimento del primo paragrafo');
  assert.ok(
    rangeStart(motion) < rangeStart(first),
    'la prosa sale prima del suo disegno',
  );

  for (const [name, selector] of [
    ['il fregio del Programma', '\\.programma__plate'],
    ['il calice della prosa', '\\.cantina__plate'],
    ['il banco del Mercatino', '\\.mercatino__plate'],
  ]) {
    const body =
      css.match(new RegExp(`(?:^|})\\s*${selector}\\s*\\{([^}]*)\\}`, 's'))?.[1] ??
      '';
    assert.ok(body, `manca la regola: ${name}`);
    assert.match(body, /color:\s*var\(--ornament\)/, `${name} non usa l’oro tinto`);
    assert.match(body, /fill:\s*none/, `${name} è riempito`);
    assert.match(body, /stroke-width:\s*1\.6/, `${name} non ha il tratto unico`);
    assert.match(
      body,
      /stroke-linecap:\s*round/,
      `${name} non ha il tratto arrotondato`,
    );
    assert.match(body, /pointer-events:\s*none/, `${name} intercetta il puntatore`);
  }
});

test('l’etichetta del Programma ha il registro stampato delle etichette', () => {
  const css = stripCssComments(servedStylesheet());

  // The heading is a printed label like DOVE and DALLE ORE, not a serif
  // headline: sans, the small step, bold, wide tracking, muted ink. Inside
  // .cantina it would otherwise inherit the prose's serif and its reading step.
  const label = css.match(/\.programma\s+h2\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(label, 'manca la regola dell’etichetta PROGRAMMA');
  for (const [declaration, why] of [
    [/font-family\s*:\s*var\(--sans\)/, 'l’etichetta non è in sans'],
    [/font-size\s*:\s*var\(--step--1\)/, 'l’etichetta non usa il passo piccolo'],
    [/font-weight\s*:\s*700/, 'l’etichetta non è in grassetto'],
    [/letter-spacing\s*:\s*0\.16em/, 'l’etichetta non ha la spaziatura delle altre etichette'],
    [/color\s*:\s*var\(--ink-muted\)/, 'l’etichetta non è in inchiostro attenuato'],
  ]) {
    assert.match(label, declaration, why);
  }

});

test('le literal della data concordano con l’attributo datetime', () => {
  const document = loadSite();
  const time = document.querySelector('time[datetime]');
  assert.ok(time, 'manca un elemento time con un attributo datetime');

  const iso = time.getAttribute('datetime');
  assert.match(
    iso,
    /^\d{4}-\d{2}-\d{2}$/,
    `datetime non è una data ISO: ${iso}`,
  );
  const date = new Date(`${iso}T00:00:00Z`);

  // Recompute the date independently of the page with the same locale the
  // printed date uses; the literals must not drift away from datetime.
  const weekday = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    timeZone: 'UTC',
  })
    .format(date)
    .toUpperCase();
  const month = new Intl.DateTimeFormat('it-IT', {
    month: 'long',
    timeZone: 'UTC',
  })
    .format(date)
    .toUpperCase();
  const day = String(date.getUTCDate());
  const year = String(date.getUTCFullYear());

  assert.equal(
    normalize(time.textContent),
    `${day} ${weekday} ${month} ${year}`,
    'giorno, giorno della settimana, mese o anno non concordano con datetime',
  );
});

/*
 * The printed date is one lockup: the weekday above the numeral at display
 * scale on a phone, on one line from 64 rem, with the time under DALLE ORE.
 * The DOM keeps the printed order (day, weekday, month) so the time element
 * reads as one date. The exactly-once test proves the time has no second home.
 */
test('la data è un lockup orizzontale allineato a sinistra con un solo luogo per l’orario', () => {
  const document = loadSite();
  const page = document.querySelector('main.page');
  assert.ok(page, 'manca la pagina');

  const date = page.querySelector('section.date');
  assert.ok(date, 'manca il blocco della data');
  assert.equal(
    date.parentElement,
    page,
    'la data non è un blocco della pagina',
  );

  const lockup = date.querySelector('time.date-lockup[datetime="2026-12-06"]');
  assert.ok(lockup, 'il lockup non è un <time> con datetime="2026-12-06"');

  // The markup keeps the printed order; the grid areas, not the DOM, put the
  // weekday above the numeral on a phone and on one line from 64 rem.
  const parts = [...lockup.children];
  assert.deepEqual(
    parts.map((node) => node.getAttribute('class')),
    ['date-day', 'date-weekday', 'date-month'],
    'l’ordine del DOM non è giorno, giorno della settimana, mese',
  );
  assert.deepEqual(
    parts.map((node) => normalize(node.textContent)),
    ['6', 'DOMENICA', 'DICEMBRE 2026'],
    'le parti del lockup non sono quelle stampate',
  );

  // One visible home for the time: the DALLE ORE label and its clock value
  // sit in the date block, directly under the lockup.
  const timeHome = date.querySelector('dl.date-time');
  assert.ok(timeHome, 'manca il luogo dell’orario nella data');
  assert.equal(
    lockup.nextElementSibling,
    timeHome,
    'l’orario non segue il lockup della data',
  );
  const label = [...timeHome.querySelectorAll('dt')].find(
    (node) => normalize(node.textContent) === 'DALLE ORE',
  );
  assert.ok(label, 'manca DALLE ORE sotto la data');
  assert.match(
    normalize(label.nextElementSibling?.textContent ?? ''),
    /^\d{2}:\d{2}$/,
    'il valore sotto DALLE ORE non è un orario',
  );

});

/*
 * The date is a band on cream between two gold hairlines. It runs edge to edge
 * and pads its content back onto the shell. It is no longer a dark surface:
 * the closing band is the page's only strong one. The rules are the print's,
 * not a panel's edge, so the band carries hairlines but still no shadow and no
 * radius.
 */
test('la data è una banda a tutta larghezza fra due filetti d’oro', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);
  const layout = layerBlock(css, 'layout');
  const components = layerBlock(css, 'components');

  const date = layout.match(/\.date\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(date, 'manca la regola della data');
  assert.match(
    date,
    /padding-inline:\s*var\(--shell-pad\)/,
    'la data non riporta il contenuto sulla shell della pagina',
  );
  assert.match(
    date,
    /min-inline-size:\s*0\s*;/,
    'la data non può restringersi e spinge la pagina di lato al 200% di zoom',
  );
  assert.doesNotMatch(
    date,
    /\d(?:vw|vmin|vmax)\b/,
    'la data si dimensiona con il viewport e può scorrere in orizzontale',
  );

  // A band, not a dark field: ruled top and bottom, on the page's cream.
  const dateComponent =
    components.match(/\.date\s*\{([^{}]*display:\s*grid[^{}]*)\}/s)?.[1] ?? '';
  assert.match(
    dateComponent,
    /display:\s*grid\s*;/,
    'la data non è una griglia che può distribuire il proprio interno',
  );
  assert.match(
    dateComponent,
    /border-block:\s*1px solid var\(--rule\)/,
    'la data non è una banda fra due filetti d’oro',
  );
  for (const [, block] of css.matchAll(/\.date\s*\{([^}]*)\}/gs)) {
    assert.doesNotMatch(
      block,
      /background:\s*var\(--strong\)/,
      'la data è ancora una superficie forte',
    );
    assert.doesNotMatch(
      block,
      /\bbox-shadow\s*:/,
      'la data proietta un’ombra: è un pannello',
    );
    assert.doesNotMatch(
      block,
      /\bborder-radius\s*:/,
      'la data ha angoli arrotondati: è un pannello',
    );
  }

  // The label and the clock are one row by construction, not by the grid's
  // implicit placement. `grid-auto-flow: column` is the one part of the
  // construction an engine can ignore while the rest of the page still
  // renders; when it does, row flow drops 12:00 under DALLE ORE (the iPhone
  // 12 mini report). The browser-level check is the review harness; this
  // assertion keeps the fragile construct from coming back.
  const timeComponent =
    components.match(/\.date-time\s*\{([^{}]*)\}/s)?.[1] ?? '';
  assert.match(
    timeComponent,
    /display:\s*flex\s*;/,
    'l’orario non è una riga esplicita: «DALLE ORE» e l’ora possono separarsi',
  );
  assert.doesNotMatch(
    components,
    /\.date-time\s*\{[^}]*grid-auto-flow/s,
    'l’orario torna a dipendere dal flusso implicito della griglia',
  );

  // At 200% text zoom the band's words wrap inside it and never push the page
  // sideways.
  assert.match(
    components,
    /\.date-lockup\s*>\s*\*,\s*\.date-time\s*>\s*\*\s*\{[^}]*max-inline-size:\s*100%/s,
    'le parole della data non sono limitate alla larghezza della banda',
  );
  assert.match(
    components,
    /\.date-lockup\s*>\s*\*,\s*\.date-time\s*>\s*\*\s*\{[^}]*overflow-wrap:\s*anywhere/s,
    'le parole della data non possono andare a capo dentro la banda',
  );
});

test('la pagina spedita è solo index.html e non contiene sintassi di template', () => {
  const pages = shippedFiles().filter((file) => file.endsWith('.html'));
  assert.deepEqual(
    pages,
    ['index.html'],
    `il sito spedisce più di una pagina HTML: ${pages.join(', ')}`,
  );

  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  assert.doesNotMatch(
    html,
    /\{\{|\{%|\{#/,
    'la pagina contiene sintassi di template non risolta',
  );
});

test('il link alla mappa porta a Turania (RI) e si apre in un nuovo contesto sicuro', () => {
  const document = loadSite();
  const link = [...document.querySelectorAll('a[href]')].find((anchor) =>
    anchor.getAttribute('href').includes('google.com/maps'),
  );

  assert.ok(link, 'manca il link fuori sede alla mappa');

  const url = new URL(link.getAttribute('href'));
  assert.equal(
    decodeURIComponent(url.searchParams.get('query') ?? ''),
    'Turania (RI)',
    'la ricerca sulla mappa non punta a Turania (RI)',
  );

  // The destination is the place; the link text need not repeat it, because
  // the place is stated once under DOVE.
  assert.match(
    normalize(link.textContent),
    /mappa/i,
    'il link non dice che apre la mappa',
  );
  assert.equal(link.getAttribute('target'), '_blank');

  const rel = (link.getAttribute('rel') ?? '').split(/\s+/);
  assert.ok(rel.includes('noopener'), 'il link alla mappa non ha rel="noopener"');
  assert.ok(rel.includes('noreferrer'), 'il link alla mappa non ha rel="noreferrer"');
});

test('la Locandina si scarica da un solo link nella banda che chiude la pagina', () => {
  const document = loadSite();
  const band = document.querySelector('footer.band');
  assert.ok(band, 'manca la banda bordeaux che chiude la pagina');

  const downloads = [...document.querySelectorAll('a[download]')];
  assert.equal(
    downloads.length,
    1,
    'la pagina deve offrire un solo link per scaricare la Locandina',
  );

  const link = downloads[0];
  assert.ok(
    band.contains(link),
    'il link della Locandina non è dentro la banda che chiude la pagina',
  );

  const name = accessibleName(document, link);
  assert.match(
    name,
    /Scarica la Locandina/i,
    'il link non dice che scarica la Locandina',
  );

  assert.notEqual(
    link.getAttribute('download'),
    null,
    'il link della Locandina non ha l’attributo download',
  );
  const href = link.getAttribute('href');
  assert.ok(href, 'il link della Locandina non ha un href');

  const { file, url } = siteFileFor(href);
  const extension = extname(decodeURIComponent(url.pathname)).toLowerCase();
  const expectedType = IMAGE_TYPE_BY_EXTENSION.get(extension);
  assert.ok(expectedType, `il download non è un’immagine web: ${extension}`);
  assert.equal(
    link.getAttribute('type'),
    expectedType,
    'il tipo dichiarato dal link non corrisponde all’estensione del file',
  );

  const bytes = readFileSync(file);
  assert.ok(bytes.length > 0, 'il file scaricabile è vuoto');

  const image = jpegFrame(bytes);
  assert.ok(
    image.width >= 800 && image.height >= 800,
    `il download è troppo piccolo per essere leggibile: ${image.width}×${image.height}`,
  );
  assert.notEqual(
    image.components,
    4,
    'il download è un’immagine CMYK, non una copia RGB per il web',
  );

  /*
   * The label duplicated the link and hid one copy by composition. The spread
   * has one anchor in a band present at every width, so no rule that styles
   * the band or its actions may hide them. A utility that hides something
   * else on the page is not this contract's business.
   */
  const css = stripCssComments(servedStylesheet());
  const bandSelectors =
    /(?:\.band\b|\.band__|\.facts\b|\.map-link\b|\.locandina-download\b|\.action\b|\.action__|a\[download\])/;
  const hiding = /\b(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!bandSelectors.test(selector)) {
      continue;
    }
    assert.doesNotMatch(
      body,
      hiding,
      `il foglio di stile nasconde la banda o le sue azioni: ${normalize(selector)}`,
    );
  }
});

test('il sito non distribuisce PDF, file CMYK o master di stampa', () => {
  const files = shippedFiles();

  for (const name of files) {
    const base = name.split('/').pop().toLowerCase();
    assert.ok(!base.endsWith('.pdf'), `il sito contiene un PDF: ${name}`);
    assert.ok(!base.includes('cmyk'), `il sito contiene un file CMYK: ${name}`);
    assert.ok(
      !/(svino_a3|print[-_]?ready|(?:^|[-_.])master(?:[-_.]|$))/.test(base),
      `il sito contiene un master di stampa: ${name}`,
    );
  }
});

test('il titolo del documento e i link sono leggibili', () => {
  const document = loadSite();

  const title = normalize(document.title);
  assert.ok(title.includes('sVino'), 'il titolo non nomina sVino');
  assert.ok(title.includes('Turania (RI)'), 'il titolo non nomina il luogo');

  for (const link of document.querySelectorAll('a[href]')) {
    const name = accessibleName(document, link);
    assert.ok(
      name.length > 0,
      `un link senza testo discernibile punta a ${link.getAttribute('href')}`,
    );
  }
});

test('la pagina ha titolo, descrizione e indirizzo canonico in italiano', () => {
  const document = loadSite();
  const facts = ['sVino', 'II EDIZIONE', '6 dicembre 2026', 'Turania (RI)'];

  const title = normalize(document.title);
  for (const fact of facts) {
    assert.ok(title.includes(fact), `il titolo non nomina "${fact}"`);
  }

  const description = metaContent(document, 'name', 'description');
  for (const fact of facts) {
    assert.ok(
      description.includes(fact),
      `la descrizione non nomina "${fact}"`,
    );
  }

  const canonical = document.querySelector('link[rel="canonical"]');
  assert.ok(canonical, 'manca il link canonico');
  assert.equal(canonical.getAttribute('href'), `${SITE_ORIGIN}/`);
});

test('la pagina rifiuta lo zoom del pizzico su tutto il documento', () => {
  const document = loadSite();
  const viewport = metaContent(document, 'name', 'viewport');

  assert.match(
    viewport,
    /width=device-width/,
    'il viewport non segue la larghezza dello schermo',
  );
  assert.match(viewport, /initial-scale=1/, 'il viewport non parte dalla scala intera');
  assert.match(
    viewport,
    /user-scalable=no/,
    'un pizzico può ancora allargare la pagina',
  );
  assert.match(
    viewport,
    /maximum-scale=1/,
    'la scala massima lascia spazio al pizzico',
  );
});

test('robots.txt e sitemap.xml sono pubblicati e coerenti con l’URL canonico', () => {
  const robots = readFileSync(join(SITE, 'robots.txt'), 'utf8');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Sitemap: https:\/\/svino-turania\.github\.io\/sitemap\.xml$/m);

  const sitemap = readFileSync(join(SITE, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<loc>https:\/\/svino-turania\.github\.io\/<\/loc>/);
  assert.equal((sitemap.match(/<url>/g) ?? []).length, 1);
});

test('la pagina fornisce anteprime Open Graph e Twitter con l’immagine quadrata', () => {
  const document = loadSite();
  const title = normalize(document.title);
  const description = metaContent(document, 'name', 'description');
  const canonical = document
    .querySelector('link[rel="canonical"]')
    .getAttribute('href');

  assert.equal(metaContent(document, 'property', 'og:type'), 'website');
  assert.equal(metaContent(document, 'property', 'og:site_name'), 'sVino');
  assert.equal(metaContent(document, 'property', 'og:title'), title);
  assert.equal(
    metaContent(document, 'property', 'og:description'),
    description,
  );
  assert.equal(metaContent(document, 'property', 'og:url'), canonical);
  assert.equal(metaContent(document, 'property', 'og:locale'), 'it_IT');

  const image = metaContent(document, 'property', 'og:image');
  const imageUrl = new URL(image);
  assert.equal(
    imageUrl.origin,
    SITE_ORIGIN,
    'l’immagine di anteprima non è servita dallo stesso sito',
  );
  assert.equal(imageUrl.protocol, 'https:');
  assert.equal(imageUrl.search, '');
  assert.equal(imageUrl.hash, '');

  const imageFile = join(SITE, decodeURIComponent(imageUrl.pathname));
  assert.ok(
    existsSync(imageFile),
    `l’immagine di anteprima non esiste nel sito: ${imageUrl.pathname}`,
  );
  assert.deepEqual(
    jpegSize(imageFile),
    { width: 1080, height: 1080 },
    'l’anteprima non è quadrata 1080×1080',
  );

  assert.equal(metaContent(document, 'property', 'og:image:type'), 'image/jpeg');
  assert.equal(metaContent(document, 'property', 'og:image:width'), '1080');
  assert.equal(metaContent(document, 'property', 'og:image:height'), '1080');
  const imageAlt = metaContent(document, 'property', 'og:image:alt');
  assert.match(imageAlt, /sVino/);
  assert.match(imageAlt, /Turania \(RI\)/);

  assert.equal(
    metaContent(document, 'name', 'twitter:card'),
    'summary',
  );
  assert.equal(metaContent(document, 'name', 'twitter:title'), title);
  assert.equal(
    metaContent(document, 'name', 'twitter:description'),
    description,
  );
  assert.equal(metaContent(document, 'name', 'twitter:image'), image);
});

test('la home page dichiara il nome del sito con WebSite structured data', () => {
  const document = loadSite();
  const canonical = document
    .querySelector('link[rel="canonical"]')
    .getAttribute('href');

  const blocks = [...document.querySelectorAll('script[type="application/ld+json"]')];
  assert.ok(blocks.length > 0, 'manca un blocco application/ld+json');

  const schemas = blocks.map((block) => {
    try {
      return JSON.parse(block.textContent);
    } catch (error) {
      assert.fail(`il blocco JSON-LD non è JSON valido: ${error.message}`);
    }
  });
  const website = schemas.find((schema) => schema['@type'] === 'WebSite');
  assert.ok(website, 'manca il WebSite structured data: Google ripiega sull’host');

  assert.equal(
    website.name,
    'sVino',
    'il nome del sito non è quello che il Comitato usa',
  );
  assert.equal(
    website.url,
    canonical,
    'l’URL del WebSite non è la home page canonica',
  );
  assert.equal(
    website['@context'],
    'https://schema.org',
    'il WebSite structured data non usa il vocabolario schema.org',
  );
});

test('la home page annuncia l’evento con Event structured data', () => {
  const document = loadSite();
  const canonical = document
    .querySelector('link[rel="canonical"]')
    .getAttribute('href');

  const blocks = [...document.querySelectorAll('script[type="application/ld+json"]')];
  const schemas = blocks.map((block) => JSON.parse(block.textContent));
  const event = schemas.find((schema) => schema['@type'] === 'Event');
  assert.ok(
    event,
    'manca l’Event structured data: Google non sa che la pagina annuncia un evento',
  );

  assert.equal(event['@context'], 'https://schema.org');
  assert.equal(event.name, 'sVino — II EDIZIONE');
  assert.equal(
    event.startDate,
    '2026-12-06T12:00:00+01:00',
    'la data dell’Event non concorda con il <time> della pagina',
  );
  assert.equal(event.url, canonical);
  assert.equal(event.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(
    event.eventAttendanceMode,
    'https://schema.org/OfflineEventAttendanceMode',
  );

  assert.equal(event.location['@type'], 'Place');
  assert.equal(event.location.name, 'Piazza Umberto I');
  assert.equal(event.location.address['@type'], 'PostalAddress');
  assert.equal(event.location.address.streetAddress, 'Piazza Umberto I');
  assert.equal(event.location.address.addressLocality, 'Turania');
  assert.equal(event.location.address.addressRegion, 'RI');
  assert.equal(event.location.address.postalCode, '02020');
  assert.equal(event.location.address.addressCountry, 'IT');

  assert.equal(event.organizer.name, 'Comitato Feste Turania');
  assert.equal(event.performer.name, 'I Menestrelli del Cicolano');

  assert.equal(
    event.offers,
    undefined,
    'l’Event dichiara un prezzo che il Comitato non ha deciso',
  );
  assert.equal(
    event.endDate,
    undefined,
    'l’Event pubblica un orario di fine che la pagina non pubblica',
  );

  const imageUrl = new URL(event.image);
  assert.equal(imageUrl.origin, SITE_ORIGIN);
  assert.ok(
    existsSync(join(SITE, decodeURIComponent(imageUrl.pathname))),
    `l’immagine dell’Event non esiste nel sito: ${imageUrl.pathname}`,
  );
});

test('la pagina dichiara un’icona in un formato che Google rende, un’icona touch e il colore del tema della palette', () => {
  const document = loadSite();

  // Google Search lists BMP, GIF, ICO, PNG, JPEG, PPM and TIFF as favicon
  // formats; SVG is not among them, so the declared icon must be a raster.
  const googleFaviconTypes = new Set([
    'image/bmp',
    'image/gif',
    'image/vnd.microsoft.icon',
    'image/x-icon',
    'image/png',
    'image/jpeg',
    'image/pjpeg',
    'image/x-portable-pixmap',
    'image/tiff',
  ]);
  const icons = [...document.querySelectorAll('link[rel="icon"]')];
  assert.equal(
    icons.length,
    1,
    `la pagina dichiara ${icons.length} icone: Google ne usa una per host`,
  );
  const icon = icons[0];
  assert.ok(
    googleFaviconTypes.has((icon.getAttribute('type') ?? '').toLowerCase()),
    `l’icona dichiarata non è in un formato che Google rende: ${icon.getAttribute('type')}`,
  );
  const iconUrl = sameOriginUrl(icon.getAttribute('href'));
  assert.match(iconUrl.pathname, /\.png$/i, 'l’icona dichiarata non è un PNG');
  assert.equal(
    icon.getAttribute('sizes'),
    '256x256',
    'l’icona dichiarata non dichiara la sua dimensione',
  );

  const iconBytes = readFileSync(siteFileFor(icon.getAttribute('href')).file);
  const frame = pngFrame(iconBytes);
  assert.equal(frame.width, 256, 'l’icona dichiarata non è larga 256 px');
  assert.equal(frame.height, 256, 'l’icona dichiarata non è alta 256 px');

  const touch = document.querySelector('link[rel="apple-touch-icon"]');
  assert.ok(touch, 'manca il link rel="apple-touch-icon"');
  const touchUrl = sameOriginUrl(touch.getAttribute('href'));
  assert.match(touchUrl.pathname, /\.png$/i, 'l’icona touch non è un PNG');

  const theme = document.querySelector('meta[name="theme-color"]');
  assert.ok(theme, 'manca il meta theme-color');
  assert.equal(
    normalize(theme.getAttribute('content') ?? '').toLowerCase(),
    paletteToken('bordeaux'),
    'il colore del tema non è il bordeaux della palette',
  );
});

test('le icone esistono nel sito e sono l’unico patrimonio iconografico', () => {
  const document = loadSite();

  for (const rel of ['icon', 'apple-touch-icon']) {
    const link = document.querySelector(`link[rel="${rel}"]`);
    assert.ok(link, `manca il link rel="${rel}"`);
    siteFileFor(link.getAttribute('href'));
  }

  const icons = shippedFiles()
    .filter((file) => file.startsWith('assets/icons/'))
    .sort();
  assert.deepEqual(
    icons,
    [
      'assets/icons/apple-touch-icon.png',
      'assets/icons/favicon-256.png',
      'assets/icons/favicon.svg',
    ],
    `il sito distribuisce altri file di identità: ${icons.join(', ')}`,
  );
});

test('l’icona vettoriale è la firma in bordeaux su un disco di crema chiara', () => {
  const document = loadSite();
  // The SVG is the master both rasters are rendered from; it is not the
  // declared icon, because Google Search does not render SVG favicons.
  const { file } = siteFileFor('/assets/icons/favicon.svg');
  const svg = readFileSync(file, 'utf8');

  const viewBox = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/);
  assert.ok(viewBox, 'l’icona SVG non ha un viewBox');
  const [x, y, width, height] = viewBox[1].trim().split(/\s+/).map(Number);
  assert.equal(width, height, 'il viewBox dell’icona non è quadrato');
  const radius = width / 2;
  const centre = { x: x + radius, y: y + radius };

  const signaturePath = document.querySelector('h1 svg[role="img"] path[d]');
  assert.ok(
    signaturePath,
    'la firma inline non contiene il tracciato vettoriale',
  );
  const outline = svg.match(/<path\b[^>]*\bd="([^"]+)"/);
  assert.ok(outline, 'l’icona SVG non contiene il tracciato della firma');
  // The icon crops the inline path but must not redraw or reflow it: the
  // two path data strings stay identical, so they cannot drift silently.
  assert.equal(
    normalize(outline[1]),
    normalize(signaturePath.getAttribute('d')),
    'il tracciato dell’icona non è esattamente quello della firma inline',
  );
  assert.doesNotMatch(
    svg,
    /<text\b/i,
    'l’icona contiene il lockup testuale invece del solo marchio',
  );

  const ground = paletteToken('cream-light');
  const mark = paletteToken('bordeaux');

  const circles = svgCircles(svg);
  const disc = circles.find((circle) => circle.fill === ground);
  assert.ok(disc, 'l’icona non ha un disco di crema chiara come fondo');
  assert.ok(
    Math.abs(disc.cx - centre.x) < 1e-6 && Math.abs(disc.cy - centre.y) < 1e-6,
    'il disco non è centrato nel viewBox',
  );
  assert.ok(
    Math.abs(disc.r - radius) < 1e-6,
    'il disco non riempie il viewBox: l’icona non è circolare',
  );

  const ring = circles.find((circle) => circle.stroke === mark);
  assert.ok(ring, 'manca l’anello bordeaux che stacca il disco dai tab chiari');
  assert.equal(ring.fill, 'none', 'l’anello non è solo un contorno');
  assert.ok(ring.r > 0 && ring.strokeWidth > 0, 'l’anello non ha spessore');
  assert.ok(
    ring.r + ring.strokeWidth / 2 <= radius + 1e-6,
    'l’anello esce dal viewBox e viene tagliato',
  );

  const markFill = svg.match(/<path\b[^>]*\bfill="([^"]+)"/i);
  assert.equal(
    markFill?.[1]?.toLowerCase(),
    mark,
    'il marchio dell’icona non è in bordeaux',
  );
});

test('l’icona touch è un PNG 180×180 RGB sul fondo di crema chiara', () => {
  const document = loadSite();
  const href = document
    .querySelector('link[rel="apple-touch-icon"]')
    .getAttribute('href');
  const { file } = siteFileFor(href);
  const bytes = readFileSync(file);

  const frame = pngFrame(bytes);
  assert.equal(frame.width, 180, 'l’icona touch non è larga 180 px');
  assert.equal(frame.height, 180, 'l’icona touch non è alta 180 px');
  assert.equal(frame.bitDepth, 8, 'l’icona touch non è un PNG a 8 bit');
  assert.equal(
    frame.colorType,
    2,
    'l’icona touch ha un canale alfa: iOS comporrebbe gli angoli sul nero',
  );
  assert.deepEqual(
    pngTopLeftPixel(bytes),
    rgb(paletteToken('cream-light')),
    'l’angolo dell’icona touch non è di crema chiara',
  );
});

test('le icone restano nella testata e non diventano immagini del corpo', () => {
  const document = loadSite();
  const sources = [
    ...document.querySelectorAll(
      'body img[src], body source[srcset], body object[data], body embed[src]',
    ),
  ].map(
    (element) =>
      element.getAttribute('src') ??
      element.getAttribute('srcset') ??
      element.getAttribute('data') ??
      '',
  );

  assert.deepEqual(
    sources.filter((source) => /assets\/icons\//.test(source)),
    [],
    'un’icona è usata come immagine nel corpo della pagina',
  );
});

test('la pagina è indicizzabile e dichiarata in italiano', () => {
  const document = loadSite();

  assert.equal(document.documentElement.getAttribute('lang'), 'it');

  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  assert.doesNotMatch(
    html,
    /noindex|nofollow|noarchive/i,
    'la pagina chiede ai motori di ricerca di non indicizzarla',
  );

  for (const meta of document.querySelectorAll(
    'meta[name="robots"], meta[name="googlebot"]',
  )) {
    assert.doesNotMatch(
      meta.getAttribute('content') ?? '',
      /noindex|none/i,
      'un meta robots blocca l’indicizzazione',
    );
  }
});

test('la pagina si legge dalla firma e chiude sulla banda', () => {
  const document = loadSite();
  // The fallback stylesheet inside <noscript> is not prose: its class names
  // must not stand in for the page's reading order.
  const body = document.body.cloneNode(true);
  for (const style of body.querySelectorAll('style')) {
    style.remove();
  }
  const text = normalize(body.textContent);
  // Brand first: the signature, then its subtitle, the date, the prose, and one
  // closing band in the order facts, map, download, colophon. There is one
  // download in the page, so the old desktop-before-phone order cannot hold.
  const order = [
    'sVino',
    'Per le cantine di Turania',
    'DICEMBRE 2026',
    'DALLE ORE',
    'Per la seconda edizione',
    'DOVE',
    'A CURA DI',
    'mappa',
    'Scarica la locandina',
    'sVino — II EDIZIONE',
    'Le visite sono contate senza cookie',
  ];

  let previous = -1;
  for (const token of order) {
    const index = text.indexOf(token);
    assert.ok(index >= 0, `manca "${token}"`);
    assert.ok(index > previous, `"${token}" è fuori ordine`);
    previous = index;
  }
});

test('la pagina è la carta: nessun pannello, una sola ombra, nessun foglio', () => {
  const document = loadSite();
  const css = stripCssComments(servedStylesheet());

  assert.ok(
    !document.querySelector('.sheet'),
    'la pagina contiene ancora il pannello .sheet',
  );
  assert.doesNotMatch(css, /\.sheet\b/, 'il foglio di stile conserva .sheet');

  // The page is the viewport: the cover runs edge to edge and each section
  // insets its own content on the shell. There is no sheet and no column.
  const page = document.querySelector('main.page');
  assert.ok(page, 'manca la pagina');
  assert.match(
    css,
    /\.page\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s,
    'la pagina non è una griglia a piena larghezza',
  );
  assert.doesNotMatch(
    css,
    /\.page\s*\{[^}]*max-inline-size/s,
    'la pagina conserva una misura: è ancora una colonna',
  );
  assert.match(
    css,
    /\.page\s*\{[^}]*padding:\s*0/s,
    'la pagina conserva un margine interno: le sezioni non arrivano ai bordi',
  );
  /*
   * The page has no panels. The cartoline chapter is the one exception
   * (ADR-0020): a postcard is a card, and it is allowed its ink shadow. Strip
   * the card's rule and nothing else may cast one.
   */
  /*
   * `box-shadow: none` is a reset, not a shadow: the dialog and the dot cancel
   * the browser's own face. Count only the shadows that are actually cast.
   */
  const castShadows = (source) =>
    [...source.matchAll(/box-shadow\s*:\s*([^;}]+)/g)].filter(
      (match) => normalize(match[1]) !== 'none',
    );
  assert.equal(
    castShadows(css).length,
    1,
    'la pagina usa più di un’ombra: un pannello flottante è ancora presente',
  );
  const cardRule = css.match(/\.cartolina\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    cardRule,
    /box-shadow:\s*var\(--card-shadow\)/,
    'l’unica ombra della pagina non è quella della cartolina',
  );
  assert.equal(
    castShadows(css.replace(/\.cartolina\s*\{[^}]*\}/gs, '')).length,
    0,
    'un elemento oltre la cartolina proietta un’ombra',
  );
  assert.match(
    css,
    /body\s*\{[^}]*background:\s*var\(--surface\)/s,
    'la superficie del corpo non è la carta di crema',
  );
});

test('la carta del corpo posa la grana come un tassello SVG in linea', () => {
  const css = stripCssComments(servedStylesheet());
  const body = bodyRule(css);
  const grain = tokenValue('grain-image', css);

  /*
   * The cream surface is declared first and stays; the grain is an image
   * layer added after it, because the shorthand resets the layer list.
   */
  const surface = body.indexOf('background: var(--surface)');
  const image = body.indexOf('background-image: var(--grain-image)');
  assert.ok(surface >= 0, 'il corpo perde la carta di crema');
  assert.ok(
    image > surface,
    'la grana sostituisce la carta invece di posarsi sopra',
  );

  // Inline turbulence, tiled from its own square and stitched at the seam.
  const svg = inlineSvg(grain);
  assert.match(
    svg,
    /<feTurbulence\b[^>]*type=['"]fractalNoise['"]/,
    'la grana non è rumore frattale',
  );
  assert.match(
    svg,
    /<feTurbulence\b[^>]*stitchTiles=['"]stitch['"]/,
    'la grana non è cucita: il tassello ripete la cucitura',
  );
  const tile = svg.match(
    /<svg\b[^>]*width=['"](\d+)['"][^>]*height=['"](\d+)['"]/,
  );
  assert.ok(tile, 'il tassello della grana non dichiara la propria misura');
  assert.equal(tile[1], tile[2], 'il tassello della grana non è quadrato');
  assert.equal(
    Number(tile[1]),
    480,
    `il tassello della grana non misura 480 px: ${tile[1]} px`,
  );
  // The fibre is coarse enough not to read as a screen, but the tile is large
  // enough that its repetition is not seen across a viewport.
  assert.match(
    svg,
    /<feTurbulence\b[^>]*baseFrequency=['"]0\.5['"]/,
    'la frequenza della grana non è 0.5',
  );
  // The grain is the first background layer, so its repeat value comes
  // first; later ground layers may extend the list.
  const repeat = body.match(/background-repeat:\s*([^;]+);/)?.[1].trim() ?? '';
  assert.match(
    repeat,
    /^repeat(?:\s*,|$)/,
    `la grana non è il primo strato a tasselli: ${repeat}`,
  );
});

test('la grana è neutra e non attinge alla palette', () => {
  const css = stripCssComments(servedStylesheet());
  const svg = inlineSvg(tokenValue('grain-image', css));

  // The noise is reduced to a neutral scale before it is laid down.
  assert.match(
    svg,
    /<feColorMatrix\b/,
    'la grana conserva i canali di colore del rumore',
  );
  assert.doesNotMatch(
    svg,
    /#[0-9a-fA-F]{3,8}\b/,
    'la grana dichiara un colore invece di restare neutra',
  );
  assert.doesNotMatch(
    svg,
    /var\(--[a-z-]+\)/,
    'la grana legge un ruolo della palette',
  );
  assert.doesNotMatch(
    svg,
    /(?:--|#)(?:bordeaux|cream|gold|bronze)/i,
    'la grana nomina una primitiva della palette',
  );
});

test('l’opacità della grana vive in un token semantico sotto il tetto di 0.10', () => {
  const css = stripCssComments(servedStylesheet());
  const opacity = tokenValue('grain-opacity', css);

  // A bare number in the tokens layer, not a colour and not a magic decimal
  // buried in the base rule.
  assert.match(
    opacity,
    /^(?:0(?:\.\d+)?|1(?:\.0+)?)$/,
    `l’opacità della grana non è un numero: ${opacity}`,
  );
  const value = Number(opacity);
  assert.ok(value > 0, 'la grana non è visibile');
  assert.ok(
    value <= 0.1,
    `la grana supera il tetto concordato di 0.10: ${value}`,
  );

  // The inline SVG cannot read this document's custom properties, so the
  // shipped tile repeats the value; the contract is that the two agree.
  const svg = inlineSvg(tokenValue('grain-image', css));
  const embedded = svg.match(/\bopacity=['"]([0-9.]+)['"]/);
  assert.ok(embedded, 'il tassello della grana non dichiara la propria opacità');
  assert.equal(
    Number(embedded[1]),
    value,
    `la grana spedita (${embedded[1]}) non segue il token (${value})`,
  );
});

test('il fondo non aggiunge un file, una richiesta o un movimento', () => {
  const css = stripCssComments(servedStylesheet());
  const body = bodyRule(css);
  const grain = tokenValue('grain-image', css);
  const svg = inlineSvg(grain);

  // The ground is inline: the only image is the data URI, and the SVG's own
  // references stay inside the tile.
  assert.match(
    grain,
    /^url\("data:image\/svg\+xml,/,
    'la grana non è un data URI: è un file da caricare',
  );
  assert.doesNotMatch(
    svg,
    /<(?:animate|animateTransform|animateMotion|set)\b/,
    'il tassello della grana contiene un movimento',
  );
  assert.doesNotMatch(
    svg,
    /url\((?!#)/,
    'il tassello della grana richiede una risorsa fuori da sé',
  );
  // The site's images are an exact, known set. The ground ships no file: its
  // grain is the data URI above, so the inventory does not grow.
  const images = shippedFilesOnDisk()
    .filter((file) => /\.(?:avif|gif|ico|jpe?g|png|svg|tiff?|webp)$/i.test(file))
    .sort();
  assert.deepEqual(
    images,
    [...SHIPPED_IMAGE_FILES],
    `il fondo aggiunge un file immagine: ${images.join(', ')}`,
  );

  // Still and flat: the ground adds no motion, shadow or rounding to the page.
  assert.doesNotMatch(
    body,
    /\b(?:animation|transition|transform|will-change|box-shadow|border-radius)\s*:/,
    'il fondo del corpo aggiunge movimento o un pannello',
  );
  assert.doesNotMatch(
    css,
    /@keyframes\s+(?:grain|ground|paper|noise)\b/i,
    'il fondo ha una sequenza di fotogrammi',
  );
});

test('la carta riceve un solo campo di luce continuo sotto la grana', () => {
  const css = stripCssComments(servedStylesheet());
  const body = bodyRule(css);

  // The cream surface stays the base colour; the ground is two image layers,
  // grain on top and one field beneath it, added after the shorthand.
  const image =
    body.match(/background-image:\s*([^;]+);/)?.[1].trim() ?? '';
  assert.equal(
    image,
    'var(--grain-image), var(--ground-field)',
    `il corpo non posa la grana sopra un solo campo: ${image}`,
  );
  // The grain tiles; the field is painted once, over the document.
  const repeat =
    body.match(/background-repeat:\s*([^;]+);/)?.[1].trim() ?? '';
  assert.equal(
    repeat,
    'repeat, no-repeat',
    `il campo si ripete invece di scorrere una volta: ${repeat}`,
  );

  // One field for the whole page, not a wash per section: the body is its
  // only consumer, and it is a single vertical gradient.
  const field = tokenValue('ground-field', css);
  assert.match(
    field,
    /^linear-gradient\(\s*to bottom\s*,/,
    `il campo non è una discesa verticale: ${field}`,
  );
  // The descent is the ticket's: light near the date, the cream surface
  // through the prose, the deep tone at the foot.
  const stops = [...field.matchAll(/var\(--([a-z-]+)\)\s+\d+%/g)].map(
    ([, name]) => name,
  );
  assert.deepEqual(
    stops,
    ['ground-light', 'ground-light', 'surface', 'ground-deep'],
    `il campo non scende dal chiaro al fondo passando per la carta: ${stops.join(', ')}`,
  );
  assert.equal(
    [...css.matchAll(/var\(--ground-field\)/g)].length,
    1,
    'il campo è dipinto più di una volta: è un lavaggio per sezione',
  );

  // The date stays a band on the page's cream: the field shows through it and
  // the band adds no background, shadow or radius of its own.
  for (const [, block] of css.matchAll(/\.date\s*\{([^}]*)\}/gs)) {
    assert.doesNotMatch(
      block,
      /\bbackground(?:-image)?\s*:/,
      'la data dipinge un fondo sopra il campo',
    );
    assert.doesNotMatch(
      block,
      /\bbox-shadow\s*:|(?:^|[;\s])border-radius\s*:/,
      'la data è diventata un pannello sopra il campo',
    );
  }
});

test('i due toni del campo sono mescolanze della palette, non colori nuovi', () => {
  const css = stripCssComments(servedStylesheet());
  const tokens = layerBlock(css, 'tokens');
  const light = tokenValue('ground-light', css);
  const deep = tokenValue('ground-deep', css);

  for (const [name, value] of [
    ['ground-light', light],
    ['ground-deep', deep],
  ]) {
    assert.match(
      value,
      /^color-mix\(\s*in srgb\s*,/,
      `--${name} non è una mescolanza sRGB: ${value}`,
    );
    assert.doesNotMatch(
      value,
      /#[0-9a-fA-F]{3,8}\b/,
      `--${name} introduce un colore grezzo invece di mescolare la palette`,
    );
    // Every source is a token the stylesheet actually ships; tokenValue
    // asserts its presence with its own message.
    for (const [, source] of value.matchAll(/var\(--([a-z-]+)\)/g)) {
      tokenValue(source, css);
    }
  }

  // The light end leans on the print's light paper, the deep end on its warm
  // neutral, and both on the page's own surface.
  assert.match(
    light,
    /var\(--cream-light\)/,
    'il capo chiaro non attinge alla carta chiara della stampa',
  );
  assert.match(
    deep,
    /var\(--bronze\)/,
    'il capo scuro non attinge al neutro caldo della stampa',
  );
  for (const [name, value] of [
    ['ground-light', light],
    ['ground-deep', deep],
  ]) {
    assert.match(
      value,
      /var\(--surface\)/,
      `--${name} non parte dalla superficie della pagina`,
    );
  }

  // No new primitive entered the palette: the tokens layer holds exactly the
  // six printed colours and nothing else with a raw value.
  const primitives = [...tokens.matchAll(/--([a-z-]+)\s*:\s*#[0-9a-fA-F]{6}\s*;/g)]
    .map(([, name]) => name)
    .sort();
  assert.deepEqual(
    primitives,
    ['bordeaux', 'bronze', 'cream', 'cream-light', 'gold', 'gold-light'],
    `il campo ha aggiunto una primitiva: ${primitives.join(', ')}`,
  );
});

test('l’oro tinto del fregio lascia il bordeaux sopra AA', () => {
  const css = stripCssComments(servedStylesheet());
  const value = tokenValue('ornament', css);
  assert.match(
    value,
    /^color-mix\(\s*in srgb\s*,\s*var\(--gold\)\s+40%\s*,\s*var\(--cream\)\s*\)$/,
    `l’oro tinto non è una mescolanza di oro e crema: ${value}`,
  );

  const ornament = mixedTone('ornament', css);
  const bordeaux = rgb(resolveTokenColour('bordeaux', css));
  const cream = rgb(resolveTokenColour('cream', css));
  const onOrnament = contrastRatio(bordeaux, ornament);
  const onCream = contrastRatio(ornament, cream);
  assert.ok(
    onOrnament >= 4.5,
    `il bordeaux sul fregio misura ${onOrnament.toFixed(2)}:1, sotto AA`,
  );
  assert.ok(
    onCream >= 1.4,
    `il fregio si perde nel crema: ${onCream.toFixed(2)}:1`,
  );
});

test('tutto il testo porta la stessa ombra leggera', () => {
  const css = stripCssComments(servedStylesheet());
  const body = bodyRule(css);
  assert.match(
    body,
    /text-shadow:\s*var\(--text-shadow\)/,
    'il corpo non porta l’ombra della pagina',
  );
  const value = tokenValue('text-shadow', css);
  assert.match(
    value,
    /^0 1px 1px color-mix\(\s*in srgb\s*,\s*var\(--bronze\)\s+30%\s*,\s*transparent\s*\)$/,
    `l’ombra non è un’incisione calda: ${value}`,
  );
});

test('il campo resta entro il sedici per cento e il bordeaux regge su entrambi i capi', () => {
  const css = stripCssComments(servedStylesheet());
  const lightTone = mixedTone('ground-light', css);
  const deepTone = mixedTone('ground-deep', css);
  // The grain is a texture: its mean darkens both ends by the same proportion,
  // so the field's span is measured on the tones themselves. The ends the note
  // records are read through the grain, for the contrast checks below.
  const lightest = groundUnderGrain(lightTone, css);
  const darkest = groundUnderGrain(deepTone, css);
  const lightLuminance = relativeLuminance(lightest);
  const darkLuminance = relativeLuminance(darkest);
  const delta = relativeLuminance(lightTone) - relativeLuminance(deepTone);

  // The cap is measured, not assumed: both ends of the field differ by at most
  // sixteen points of relative luminance.
  assert.ok(delta > 0, 'il campo non ha direzione: i due capi coincidono');
  assert.ok(
    delta <= 0.16,
    `il campo copre ${(delta * 100).toFixed(2)} punti di luminanza: supera il 16%`,
  );

  // The note beside the rule records the same measurement, so a reader reads
  // the number the suite checks rather than a second copy of the palette.
  const blocks = atRuleBlocks(servedStylesheet(), '@layer\\s+tokens\\s*\\{');
  const rawTokens = servedStylesheet().slice(blocks[0].start, blocks[0].end + 1);
  const note =
    [...rawTokens.matchAll(/\/\*[\s\S]*?\*\//g)]
      .map(([comment]) => comment)
      .find((comment) => /lightest ground/i.test(comment)) ?? '';
  assert.ok(note, 'manca la misura del campo accanto alla palette');
  const literal = (text) =>
    text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(
    note,
    new RegExp(
      `lightest ground\\s+≈\\s+${literal(hexOf(lightest))}\\s+luminance\\s+${literal(lightLuminance.toFixed(4))}`,
    ),
    'la nota non registra il capo più chiaro del campo',
  );
  assert.match(
    note,
    new RegExp(
      `darkest ground\\s+≈\\s+${literal(hexOf(darkest))}\\s+luminance\\s+${literal(darkLuminance.toFixed(4))}`,
    ),
    'la nota non registra il capo più scuro del campo',
  );
  assert.match(
    note,
    new RegExp(`delta\\s+${literal((delta * 100).toFixed(2))}`),
    'la nota non registra il salto totale del campo',
  );

  // Worst case for the page's ink: bordeaux over either end of the field, at
  // the grain's full strength, still clears AA for normal text.
  const bordeaux = paletteToken('bordeaux');
  const onLightest = contrastRatio(bordeaux, lightest);
  const onDarkest = contrastRatio(bordeaux, darkest);
  for (const [label, ratio] of [
    ['chiarissimo', onLightest],
    ['scurissimo', onDarkest],
  ]) {
    assert.ok(
      ratio >= 4.5,
      `il bordeaux sul fondo ${label} misura ${ratio.toFixed(2)}:1, sotto AA`,
    );
  }
  assert.match(
    note,
    new RegExp(`lightest ground[^\\n]*${literal(onLightest.toFixed(2))}:1`),
    'la nota non registra il bordeaux sul capo più chiaro',
  );
  assert.match(
    note,
    new RegExp(`darkest ground[^\\n]*${literal(onDarkest.toFixed(2))}:1`),
    'la nota non registra il bordeaux sul capo più scuro',
  );

  // The muted ink is why the palette's bronze moved: at the worst point of the
  // field it still clears AA for normal text.
  const bronze = paletteToken('bronze');
  const mutedOnDarkest = contrastRatio(bronze, darkest);
  assert.ok(
    mutedOnDarkest >= 4.5,
    `il bronzo sul fondo più scuro misura ${mutedOnDarkest.toFixed(2)}:1, sotto AA`,
  );
  assert.match(
    note,
    new RegExp(`muted ink[^\\n]*${literal(mutedOnDarkest.toFixed(2))}:1`),
    'la nota non registra il bronzo sul capo più scuro',
  );
});

test('il foglio di stile isola i token e dichiara l’ordine dei layer', () => {
  const css = servedStylesheet();
  const clean = stripCssComments(css);

  assert.match(
    clean,
    /@layer\s+tokens\s*,\s*base\s*,\s*layout\s*,\s*components\s*,\s*motion\s*;/,
    'l’ordine dei layer non è dichiarato',
  );

  const tokens = layerBlock(css, 'tokens');
  for (const primitive of [
    'bordeaux',
    'cream',
    'cream-light',
    'gold',
    'gold-light',
    'bronze',
  ]) {
    assert.match(
      tokens,
      new RegExp(`--${primitive}\\s*:\\s*#[0-9a-fA-F]{6}\\s*;`),
      `manca la primitiva --${primitive}`,
    );
  }

  for (const role of [
    'surface',
    'ink',
    'ink-muted',
    'rule',
    'link',
    'strong',
    'strong-ink',
    'strong-ink-muted',
    'strong-rule',
  ]) {
    assert.match(
      tokens,
      new RegExp(`--${role}\\s*:\\s*var\\(--[a-z-]+\\)\\s*;`),
      `manca il ruolo semantico --${role}`,
    );
  }

  // The strong surface has one vocabulary, and none of it is named after the
  // closing band that first reads it.
  assert.doesNotMatch(
    tokens,
    /--band(?:-[a-z-]+)?\s*:/,
    'la palette conserva ruoli intitolati alla banda che chiude la pagina',
  );

  const typeSteps = ['--step--1', '--step-0', '--step-1', '--step-2'];
  for (const step of typeSteps) {
    const value = tokens.match(new RegExp(`${step}\\s*:\\s*([^;]+);`))?.[1] ?? '';
    assert.match(value, /clamp\(/, `la scala tipografica ${step} non è fluida`);
  }

  for (const token of [
    'recede',
    'press',
    'ink',
    'settle',
    'date',
    'numeral',
    'quick',
    'rule',
    'bloom',
    'bloom-step',
    'scroll',
    'after-paper',
    'after-press',
    'after-lockup',
  ]) {
    assert.match(
      tokens,
      new RegExp(`--motion-${token}\\s*:\\s*[^;]+;`),
      `manca il token --motion-${token}`,
    );
  }

  // No raw hex outside the primitive block: the semantic layer is the only
  // channel a component may read colour through.
  const outside = clean.replace(tokens, '');
  assert.doesNotMatch(
    outside,
    /#[0-9a-fA-F]{3,8}\b/,
    'una regola fuori dal blocco delle primitive usa un colore esadecimale',
  );
});

test('la testata apre la pagina: firma grande a sinistra e sottotitolo sotto', () => {
  const document = loadSite();
  const page = document.querySelector('main.page');
  assert.ok(page, 'manca la pagina');

  const header = page.firstElementChild;
  assert.equal(header?.tagName, 'HEADER', 'la testata non apre la pagina');
  assert.equal(
    header.getAttribute('class'),
    'masthead',
    'il primo blocco della pagina non è la testata',
  );

  const h1 = header.querySelector('h1');
  assert.ok(h1, 'manca il titolo principale nella testata');
  const signature = h1.querySelector('svg.signature[role="img"]');
  assert.ok(signature, 'la firma non è nella testata');
  const subtitle = header.querySelector('.subtitle');
  assert.ok(subtitle, 'manca il sottotitolo sotto la firma');

  const elements = [...document.querySelectorAll('*')];
  assert.ok(
    elements.indexOf(signature) < elements.indexOf(subtitle),
    'il sottotitolo non segue la firma',
  );

  const date = document.querySelector('section.date');
  assert.ok(date, 'manca la data');
  assert.ok(
    elements.indexOf(header) < elements.indexOf(date),
    'la data non segue la testata',
  );
});

test('la firma occupa la larghezza della sua colonna a ogni larghezza', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);

  const layout = layerBlock(css, 'layout');
  const shared =
    layout.match(/\.lockup,\s*\.signature\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(
    shared,
    'manca la regola che dà alla firma la larghezza della sua colonna',
  );
  assert.match(
    shared,
    /(?:^|;)\s*inline-size\s*:\s*100%/,
    'la firma e il titolo non occupano la larghezza della loro colonna',
  );

  // The masthead's content box is the shell on a phone; from 64 rem the
  // signature is capped so the cover keeps a third of the photograph.
  const masthead = layout.match(/\.masthead\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    masthead,
    /padding-inline:\s*var\(--shell-pad\)/,
    'la testata non sta sulla shell della pagina',
  );
  assert.match(
    desktopComposition(css),
    /\.signature\s*\{[^}]*max-inline-size:\s*36rem/s,
    'la firma non è limitata a 36 rem sulla composizione desktop',
  );

  assert.doesNotMatch(
    css,
    /--signature-size/,
    'la firma conserva un tetto fisso per un layout che non esiste più',
  );
});

test('i due fatti stanno su due colonne e ognuno va a capo dentro la sua', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);

  const facts = css.match(/\.facts\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(facts, 'manca la regola dei fatti');
  assert.match(
    facts,
    /(?:^|;)\s*display\s*:\s*grid/,
    'i fatti non sono una lista composta',
  );
  assert.match(
    facts,
    /(?:^|;)\s*grid-template-columns\s*:\s*repeat\(\s*2\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/,
    'i due fatti non stanno su due colonne',
  );

  const fact = css.match(/\.fact\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    fact,
    /(?:^|;)\s*min-inline-size\s*:\s*0/,
    'un fatto non può restringersi e andare a capo dentro la sua colonna',
  );
});

test('le due azioni tipografiche stanno una sopra l’altra a tutta riga, con la riga che attraversa il fondo', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);

  const inner = css.match(/\.band__inner\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(inner, 'manca la regola interna della banda');
  assert.match(
    inner,
    /(?:^|;)\s*display\s*:\s*grid/,
    'sul telefono la banda non impila i fatti e le azioni in una colonna',
  );

  const actions = css.match(/\.band__actions\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(actions, 'manca la regola delle azioni');
  assert.match(
    actions,
    /(?:^|;)\s*(?:display\s*:\s*grid|flex-direction\s*:\s*column)/,
    'sul telefono le due azioni tipografiche non stanno una sopra l’altra a tutta riga',
  );

  const action =
    css.match(/\.band__actions\s*>\s*p\s*>\s*a\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(action, 'sul telefono un’azione non dichiara la larghezza della riga');
  assert.match(
    action,
    /(?:^|;)\s*inline-size\s*:\s*100%/,
    'sul telefono un’azione non occupa la riga: la sua riga non la attraversa',
  );

  const label = css.match(/\.map-link,\s*\.locandina-download\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    label,
    /(?:^|;)\s*font-size\s*:\s*var\(--step-0\)/,
    'sul telefono l’etichetta della Locandina è rimpicciolita',
  );

  const ruleLine = css.match(/\.band__actions\s+a::before\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    ruleLine,
    /(?:^|;)\s*inset-inline\s*:\s*0/,
    'la riga dell’azione non attraversa la riga della banda',
  );

  // On the desktop composition the band splits: facts left, actions right.
  // The actions stay stacked in their column — pairing them would shrink or
  // wrap the Locandina label — and each rule still crosses its action.
  const desktop = desktopComposition(css);
  assert.match(
    desktop,
    /\.band__inner\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*7fr\)\s*minmax\(0,\s*5fr\)/s,
    'la banda desktop non divide fatti e azioni in due colonne',
  );
  assert.match(
    desktop,
    /\.band__actions\s*\{[^}]*grid-column:\s*2/s,
    'le azioni non stanno nella colonna di destra della banda',
  );
});

/*
 * On the desktop composition the facts and the actions start on the same
 * horizontal line. The actions column is taller than the facts — it carries
 * four actions — so the grid must align the two columns at the top. Bottom
 * alignment lifted the actions above the facts once the profile icons joined
 * the column.
 */
test('sul desktop i fatti e le azioni della banda partono dalla stessa riga', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);

  const desktop = desktopComposition(css);
  const inner = desktop.match(/\.band__inner\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(inner, 'manca la regola desktop della banda');
  assert.match(
    inner,
    /(?:^|;)\s*align-items\s*:\s*start/,
    'i fatti e le azioni non partono dalla stessa riga',
  );
  assert.doesNotMatch(
    inner,
    /(?:^|;)\s*align-items\s*:\s*end/,
    'le colonne sono allineate al piede: le azioni salgono sopra i fatti',
  );
});

/*
 * The Cantina photograph follows the date's lower hairline directly: the band
 * is the separation, not a margin. It runs edge to edge at every width and
 * declares no measure of its own.
 */
test('la fotografia segue la data e esce dai margini a ogni larghezza', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);
  const layout = layerBlock(css, 'layout');

  const band = layout.match(/\.photo-band\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(band, 'manca la regola della banda della fotografia');
  assert.match(
    band,
    /margin:\s*0\s*;/,
    'la fotografia conserva un margine che la stacca dalla data',
  );
  assert.match(
    band,
    /inline-size:\s*100%/,
    'la fotografia non occupa la larghezza della pagina',
  );

  // There is no larger block margin for a wider layout to restore.
  assert.doesNotMatch(
    css,
    /--photo-space/,
    'la fotografia conserva un margine per un layout che non esiste più',
  );
});

test('la banda bordeaux chiude la pagina con fatti, azioni e colophon ed è una delle due superfici forti', () => {
  const document = loadSite();
  const bands = [...document.querySelectorAll('.band')];
  assert.equal(bands.length, 1, 'la pagina non ha una sola banda');

  const band = bands[0];
  assert.equal(band.tagName, 'FOOTER', 'la banda non chiude la pagina');
  const text = normalize(band.textContent);
  for (const fact of [
    'DOVE',
    'A CURA DI',
    'Turania (RI)',
    'Comitato Feste Turania',
  ]) {
    assert.ok(text.includes(fact), `la banda non riporta "${fact}"`);
  }
  assert.ok(
    band.querySelector('a[href*="google.com/maps"]'),
    'la banda non contiene il link alla mappa',
  );
  assert.ok(band.querySelector('a[download]'), 'la banda non contiene il download');
  assert.match(
    normalize(band.querySelector('.colophon')?.textContent ?? ''),
    /sVino — II EDIZIONE/,
    'la banda non chiude con il colophon',
  );

  const css = stripCssComments(servedStylesheet());
  const tokens = layerBlock(css, 'tokens');
  assert.match(
    tokens,
    /--strong:\s*var\(--bordeaux\)\s*;/,
    'la superficie forte non è bordeaux',
  );
  assert.match(
    tokens,
    /--strong-ink:\s*var\(--cream\)\s*;/,
    'il testo della superficie forte non è crema',
  );
  assert.match(
    tokens,
    /--strong-ink-muted:\s*var\(--gold-light\)\s*;/,
    'il testo secondario della superficie forte non è oro chiaro',
  );
  assert.match(
    tokens,
    /--strong-rule:\s*var\(--gold-light\)\s*;/,
    'la riga della superficie forte non è oro chiaro',
  );
  // The page has two strong surfaces: the Programma interlude and the closing
  // band. The date is a band on cream, so every bordeaux ground reads the same
  // roles and no third surface can declare one.
  const strongRules = [
    ...css.matchAll(
      /([^{}]+)\{\s*([^{}]*background:\s*var\(--strong\)\s*;[^{}]*)\}/gs,
    ),
  ];
  assert.equal(strongRules.length, 2, 'la pagina non ha due superfici forti');
  const strongSelectors = strongRules.map(([, selector]) => normalize(selector));
  assert.deepEqual(
    strongSelectors.sort(),
    ['.band', '.chapter--strong'].sort(),
    'le superfici forti non sono il Programma e la banda che chiude la pagina',
  );
  for (const [, strongSelector, strongBody] of strongRules) {
    assert.match(
      strongBody,
      /background:\s*var\(--strong\)\s*;/,
      `la superficie forte non dichiara il fondo bordeaux semantico: ${normalize(strongSelector)}`,
    );
    assert.match(
      strongBody,
      /color:\s*var\(--strong-ink\)\s*;/,
      `la superficie forte non dichiara il testo crema semantico: ${normalize(strongSelector)}`,
    );
    assert.doesNotMatch(
      strongBody,
      /#[0-9a-fA-F]{3,8}\b/,
      `la superficie forte dichiara un colore grezzo invece di un ruolo: ${normalize(strongSelector)}`,
    );
  }
  assert.doesNotMatch(
    css,
    /\.date\s*\{[^{}]*background:\s*var\(--strong\)/s,
    'la data è ancora una superficie forte',
  );
  // The band reads the strong-surface vocabulary, never a raw colour and
  // never a role named after itself.
  assert.doesNotMatch(
    css,
    /var\(--band(?:-[a-z-]+)?\)/,
    'un componente legge ancora un ruolo intitolato alla banda',
  );
  assert.doesNotMatch(
    css,
    /prefers-color-scheme/,
    'il foglio di stile introduce una seconda presentazione',
  );

  // Text on bordeaux is measured, not assumed: both tones clear AA on the
  // strong surface.
  assert.ok(
    contrastRatio(paletteToken('cream'), paletteToken('bordeaux')) >= 4.5,
    'il crema sulla superficie forte non raggiunge il rapporto 4.5:1',
  );
  assert.ok(
    contrastRatio(paletteToken('gold-light'), paletteToken('bordeaux')) >= 4.5,
    'l’oro chiaro sulla superficie forte non raggiunge il rapporto 4.5:1',
  );
});

/*
 * The date is a band on cream: it reads the page's ordinary ink and muted ink,
 * and the day, the month and the time inherit the band's ink rather than
 * declaring a colour of their own.
 */
test('la data legge l’inchiostro della pagina, non la superficie forte', () => {
  const css = stripCssComments(servedStylesheet());
  const components = layerBlock(css, 'components');

  // The labels carry the muted ink…
  assert.match(
    components,
    /\.date-weekday\s*\{[^}]*color:\s*var\(--ink-muted\)/s,
    'il giorno della settimana non legge l’inchiostro attenuato della pagina',
  );
  assert.match(
    components,
    /\.date-time dt\s*\{[^}]*color:\s*var\(--ink-muted\)/s,
    'DALLE ORE non legge l’inchiostro attenuato della pagina',
  );

  // …while the day, the month and the time inherit the date's ink, so they
  // must not declare a colour of their own on the cream page.
  for (const [selector, label] of [
    ['.date-day', 'il giorno'],
    ['.date-month', 'il mese'],
    ['.date-time dd', 'l’orario'],
  ]) {
    const rule =
      components.match(
        new RegExp(`${selector.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`, 's'),
      )?.[1] ?? '';
    assert.ok(rule, `manca la regola di ${label}`);
    assert.doesNotMatch(
      rule,
      /\bcolor\s*:/,
      `${label} dichiara un colore proprio invece di ereditare l’inchiostro della data`,
    );
  }

  assert.doesNotMatch(
    css,
    /var\(--band(?:-[a-z-]+)?\)/,
    'la data legge un ruolo intitolato alla banda',
  );
});

test('il contrasto della superficie forte è misurato e annotato accanto alla palette', () => {
  const css = servedStylesheet();
  const blocks = atRuleBlocks(css, '@layer\\s+tokens\\s*\\{');
  assert.equal(blocks.length, 1, 'manca il layer dei token');
  const tokens = css.slice(blocks[0].start, blocks[0].end + 1);

  // The note is part of the palette block, not a stray comment elsewhere.
  const note = tokens.match(/\/\*[\s\S]*?\*\//)?.[0] ?? '';
  assert.ok(note, 'la palette non annota il contrasto misurato');
  assert.ok(
    tokens.indexOf(note) < tokens.indexOf('--bordeaux'),
    'il contrasto non è annotato accanto alle primitive',
  );

  // The note describes the surface as a whole, not the band that first
  // consumed it: the date joins the same vocabulary.
  assert.match(
    note,
    /strong surface/i,
    'la nota non descrive la superficie forte',
  );
  assert.doesNotMatch(
    note,
    /bordeaux band/i,
    'la nota descrive ancora la banda invece della superficie forte',
  );

  // The numbers come from the served primitives, not from memory: each one is
  // recomputed here with WCAG 2.1 relative luminance and must also be written
  // in the note next to its token. The strong surface's base is the bordeaux
  // primitive, and cream carries its body text.
  const bordeaux = paletteToken('bordeaux');
  for (const [token, expected] of [
    ['cream', '9.94'],
    ['cream-light', '10.61'],
    ['gold-light', '5.75'],
    ['gold', '3.78'],
    ['bronze', '1.58'],
  ]) {
    const measured = contrastRatio(paletteToken(token), bordeaux).toFixed(2);
    assert.equal(
      measured,
      expected,
      `il contrasto misurato di --${token} sulla superficie forte è ${measured}:1, non ${expected}:1`,
    );
    assert.match(
      note,
      new RegExp(`--${token}\\s[^\\n]*${expected}:1`),
      `la nota della palette non registra --${token} a ${expected}:1 sulla superficie forte`,
    );
  }

  assert.match(
    note,
    /bronze[^\n]*(?:mai|non|never)[^\n]*testo|bronze[^\n]*1\.58:1[^\n]*(?:mai|non|never)/i,
    'la nota non avverte che il bronzo non regge il testo sulla superficie forte',
  );

  const cream = Number(
    note.match(/--cream\s[^\n]*?(\d+\.\d+):1/)?.[1] ?? NaN,
  );
  assert.ok(
    cream >= 4.5,
    `il crema sulla superficie forte è annotato a ${cream}:1, sotto il minimo di 4.5:1`,
  );
});

test('la mappa e la Locandina sono azioni tipografiche con riga e freccia, non bottoni', () => {
  const document = loadSite();
  const band = document.querySelector('footer.band');
  assert.ok(band, 'manca la banda che chiude la pagina');
  const actions = [
    ...band.querySelectorAll('.map-link a, .locandina-download a'),
  ];
  assert.equal(actions.length, 2, 'la banda non ha le due azioni tipografiche');

  const css = stripCssComments(servedStylesheet());
  const actionRule = css.match(/\.band__actions\s+a\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(actionRule, 'le azioni della banda non hanno una regola');
  assert.match(
    actionRule,
    /text-decoration\s*:\s*none/,
    'le azioni conservano la sottolineatura invece della riga',
  );
  assert.doesNotMatch(
    actionRule,
    /background(?:-color)?\s*:/,
    'un’azione ha un fondo: è un bottone, non una riga',
  );
  assert.doesNotMatch(
    actionRule,
    /border-radius\s*:/,
    'un’azione ha un angolo arrotondato da bottone',
  );

  /*
   * The rule is a pseudo-line, not a border, so it can be ruled from the left
   * without moving the link's text or its focus indicator.
   */
  const ruleLine = css.match(/\.band__actions\s+a::before\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(ruleLine, 'le azioni non portano una riga tipografica');
  assert.match(
    ruleLine,
    /(?:block-size|height)\s*:\s*1px/,
    'la riga non ha lo spessore di un pixel',
  );
  assert.match(
    ruleLine,
    /background(?:-color)?\s*:\s*var\(--rule\)/,
    'la riga non usa il colore delle righe',
  );
  assert.match(
    ruleLine,
    /(?:inset-block-end|bottom)\s*:\s*0/,
    'la riga non è appoggiata al piede dell’azione',
  );

  /*
   * The arrow is decoration and it is markup, not CSS content: each action
   * carries exactly one element hidden from assistive tech with the arrow.
   * The name is computed from the markup without what that tech ignores.
   */
  for (const anchor of actions) {
    const hidden = [...anchor.querySelectorAll('[aria-hidden="true"]')];
    assert.equal(
      hidden.length,
      1,
      `l’azione "${normalize(anchor.textContent)}" non ha una sola freccia decorativa`,
    );
    assert.equal(
      normalize(hidden[0].textContent),
      '→',
      'l’elemento nascosto dell’azione non contiene la freccia',
    );

    const spoken = anchor.cloneNode(true);
    for (const node of spoken.querySelectorAll('[aria-hidden="true"]')) {
      node.remove();
    }
    const name = normalize(spoken.textContent);
    assert.ok(name.length > 0, 'l’azione non ha un nome senza la freccia');
    assert.doesNotMatch(
      name,
      /→|&rarr;/i,
      `la freccia è nel nome accessibile di "${name}"`,
    );
  }
});

/*
 * Scripts the browser executes. A JSON-LD block is structured data, not code:
 * it has no src and the browser never runs it, so it is outside this count.
 */
function executableScripts(document) {
  return [
    ...document.querySelectorAll(
      'script:not([type="application/ld+json"])',
    ),
  ];
}

/*
 * First of the three narrow guards. It states the script allowance on its own
 * so that the blanket third-party assertion can be removed without silently
 * dropping the guarantee: exactly two executable scripts — the Mappa's small
 * inline binding and the counter's — with no inline handler and no shipped
 * .js. The inline script is pinned by behaviour and by a size cap so it
 * cannot grow into an application, and the counter stays the last element of
 * the body. ADR-0022 amends the old one-script allowance.
 */
test('la pagina carica due script eseguibili, la mappa e il contatore ultimo, e nessun gestore inline o file .js', () => {
  const document = loadSite();
  const scripts = executableScripts(document);
  assert.equal(
    scripts.length,
    2,
    'la pagina non ha esattamente i due script eseguibili previsti',
  );

  const [map, counter] = scripts;

  assert.equal(
    map.getAttribute('src'),
    null,
    'il primo script non è quello in linea della mappa',
  );
  const code = map.textContent;
  assert.ok(code.trim().length > 0, 'lo script della mappa è vuoto');
  assert.ok(
    code.length <= 2000,
    `lo script della mappa è cresciuto oltre il contratto: ${code.length} caratteri`,
  );

  /*
   * The binding and the close handling, and nothing else: Esc, the focus
   * return and the backdrop are the browser's. The script finds each dialog
   * through the dot's data-dialog and binds the control marked data-close.
   */
  assert.match(code, /\.mappa__dot\b/, 'lo script non cerca i punti della mappa');
  assert.match(code, /dataset\.dialog/, 'lo script non legge il collegamento al dialogo');
  assert.match(code, /showModal\s*\(/, 'lo script non apre il dialogo in modale');
  assert.match(code, /data-close/, 'lo script non lega il controllo Chiudi');
  assert.match(code, /\.close\s*\(/, 'lo script non chiude il dialogo');
  assert.match(
    code,
    /clientX[\s\S]*clientY/,
    'lo script non chiude al clic fuori dal pannello',
  );
  assert.doesNotMatch(
    code,
    /Escape|keydown|keyup|keypress/,
    'lo script gestisce Esc da sé: la chiusura è nativa',
  );
  assert.doesNotMatch(
    code,
    /\.focus\s*\(/,
    'lo script sposta il focus da sé: il ritorno al punto è nativo',
  );

  assert.equal(
    counter.getAttribute('src'),
    'https://gc.zgo.at/count.js',
    'il secondo script non è quello del contatore',
  );
  assert.equal(
    counter.getAttribute('data-goatcounter'),
    'https://svino.goatcounter.com/count',
    'lo script non punta al contatore',
  );
  assert.ok(counter.hasAttribute('async'), 'lo script del contatore non è async');
  assert.equal(counter.textContent.trim(), '', 'lo script del contatore contiene codice inline');
  assert.equal(
    document.body.lastElementChild,
    counter,
    'il contatore non è l’ultimo elemento del corpo',
  );

  for (const element of document.querySelectorAll('*')) {
    for (const attribute of element.getAttributeNames()) {
      assert.ok(
        !attribute.startsWith('on'),
        `attributo JavaScript inline: ${attribute}`,
      );
    }
  }

  const shipped = shippedFiles().filter((file) => /\.js$/i.test(file));
  assert.deepEqual(
    shipped,
    [],
    `il sito spedisce file JavaScript: ${shipped.join(', ')}`,
  );
});

/*
 * Second of the three narrow guards: a documented denylist of hosts that
 * ship analytics, advertising or session recording. Entries are hostnames,
 * and a subdomain matches its entry, so the map's google.com destination
 * stays allowed while google-analytics.com does not. A match anywhere in the
 * page, the stylesheet or a shipped asset fails the suite.
 */
const TRACKER_HOSTS = Object.freeze([
  // Analytics
  'google-analytics.com',
  'googletagmanager.com',
  'googlesyndication.com',
  'googleadservices.com',
  'matomo.cloud',
  'plausible.io',
  'segment.com',
  'segment.io',
  'mixpanel.com',
  'amplitude.com',
  'heap.io',
  'heapanalytics.com',
  'statcounter.com',
  'chartbeat.com',
  'parsely.com',
  'quantserve.com',
  'scorecardresearch.com',
  'mc.yandex.ru',
  'bat.bing.com',
  'analytics.tiktok.com',
  // Advertising and social pixels
  'doubleclick.net',
  'adservice.google.com',
  'connect.facebook.net',
  'ads.linkedin.com',
  'ads.twitter.com',
  'static.ads-twitter.com',
  'criteo.com',
  'criteo.net',
  'taboola.com',
  'outbrain.com',
  'adroll.com',
  // Session recording and behaviour analytics
  'hotjar.com',
  'fullstory.com',
  'clarity.ms',
  'smartlook.com',
  'logrocket.com',
  'mouseflow.com',
  'inspectlet.com',
  'crazyegg.com',
  'luckyorange.com',
]);

/*
 * Every hostname-looking token in the text, so the denylist is matched on
 * host boundaries instead of on bare substrings.
 */
function hostTokens(text) {
  return text.match(/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}/gi) ?? [];
}

function deniedTrackerHost(text) {
  for (const token of hostTokens(text)) {
    const host = token.toLowerCase().replace(/\.$/, '');
    const denied = TRACKER_HOSTS.find(
      (entry) => host === entry || host.endsWith(`.${entry}`),
    );
    if (denied) {
      return { host };
    }
  }
  return null;
}

test('nessun host di tracciamento, pubblicità o registrazione sessione compare nel sito', () => {
  for (const file of shippedFilesOnDisk()) {
    const text = readFileSync(join(SITE, file), 'utf8');
    const hit = deniedTrackerHost(text);
    assert.ok(
      !hit,
      `${file} nomina un host in denylist: ${hit?.host ?? ''}`,
    );
  }
});

/*
 * The counter is one script and one fallback pixel. The script reads the
 * source, the region and the four clicks; the pixel in <noscript> counts a
 * reader without JavaScript and is never rendered when scripting is on. The
 * test pins both services and the privacy attributes so the line cannot
 * quietly become another vendor.
 */
test('c’è un solo contatore: uno script esterno e un pixel di riserva senza JavaScript', () => {
  const document = loadSite();

  const scripts = executableScripts(document);
  const external = scripts.filter((node) => node.hasAttribute('src'));
  assert.equal(
    external.length,
    1,
    'la pagina carica più di uno script esterno, o nessuno',
  );
  const script = external[0];
  const rawSrc = script.getAttribute('src') ?? '';
  assert.ok(rawSrc, 'lo script del contatore non ha src');
  const src = new URL(rawSrc);
  assert.equal(src.protocol, 'https:', 'lo script del contatore non usa HTTPS');
  assert.equal(
    src.hostname,
    'gc.zgo.at',
    `lo script non è su gc.zgo.at: ${src.hostname}`,
  );
  assert.equal(src.pathname, '/count.js', 'lo script non è count.js');

  const rawEndpoint = script.getAttribute('data-goatcounter') ?? '';
  assert.ok(rawEndpoint, 'lo script non ha l’endpoint del contatore');
  const endpoint = new URL(rawEndpoint);
  assert.equal(endpoint.protocol, 'https:', 'il contatore non usa HTTPS');
  assert.match(
    endpoint.hostname,
    /^[a-z0-9-]+\.goatcounter\.com$/,
    `il contatore non è su GoatCounter: ${endpoint.hostname}`,
  );
  assert.equal(endpoint.pathname, '/count', 'il contatore non usa /count');
  assert.ok(script.hasAttribute('async'), 'lo script del contatore non è async');
  assert.equal(script.textContent.trim(), '', 'lo script contiene codice inline');
  assert.equal(
    document.body.lastElementChild,
    script,
    'lo script non è l’ultimo elemento del corpo',
  );

  const counters = [
    ...document.querySelectorAll('img[src*="goatcounter.com/count"]'),
  ];
  assert.equal(counters.length, 1, 'la pagina non ha un pixel di riserva');

  const counter = counters[0];
  const fallback = counter.closest('noscript');
  assert.ok(fallback, 'il pixel di riserva non sta in noscript');
  assert.ok(
    document.querySelector('.colophon')?.contains(fallback),
    'il pixel di riserva non sta nel colophon',
  );

  const raw = counter.getAttribute('src') ?? '';
  assert.ok(raw, 'il pixel di riserva non ha src');
  const url = new URL(raw);
  assert.equal(url.protocol, 'https:', 'il pixel di riserva non usa HTTPS');
  assert.match(
    url.hostname,
    /^[a-z0-9-]+\.goatcounter\.com$/,
    `il pixel di riserva non è su GoatCounter: ${url.hostname}`,
  );
  assert.equal(url.pathname, '/count', 'il pixel di riserva non usa /count');
  assert.equal(
    url.searchParams.get('p'),
    '/',
    'il pixel di riserva non conta la pagina',
  );
  assert.equal(
    counter.getAttribute('alt'),
    '',
    'il pixel di riserva non è decorativo',
  );
  assert.equal(
    counter.getAttribute('width'),
    '1',
    'il pixel di riserva non è largo un pixel',
  );
  assert.equal(
    counter.getAttribute('height'),
    '1',
    'il pixel di riserva non è alto un pixel',
  );
  assert.equal(
    counter.getAttribute('referrerpolicy'),
    'no-referrer',
    'il pixel di riserva può inviare il Referer',
  );

  const externalImages = [...document.querySelectorAll('img')].filter((image) =>
    /^https?:\/\//i.test(image.getAttribute('src') ?? ''),
  );
  assert.equal(
    externalImages.length,
    1,
    'la pagina fa altre richieste immagine esterne',
  );
  assert.equal(
    externalImages[0],
    counter,
    'la richiesta immagine esterna non è il pixel di riserva',
  );
});

test('i quattro link misurano il clic: la mappa, la locandina, Instagram e Facebook', () => {
  const document = loadSite();
  const clickable = [...document.querySelectorAll('[data-goatcounter-click]')];
  assert.equal(
    clickable.length,
    4,
    'la pagina non misura esattamente quattro clic',
  );

  const map = document.querySelector('a[href^="https://www.google.com/maps/"]');
  assert.ok(map, 'manca il link alla mappa');
  assert.equal(map.getAttribute('data-goatcounter-click'), 'apri-mappa');
  assert.equal(map.getAttribute('data-goatcounter-title'), 'Apri la mappa');

  const download = document.querySelector('a[download]');
  assert.ok(download, 'manca il link alla locandina');
  assert.equal(
    download.getAttribute('data-goatcounter-click'),
    'scarica-locandina',
  );
  assert.equal(
    download.getAttribute('data-goatcounter-title'),
    'Scarica la locandina',
  );

  const profiles = PROFILES.map(({ name, href, click, title }) => {
    const anchor = document.querySelector(`a[href="${href}"]`);
    assert.ok(anchor, `manca il link a ${name}`);
    assert.equal(
      anchor.getAttribute('data-goatcounter-click'),
      click,
      `il clic su ${name} non è misurato come ${click}`,
    );
    assert.equal(
      anchor.getAttribute('data-goatcounter-title'),
      title,
      `il clic su ${name} non è intitolato "${title}"`,
    );
    return anchor;
  });

  // The two profiles are the band's last actions, after the Locandina.
  const actions = [...document.querySelectorAll('.band__actions a')];
  assert.deepEqual(
    actions.slice(-2),
    profiles,
    'i profili non chiudono le azioni della banda dopo la Locandina',
  );
  assert.equal(
    actions[actions.length - 3],
    download,
    'i profili non seguono il download della Locandina',
  );
});

/*
 * The two profile actions are icon-only: the anchor carries the name, the
 * glyph is decoration. The glyph is inline SVG in `currentColor`, so the band's
 * ink roles reach it and the page makes no request for it.
 */
test('i profili sono icone in linea, senza testo visibile e con nome accessibile', () => {
  const document = loadSite();

  for (const { href, name } of PROFILES) {
    const anchor = document.querySelector(`a[href="${href}"]`);
    assert.ok(anchor, `manca il link a ${name}`);
    assert.ok(
      document.querySelector('.band__actions').contains(anchor),
      `il link a ${name} non sta nelle azioni della banda`,
    );
    assert.equal(
      anchor.getAttribute('target'),
      '_blank',
      `il link a ${name} non si apre in un nuovo contesto`,
    );
    assert.equal(
      anchor.getAttribute('rel'),
      'noopener noreferrer',
      `il link a ${name} non è isolato dal contesto che apre`,
    );
    assert.equal(
      accessibleName(document, anchor),
      name,
      `il link a ${name} non ha il nome accessibile "${name}"`,
    );
    assert.equal(
      normalize(anchor.textContent),
      '',
      `il link a ${name} porta testo visibile`,
    );
    assert.equal(
      anchor.querySelectorAll('img, picture, object, embed').length,
      0,
      `il link a ${name} carica un'immagine invece di un'icona in linea`,
    );

    const icon = anchor.querySelector('svg');
    assert.ok(icon, `il link a ${name} non contiene un'icona SVG`);
    assert.equal(
      [...anchor.children].filter(
        (child) => child.tagName.toLowerCase() === 'svg',
      ).length,
      1,
      `il link a ${name} non ha una sola icona in linea`,
    );
    assert.equal(
      icon.getAttribute('aria-hidden'),
      'true',
      `l'icona di ${name} non è nascosta alle tecnologie assistive`,
    );
    assert.equal(
      icon.getAttribute('focusable'),
      'false',
      `l'icona di ${name} può ricevere il focus`,
    );

    const shapes = [
      ...icon.querySelectorAll('path, circle, rect, line, polyline, polygon'),
    ];
    assert.ok(shapes.length > 0, `l'icona di ${name} non disegna nulla`);
    for (const shape of shapes) {
      const inks = [shape.getAttribute('fill'), shape.getAttribute('stroke')]
        .filter((ink) => ink && ink !== 'none');
      assert.ok(inks.length > 0, `l'icona di ${name} non inchiostra una forma`);
      for (const ink of inks) {
        assert.equal(
          ink,
          'currentColor',
          `l'icona di ${name} non inchiostra con currentColor: ${ink}`,
        );
      }
      assert.doesNotMatch(
        shape.outerHTML,
        /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/,
        `l'icona di ${name} porta un colore grezzo`,
      );
    }
    assert.doesNotMatch(
      icon.outerHTML,
      /<(?:image|use)\b|\bhref=|\bxlink:href=|url\(|https?:\/\//i,
      `l'icona di ${name} richiede una risorsa fuori da sé`,
    );
    assert.equal(
      anchor.querySelectorAll('[src], [srcset]').length,
      0,
      `il link a ${name} nomina una risorsa`,
    );
  }
});

test('i profili hanno un bersaglio di almeno 44 px e restano azioni della banda', () => {
  const css = stripCssComments(servedStylesheet());

  const groupRule = css.match(/\.band__social\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(groupRule, 'i profili non hanno un gruppo nella banda');
  assert.match(
    groupRule,
    /(?:^|;)\s*display\s*:\s*flex/,
    'i profili non stanno in fila, come un gruppo di icone',
  );
  assert.match(
    groupRule,
    /(?:^|;)\s*gap\s*:\s*var\(--space-3\)/,
    'i profili non hanno la spaziatura delle azioni',
  );

  const targetRule =
    css.match(/\.band__social\s+a\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(targetRule, 'i profili non hanno una regola di bersaglio');
  const inline = targetRule.match(
    /(?:^|;)\s*(?:min-)?inline-size\s*:\s*(\d+)px/,
  );
  assert.ok(inline, 'il bersaglio dei profili non dichiara la larghezza');
  assert.ok(
    Number(inline[1]) >= 44,
    `il bersaglio dei profili è largo ${inline[1]} px, sotto i 44`,
  );
  const block = targetRule.match(
    /(?:^|;)\s*(?:min-)?block-size\s*:\s*(\d+)px/,
  );
  assert.ok(block, 'il bersaglio dei profili non dichiara l’altezza');
  assert.ok(
    Number(block[1]) >= 44,
    `il bersaglio dei profili è alto ${block[1]} px, sotto i 44`,
  );
  assert.match(targetRule, /(?:^|;)\s*display\s*:\s*inline-flex/, 'l’icona non è centrata nel bersaglio');
  assert.match(targetRule, /(?:^|;)\s*align-items\s*:\s*center/, 'l’icona non è centrata in verticale');
  assert.match(targetRule, /(?:^|;)\s*justify-content\s*:\s*center/, 'l’icona non è centrata in orizzontale');
  // The typographic actions keep room between the text and the rule; the icon
  // resets it, or the inherited space would push the glyph off centre.
  assert.match(
    targetRule,
    /(?:^|;)\s*padding-block-end\s*:\s*0/,
    'il bersaglio dei profili eredita lo spazio del testo e decentra l’icona',
  );

  // The band's ink shift is what hover and focus do to its actions, and the
  // glyph reads `currentColor`, so the shift reaches it without a rule of its
  // own.
  const hoverRule =
    css.match(
      /\.band__actions a:hover,\s*\.band__actions a:focus-visible\s*\{([^}]*)\}/s,
    )?.[1] ?? '';
  assert.ok(hoverRule, 'le azioni della banda non hanno uno stato di hover');
  assert.match(
    hoverRule,
    /(?:^|;)\s*color\s*:\s*var\(--link-hover\)/,
    'hover e focus non cambiano l’inchiostro dell’azione',
  );
});

test('il colophon dichiara il contatore e dove leggere l’informativa', () => {
  const document = loadSite();
  const line = document.querySelector('.colophon .colophon__counter');
  assert.ok(line, 'il colophon non dichiara il contatore');
  assert.match(
    normalize(line.textContent),
    /Le visite sono contate senza cookie da GoatCounter/i,
    'la dichiarazione non dice che il contatore è senza cookie',
  );
  const link = line.querySelector(
    'a[href="https://www.goatcounter.com/help/privacy"]',
  );
  assert.ok(link, 'la dichiarazione non linka l’informativa del contatore');
  assert.match(
    normalize(link.textContent),
    /informativa/i,
    'il link non dice che porta all’informativa',
  );
  const rel = (link.getAttribute('rel') ?? '').split(/\s+/);
  assert.ok(rel.includes('noopener'), 'il link non ha rel="noopener"');
  assert.ok(rel.includes('noreferrer'), 'il link non ha rel="noreferrer"');
  assert.equal(
    link.getAttribute('target'),
    '_blank',
    'il link non apre un nuovo contesto',
  );
});

test('il contatore è fuori dal flusso e invisibile', () => {
  const css = stripCssComments(servedStylesheet());
  const rule = css.match(/\.counter\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(rule, /position:\s*absolute/, 'il contatore resta nel flusso');
  assert.match(rule, /clip-path:\s*inset\(50%\)/, 'il contatore è visibile');
});

test('la pagina non promette nulla che il comitato non abbia deciso', () => {
  const document = loadSite();
  const text = wholeDocumentText(document);
  const html = readFileSync(join(SITE, 'index.html'), 'utf8');

  for (const phrase of [
    'ingresso',
    'entrata',
    'in via di definizione',
    'da definire',
    'da decidere',
    'lorem ipsum',
    'placeholder',
    'prossimamente',
    'tbd',
    'todo',
    'xxx',
  ]) {
    assert.ok(!text.includes(phrase), `testo non ammesso: "${phrase}"`);
  }

  /*
   * La lista dei vini è pubblicata, quindi la promessa che la annunciava è
   * uscita dalla pagina: senza i vini nei pannelli, la frase non deve tornare
   * né come promessa né come formula d'attesa.
   */
  assert.doesNotMatch(
    text,
    /lista dei vini arriver/i,
    'la pagina promette ancora una lista dei vini che ora pubblica',
  );

  assert.doesNotMatch(html, /mailto:|tel:/i, 'la pagina espone un contatto');
  assert.doesNotMatch(
    text,
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
    'la pagina contiene un indirizzo email',
  );
  for (const phone of [
    /\+\d{1,3}[\s.\-/]?\(?\d{1,4}\)?[\s.\-/]?\d{3,}/,
    /\b0\d{1,4}[\s.\-/]\d{5,}\b/,
    /\b3\d{2}[\s.\-/]?\d{6,7}\b/,
  ]) {
    assert.doesNotMatch(text, phone, 'la pagina contiene un numero di telefono');
  }
});

test('la data sta fra l’immagine di apertura e la fotografia della cantina, che precede la prosa', () => {
  const document = loadSite();
  const header = document.querySelector('header');
  const hero = document.querySelector('.hero-photo picture img');
  const date = document.querySelector('section[aria-label="Data e ora"]');
  const band = document.querySelector('.photo-band');
  const picture = band?.querySelector('picture');
  const photo = picture?.querySelector('img');
  const prose = document.querySelector('.cantina');
  const page = document.querySelector('main.page');

  assert.ok(header, 'manca la testata della pagina');
  assert.ok(hero, 'manca l’immagine di apertura');
  assert.ok(date, 'manca il blocco della data');
  assert.ok(picture, 'la fotografia della cantina non è servita dentro un elemento picture');
  assert.ok(photo, 'manca la fotografia della cantina');
  assert.ok(prose, 'manca la prosa delle Cantine');
  assert.ok(page, 'manca la pagina');

  const elements = [...document.querySelectorAll('*')];
  const headerAt = elements.indexOf(header);
  const heroAt = elements.indexOf(hero);
  const photoAt = elements.indexOf(photo);
  const dateAt = elements.indexOf(date);
  const proseAt = elements.indexOf(prose);
  assert.ok(headerAt < heroAt, 'l’immagine di apertura non segue la testata');
  assert.ok(heroAt < dateAt, 'la data non segue l’immagine di apertura');
  assert.ok(dateAt < photoAt, 'la fotografia della cantina non segue la data');
  assert.ok(photoAt < proseAt, 'la fotografia della cantina non precede la prosa');
  for (const element of [header, hero, date, photo, prose]) {
    assert.ok(
      page.contains(element),
      'un blocco della pagina non è dentro la colonna',
    );
  }

  const alt = normalize(photo.getAttribute('alt') ?? '');
  assert.equal(
    alt,
    PHOTO_ALT,
    'la descrizione della fotografia non è quella approvata',
  );
  assert.ok(
    !/Turania/i.test(alt),
    'la descrizione della fotografia la presenta come un luogo reale',
  );
  assert.equal(photo.getAttribute('width'), '1200');
  assert.equal(photo.getAttribute('height'), '756');

  const webp = picture.querySelector('source[srcset]');
  assert.ok(webp, 'manca la sorgente WebP della fotografia');
  assert.equal(webp.getAttribute('type'), 'image/webp');

  const jpeg = siteFileFor(photo.getAttribute('src'));
  assert.match(jpeg.url.pathname, /\.jpe?g$/i, 'il ripiego non è un JPEG');
  assert.deepEqual(
    jpegSize(jpeg.file),
    { width: 1200, height: 756 },
    'il JPEG della fotografia non è 1200×756',
  );

  const webpSource = webp.getAttribute('srcset').trim().split(/\s+/)[0];
  const webpFile = siteFileFor(webpSource).file;
  const webpBytes = readFileSync(webpFile);
  assert.equal(webpBytes.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(webpBytes.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(webpBytes.length > 0, 'il WebP della fotografia è vuoto');
});

test('la fotografia della cantina offre una sorgente di almeno 2048 px e dichiara la misura della pagina', () => {
  const document = loadSite();
  const picture = document.querySelector('.photo-band picture');
  const photo = picture?.querySelector('img');
  assert.ok(picture, 'la fotografia non è servita dentro un elemento picture');
  assert.ok(photo, 'manca la fotografia');

  const jpegCandidates = parseSrcset(photo.getAttribute('srcset') ?? '');
  const largeJpeg = wideCandidates(photo.getAttribute('srcset') ?? '');
  assert.ok(
    largeJpeg.length > 0,
    'la fotografia non offre un JPEG di almeno 2048 px',
  );

  for (const candidate of largeJpeg) {
    const { file, url } = siteFileFor(candidate.url);
    assert.match(url.pathname, /\.jpe?g$/i, 'la sorgente grande non è un JPEG');
    const frame = jpegFrame(readFileSync(file));
    assert.ok(
      frame.width >= 2048,
      `il JPEG grande dichiara ${candidate.width}w ma misura ${frame.width} px`,
    );
    assert.equal(
      frame.components,
      3,
      'il JPEG grande non è RGB: la fotografia è un’immagine CMYK',
    );
    assert.ok(
      Math.abs(frame.width / frame.height - 1200 / 756) < 0.002,
      'il JPEG grande non mantiene l’inquadratura approvata',
    );
  }

  const webp = picture.querySelector('source[type="image/webp"][srcset]');
  assert.ok(webp, 'manca la sorgente WebP della fotografia');
  const largeWebp = wideCandidates(webp.getAttribute('srcset'));
  assert.ok(
    largeWebp.length > 0,
    'la sorgente WebP non offre un candidato di almeno 2048 px',
  );
  for (const candidate of largeWebp) {
    const bytes = readFileSync(siteFileFor(candidate.url).file);
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(bytes.length > 0, 'il WebP grande della fotografia è vuoto');
  }

  assert.equal(
    webp.getAttribute('sizes'),
    PHOTO_SIZES,
    'la sorgente non dichiara la larghezza della pagina',
  );
  assert.equal(
    photo.getAttribute('sizes'),
    PHOTO_SIZES,
    'il ripiego non dichiara la larghezza della pagina',
  );

  assert.deepEqual(
    jpegSize(siteFileFor(photo.getAttribute('src')).file),
    { width: 1200, height: 756 },
    'il ripiego stretto non è più la copia 1200×756',
  );
  assert.ok(
    jpegCandidates.some((candidate) => candidate.width === 1200),
    'la copia 1200 non è più offerta come candidato stretto',
  );
});

test('il sito non spedisce alcuna immagine di strappo', () => {
  const files = shippedFiles();
  const tearImages = files.filter(
    (file) =>
      /\.(?:png|jpe?g|webp|gif|avif|svg)$/i.test(file) &&
      /(?:tear|fibra|fiber|strappo|edge)/i.test(file.split('/').pop()),
  );

  assert.deepEqual(
    tearImages,
    [],
    `il sito contiene un'immagine di strappo: ${tearImages.join(', ')}`,
  );
});

test('la fotografia tiene la banda 303:191 e un solo strappo misurato sulla banda', () => {
  const css = stripCssComments(servedStylesheet());

  assert.match(
    css,
    /\.photo-frame\s*\{[^}]*aspect-ratio:\s*303\s*\/\s*191/s,
    'la fotografia non tiene la banda 303:191 della stampa',
  );

  /*
   * The print's tear is a fraction of the band's WIDTH. It must be measured
   * against the photograph band itself, not the viewport: the band declares
   * inline-size containment and the teeth are cqw offsets. Without that, the
   * teeth would compress on a phone and swell on a wide screen.
   */
  assert.match(
    css,
    /\.photo-band\s*\{[^}]*container-type:\s*inline-size/s,
    'la banda della fotografia non è un contenitore di larghezza: lo strappo non ha riferimento',
  );

  // Exactly one torn edge on the page, and it is the photograph's lower edge.
  assert.equal(
    [...css.matchAll(/clip-path:\s*polygon\(/g)].length,
    1,
    'la pagina non ha esattamente uno strappo',
  );
  const rule = css.match(
    /\.photo-frame\s*\{[^}]*?clip-path:\s*(polygon\([^;]+\));/s,
  );
  assert.ok(rule, 'lo strappo non è sul bordo della fotografia');
  const polygon = rule[1];

  assert.match(
    polygon,
    /cqw/,
    'lo strappo non è espresso contro la larghezza della banda',
  );
  assert.doesNotMatch(
    polygon,
    /\d(?:vw|vh|vmin|vmax)\b/,
    'lo strappo usa ancora la larghezza del viewport',
  );

  const points = [...polygon.matchAll(/(-?[\d.]+%)\s+(-?[\d.]+%|calc\([^)]+\))/g)].map(
    ([, x, y]) => ({ x, y }),
  );
  assert.ok(points.length > 10, 'lo strappo non è abbastanza fine per una carta');

  assert.equal(points[0].x, '0%', 'lo strappo non parte dall’angolo in alto a sinistra');
  assert.equal(points[0].y, '0%', 'il bordo superiore non è dritto');
  assert.equal(points[1].x, '100%', 'il bordo superiore non arriva a destra');
  assert.equal(points[1].y, '0%', 'il bordo superiore non è dritto');

  // One edge is torn: every point after the two top corners sits on the lower
  // edge, offset from it by a length in cqw — 1% of the band's inline size.
  for (const point of points.slice(2)) {
    assert.match(
      point.y,
      /^calc\(100%\s*-\s*[\d.]+cqw\)$/,
      'un punto dello strappo non è sul bordo inferiore o non è misurato sulla banda',
    );
    assert.ok(
      Number.parseFloat(point.x) >= 0 && Number.parseFloat(point.x) <= 100,
      'lo strappo esce dalla larghezza della banda',
    );
  }
});

/*
 * The opening photograph is the cover. It shares the page's first row with
 * the masthead, which sits at its foot, inside the shell, on a bordeaux scrim.
 * The masthead reads the on-photo roles; both were measured on the crop's
 * brightest pixel behind it, not assumed. On a phone the crop keeps 4:5; from
 * 64 rem it widens to a cover.
 */
test('l’immagine di apertura è la copertina, con la testata su una velatura bordeaux', () => {
  const document = loadSite();
  const css = stripCssComments(servedStylesheet());
  const layout = layerBlock(css, 'layout');
  const components = layerBlock(css, 'components');

  const hero = document.querySelector('.hero-photo');
  const header = document.querySelector('header.masthead');
  assert.ok(hero, 'manca l’immagine di apertura');
  assert.ok(header, 'manca la testata');

  // The two share the first row: the signature is set on the photograph.
  const shared =
    layout.match(/\.masthead,\s*\.hero-photo\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(shared, 'la testata e l’apertura non condividono una regola');
  assert.match(
    shared,
    /grid-row:\s*1\s*;/,
    'la testata e l’apertura non condividono la riga',
  );
  assert.match(
    shared,
    /grid-column:\s*1\s*;/,
    'la testata e l’apertura non condividono la colonna',
  );

  // The masthead is the later layer, at the photograph's foot, on the shell.
  const mastheadLayer = layout.match(/\.masthead\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    mastheadLayer,
    /z-index:\s*2\s*;/,
    'la testata non sta sopra l’immagine',
  );
  assert.match(
    mastheadLayer,
    /align-self:\s*end\s*;/,
    'la testata non sta in basso sulla copertina',
  );
  assert.match(
    mastheadLayer,
    /padding-inline:\s*var\(--shell-pad\)/,
    'la testata non sta sulla shell della pagina',
  );

  // The scrim: bordeaux rising from the foot of the photograph, anchored to
  // the masthead so it holds behind the type at every width.
  const scrim = components.match(/\.masthead::before\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(scrim, 'manca la velatura della copertina');
  assert.match(
    scrim,
    /linear-gradient\(\s*to top/,
    'la velatura non sale dal piede della fotografia',
  );
  assert.match(
    scrim,
    /color-mix\(in srgb,\s*var\(--strong\)\s*86%,\s*transparent\)/,
    'la velatura non è il bordeaux della superficie forte',
  );
  assert.match(
    scrim,
    /inset-block:\s*calc\(-1\s*\*\s*var\(--space-8\)\)\s*0/,
    'la velatura non è ancorata alla testata e scende con essa',
  );
  assert.match(scrim, /z-index:\s*-1\s*;/, 'la velatura non sta dietro la testata');
  assert.match(scrim, /pointer-events:\s*none/, 'la velatura intercetta il puntatore');

  // The masthead takes the on-photo roles: cream and cream-light, measured on
  // the crop's brightest pixel.
  const mastheadInk = components.match(/\.masthead\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    mastheadInk,
    /--ink:\s*var\(--on-photo\)/,
    'la testata non legge l’inchiostro della copertina',
  );
  assert.match(
    mastheadInk,
    /--ink-muted:\s*var\(--on-photo-soft\)/,
    'il sottotitolo non legge l’inchiostro attenuato della copertina',
  );
  const tokens = layerBlock(css, 'tokens');
  for (const role of ['on-photo', 'on-photo-soft']) {
    assert.match(
      tokens,
      new RegExp(`--${role}\\s*:\\s*var\\(--[a-z-]+\\)\\s*;`),
      `manca il ruolo --${role}`,
    );
  }

  // The scrim's weakest stop is measured, not assumed: both on-photo roles
  // must clear AA over the scrim composited on a pure-white photograph pixel.
  const scrimAlphas = [...scrim.matchAll(/var\(--strong\)\s*(\d+)%/g)].map(
    (match) => Number(match[1]),
  );
  assert.ok(scrimAlphas.length >= 2, 'la velatura non dichiara le sue fermate');
  const hold = Math.min(...scrimAlphas) / 100;
  const bordeaux = rgb(paletteToken('bordeaux'));
  const scrimOnWhite = `#${['r', 'g', 'b']
    .map((channel) =>
      Math.round(hold * bordeaux[channel] + (1 - hold) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
  for (const role of ['cream', 'cream-light']) {
    assert.ok(
      contrastRatio(paletteToken(role), scrimOnWhite) >= 4.5,
      `il ${role} sulla velatura non raggiunge il rapporto 4.5:1`,
    );
  }

  // The crops: the phone's 4:5, the desktop's wide cover.
  assert.match(
    components,
    /\.hero-photo img\s*\{[^}]*aspect-ratio:\s*4\s*\/\s*5/s,
    'l’immagine di apertura non è ritagliata 4:5 sul telefono',
  );
  assert.match(
    desktopComposition(css),
    /\.hero-photo img\s*\{[^}]*aspect-ratio:\s*3\s*\/\s*2/s,
    'la copertina desktop non ha il ritaglio largo',
  );
});

test('l’immagine di apertura è il grappolo, servito in tre misure e descritto', () => {
  const document = loadSite();
  const hero = document.querySelector('.hero-photo picture img');
  assert.ok(hero, 'manca l’immagine di apertura');

  assert.equal(hero.getAttribute('src'), '/assets/img/svino-uva-768.jpg');
  assert.equal(hero.getAttribute('width'), '768');
  assert.equal(hero.getAttribute('height'), '1024');
  assert.equal(normalize(hero.getAttribute('alt') ?? ''), HERO_ALT);
  assert.ok(
    !/Turania/i.test(hero.getAttribute('alt') ?? ''),
    'l’immagine di apertura è presentata come un luogo reale',
  );

  const webp = document.querySelector(
    '.hero-photo source[type="image/webp"][srcset]',
  );
  assert.ok(webp, 'manca la sorgente WebP dell’apertura');
  assert.equal(webp.getAttribute('sizes'), HERO_SIZES);
  assert.equal(hero.getAttribute('sizes'), HERO_SIZES);

  const candidates = parseSrcset(hero.getAttribute('srcset') ?? '');
  assert.deepEqual(
    candidates.map((candidate) => candidate.width),
    [768, 1152, 1536],
    'l’apertura non è servita nelle tre misure dell’ingrandimento',
  );
  assert.deepEqual(
    parseSrcset(webp.getAttribute('srcset')).map((candidate) => candidate.width),
    [768, 1152, 1536],
    'le copie WebP non seguono le misure del JPEG',
  );

  for (const candidate of candidates) {
    const { file, url } = siteFileFor(candidate.url);
    assert.match(url.pathname, /\.jpe?g$/i, 'una copia dell’apertura non è un JPEG');
    const frame = jpegFrame(readFileSync(file));
    assert.equal(
      frame.width,
      candidate.width,
      'la copia dichiarata non ha la larghezza dichiarata',
    );
    assert.equal(frame.components, 3, 'l’apertura non è RGB');
    assert.ok(
      Math.abs(frame.width / frame.height - 3 / 4) < 0.002,
      'l’apertura non tiene il 3:4 del grappolo',
    );
  }

  for (const candidate of parseSrcset(webp.getAttribute('srcset'))) {
    const bytes = readFileSync(siteFileFor(candidate.url).file);
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
  }
});

test('la galleria chiude la pagina con quattro fotografie descritte e leggere', () => {
  const document = loadSite();
  const gallery = document.querySelector('.gallery');
  const prose = document.querySelector('.cantina');
  const band = document.querySelector('footer.band');
  assert.ok(gallery, 'manca la galleria delle cantine');
  assert.ok(prose, 'manca la prosa delle Cantine');
  assert.ok(band, 'manca la banda che chiude la pagina');

  const elements = [...document.querySelectorAll('*')];
  const proseAt = elements.indexOf(prose);
  const galleryAt = elements.indexOf(gallery);
  const bandAt = elements.indexOf(band);
  assert.ok(proseAt < galleryAt, 'la galleria non segue la prosa');
  assert.ok(galleryAt < bandAt, 'la galleria non precede la banda');

  // No visible copy joins the photographs: no heading, no caption.
  assert.equal(gallery.querySelector('h2, h3, figcaption'), null);

  const frames = [...gallery.querySelectorAll('figure.gallery__frame')];
  assert.equal(frames.length, GALLERY_PHOTOS.length, 'la galleria non ha quattro fotografie');
  const wide = frames.filter((frame) => frame.classList.contains('gallery__frame--wide'));
  assert.equal(wide.length, 1, 'la galleria non ha una sola fotografia orizzontale');
  assert.equal(
    gallery.querySelectorAll('.gallery__row figure.gallery__frame').length,
    GALLERY_PHOTOS.length - 1,
    'le fotografie verticali non stanno tutte nella fila',
  );

  const images = frames.map((frame) => frame.querySelector('picture img'));
  for (const [index, image] of images.entries()) {
    const photo = GALLERY_PHOTOS[index];
    assert.ok(image, `manca la fotografia ${photo.src}`);
    assert.equal(
      normalize(image.getAttribute('alt') ?? ''),
      photo.alt,
      `la descrizione della fotografia ${photo.src} non è quella approvata`,
    );
    assert.ok(
      !/Turania/i.test(image.getAttribute('alt') ?? ''),
      'una fotografia della galleria è presentata come un luogo reale',
    );
    assert.equal(image.getAttribute('width'), String(photo.width));
    assert.equal(image.getAttribute('height'), String(photo.height));
    assert.equal(image.getAttribute('loading'), 'lazy', 'una fotografia non è caricata sotto la piega');
    assert.equal(image.getAttribute('decoding'), 'async', 'una fotografia non decodifica in asincrono');
    assert.equal(image.getAttribute('fetchpriority'), null, 'una fotografia contende la priorità alla copertina');

    const picture = image.closest('picture');
    const webp = picture.querySelector('source[type="image/webp"][srcset]');
    assert.ok(webp, `manca la sorgente WebP di ${photo.src}`);
    assert.ok(
      siteFileFor(webp.getAttribute('srcset')).file === siteFileFor(photo.webp).file,
      `la sorgente WebP di ${photo.src} non è quella dichiarata`,
    );

    const jpeg = siteFileFor(image.getAttribute('src'));
    assert.match(jpeg.url.pathname, /\.jpe?g$/i, `il ripiego di ${photo.src} non è un JPEG`);
    const frame = jpegFrame(readFileSync(jpeg.file));
    assert.deepEqual(
      { width: frame.width, height: frame.height, components: frame.components },
      { width: photo.width, height: photo.height, components: 3 },
      `il JPEG di ${photo.src} non è RGB ${photo.width}×${photo.height}`,
    );

    const webpBytes = readFileSync(siteFileFor(photo.webp).file);
    assert.equal(webpBytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(webpBytes.subarray(8, 12).toString('ascii'), 'WEBP');
  }

  // The gallery adds no torn edge and no panel: only the Cantina band tears.
  const css = stripCssComments(servedStylesheet());
  const galleryRules = layerBlock(css, 'layout').match(/\.gallery[\s\S]*?(?=\n\s*\})/)?.[0] ?? '';
  assert.doesNotMatch(galleryRules, /clip-path/, 'la galleria si arroga uno strappo');

  // On a phone the row is a pair and the last portrait closes it at full
  // width. The condition is the gallery's own content box, not a viewport
  // threshold: assertDesktopComposition guards the page's breakpoints.
  const layout = layerBlock(css, 'layout');
  assert.match(
    layout,
    /\.gallery\s*\{[^}]*container-type:\s*inline-size/,
    'la galleria non è un contenitore: la sua composizione da telefono guarderebbe il viewport',
  );
  const phone = atRuleBlocks(layout, '@container\\s*\\(max-width:\\s*37rem\\)');
  assert.equal(phone.length, 1, 'la galleria non ha una composizione da telefono');
  const phoneRules = layout.slice(phone[0].start, phone[0].end + 1);
  assert.match(
    phoneRules,
    /\.gallery__row\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
    'la fila delle verticali resta a una colonna sul telefono',
  );
  assert.match(
    phoneRules,
    /\.gallery__row\s*>\s*\.gallery__frame:last-child\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/,
    'l’ultima fotografia non chiude la galleria a piena larghezza',
  );

  const preloads = [...document.querySelectorAll('link[rel~="preload"]')];
  assert.equal(
    preloads.filter((link) => /svino-(?:uva|botte|cantina-vale|cantina-pietro|torchio)/.test(link.getAttribute('href') ?? '')).length,
    0,
    'una fotografia della galleria è precaricata',
  );
});

test('le cartoline d’epoca stanno fra il Mercatino e la galleria, senza didascalie visibili', () => {
  const document = loadSite();
  const section = document.querySelector('section.cartoline');
  const market = document.querySelector('section.mercatino');
  const gallery = document.querySelector('.gallery');
  assert.ok(section, 'mancano le cartoline d’epoca');
  assert.ok(market, 'manca il Mercatino');
  assert.ok(gallery, 'manca la galleria');

  assert.equal(
    section.getAttribute('aria-label'),
    "Cartoline d'epoca di Turania",
    'la regione delle cartoline non ha il suo nome accessibile',
  );

  // The chapter sits between the Mercatino and the gallery: the old village,
  // then today's cellars.
  const elements = [...document.querySelectorAll('*')];
  const marketAt = elements.indexOf(market);
  const sectionAt = elements.indexOf(section);
  const galleryAt = elements.indexOf(gallery);
  assert.ok(marketAt < sectionAt, 'le cartoline non seguono il Mercatino');
  assert.ok(sectionAt < galleryAt, 'le cartoline non precedono la galleria');

  // The postcards carry their own printed lettering; the page adds no word.
  assert.equal(
    section.querySelector('h1, h2, h3, figcaption'),
    null,
    'le cartoline portano un titolo o una didascalia visibile',
  );
  assert.equal(
    normalize(section.textContent ?? ''),
    '',
    'le cartoline portano parole oltre alle immagini',
  );

  const sheet = section.querySelector('.cartoline__sheet');
  assert.ok(sheet, 'manca il foglio delle cartoline');
  const cards = [...sheet.querySelectorAll('figure.cartolina')];
  assert.equal(cards.length, POSTCARDS.length, 'le cartoline non sono otto');
  assert.equal(POSTCARDS.length, 8, 'il set delle cartoline cambia senza decisione');

  const images = cards.map((card) => card.querySelector('picture img'));
  for (const [index, image] of images.entries()) {
    const card = POSTCARDS[index];
    assert.ok(image, `manca la cartolina ${card.src}`);
    assert.equal(
      normalize(image.getAttribute('alt') ?? ''),
      card.alt,
      `la descrizione della cartolina ${card.src} non è quella approvata`,
    );
    assert.equal(image.getAttribute('width'), String(card.width));
    assert.equal(image.getAttribute('height'), String(card.height));
    assert.equal(image.getAttribute('loading'), 'lazy', 'una cartolina non è caricata sotto la piega');
    assert.equal(image.getAttribute('decoding'), 'async', 'una cartolina non decodifica in asincrono');
    assert.equal(image.getAttribute('fetchpriority'), null, 'una cartolina contende la priorità alla copertina');

    const picture = image.closest('picture');
    const webp = picture.querySelector('source[type="image/webp"][srcset]');
    assert.ok(webp, `manca la sorgente WebP di ${card.src}`);
    assert.ok(
      siteFileFor(webp.getAttribute('srcset')).file === siteFileFor(card.webp).file,
      `la sorgente WebP di ${card.src} non è quella dichiarata`,
    );

    const jpeg = siteFileFor(image.getAttribute('src'));
    const frame = jpegFrame(readFileSync(jpeg.file));
    assert.deepEqual(
      { width: frame.width, height: frame.height, components: frame.components },
      { width: card.width, height: card.height, components: 3 },
      `il JPEG di ${card.src} non è RGB ${card.width}×${card.height}`,
    );

    const webpBytes = readFileSync(siteFileFor(card.webp).file);
    assert.equal(webpBytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(webpBytes.subarray(8, 12).toString('ascii'), 'WEBP');
  }

  const css = stripCssComments(servedStylesheet());
  const cardRule = css.match(/\.cartolina\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(cardRule, /background:\s*var\(--card-paper\)/, 'la cartolina non ha la sua carta');
  assert.match(
    cardRule,
    /border:\s*1px solid var\(--card-rule\)/,
    'la cartolina non ha il suo filetto',
  );
  assert.match(cardRule, /padding:/, 'la cartolina non ha il margine intorno alla fotografia');
  assert.match(
    cardRule,
    /transform:\s*rotate\(var\(--card-tilt\)\)/,
    'la cartolina sta dritta: non è posata',
  );
  assert.doesNotMatch(cardRule, /border-radius\s*:/, 'la cartolina ha angoli arrotondati: è un pannello');

  // No crop, ever: the printed captions live at the photograph's edges.
  const imageRule = css.match(/\.cartolina img\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(imageRule, /block-size:\s*auto/, 'la fotografia della cartolina è ritagliata');
  assert.doesNotMatch(imageRule, /object-fit/, 'la fotografia della cartolina è ritagliata');

  // The cards are furniture, not controls: no pointer state anywhere.
  assert.doesNotMatch(
    css,
    /\.cartolina[^{}]*:(?:hover|focus|active)/,
    'la cartolina promette un’interazione che non ha',
  );

  // On a phone the sheet is one column; the scatter is the desktop composition.
  const layout = layerBlock(css, 'layout');
  const sheetRule =
    layout.match(/\.cartoline__sheet\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    sheetRule,
    /grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    'sul telefono le cartoline non stanno in colonna',
  );
  // The column is spaced by the cards, not by one gap between all of them:
  // each card's lead is its own, so the sheet carries no row gap.
  assert.match(
    sheetRule,
    /gap:\s*0/,
    'la colonna del telefono torna a un passo unico tra le cartoline',
  );
  const desktop = desktopComposition(css);
  assert.match(
    desktop,
    /\.cartoline__sheet\s*\{[^}]*grid-template-columns:\s*repeat\(16,/s,
    'la composizione desktop delle cartoline non è il foglio a sedici colonne',
  );
  for (let index = 1; index <= POSTCARDS.length; index += 1) {
    assert.match(
      desktop,
      new RegExp(
        `\\.cartoline__sheet\\s*>\\s*\\.cartolina:nth-child\\(${index}\\)\\s*\\{[^}]*grid-column:\\s*\\d+\\s*\\/\\s*(?:-1|span\\s+\\d+)[^}]*grid-row:\\s*[123]`,
        's',
      ),
      `la cartolina ${index} non ha un posto nel foglio desktop`,
    );
  }

  // The scatter is cards laid on the paper, not a grid: the eight do not share
  // one width. Three distinct spans are enough to prove the sizes vary; what
  // matters is that no row is a set of equal columns.
  const spans = new Set(
    [...desktop.matchAll(
      /\.cartoline__sheet\s*>\s*\.cartolina:nth-child\(\d+\)\s*\{[^}]*grid-column:\s*\d+\s*\/\s*(?:-1|span\s+(\d+))/gs,
    )].map((match) => match[1] ?? 'rest'),
  );
  assert.ok(
    spans.size >= 3,
    'le cartoline del foglio desktop hanno tutte la stessa larghezza',
  );

  // The phone column and the two-up spread are laid out the same way: every
  // card carries its own offsets. They live in the components layer beside the
  // card, because the card's own margin reset is declared there and would win
  // the cascade from a layout-layer offset.
  const components = layerBlock(css, 'components');
  assert.match(
    components,
    /\.cartoline__sheet\s*>\s*\.cartolina\s*\{[^}]*margin-block-start:\s*var\(--card-lead\)[^}]*margin-inline-start:\s*var\(--card-start\)[^}]*margin-inline-end:\s*var\(--card-end\)/s,
    'la colonna del telefono non legge il passo e gli scarti di ogni cartolina',
  );
  assert.match(
    components,
    /@container\s*\(min-width:\s*44rem\)\s*\{[^}]*\.cartoline__sheet\s*>\s*\.cartolina\s*\{[^}]*margin-block-start:\s*var\(--card-drop\)/s,
    'la disposizione del tablet non legge la caduta di ogni cartolina',
  );
  assert.match(
    components,
    /@container\s*\(min-width:\s*44rem\)\s*\{[^}]*\.cartoline__sheet\s*>\s*\.cartolina\s*\{[^}]*margin-inline-start:\s*var\(--card-nudge\)/s,
    'la disposizione del tablet non legge lo scarto di ogni cartolina',
  );
});

test('il Programma è la seconda superficie forte e la galleria sfalsa il centro solo sul desktop', () => {
  const document = loadSite();
  const programme = document.querySelector('section.programma');
  const market = document.querySelector('section.mercatino');
  assert.ok(programme, 'manca il Programma');
  assert.ok(market, 'manca il Mercatino');
  assert.ok(
    programme.classList.contains('chapter--strong'),
    'il Programma non è la seconda superficie forte',
  );
  assert.equal(
    programme.querySelector('h2').id,
    'programma-title',
    'il titolo del Programma non è l’ancora che la sezione nomina',
  );
  assert.equal(
    programme.getAttribute('aria-labelledby'),
    'programma-title',
    'la sezione del Programma non è nominata dal suo titolo',
  );
  assert.equal(
    market.querySelector('h2').id,
    'mercatino-title',
    'il titolo del Mercatino non è l’ancora che la sezione nomina',
  );
  assert.equal(
    market.getAttribute('aria-labelledby'),
    'mercatino-title',
    'la sezione del Mercatino non è nominata dal suo titolo',
  );

  const css = stripCssComments(servedStylesheet());
  const strong = ruleBodyFor(css, '.chapter--strong');
  assert.match(
    strong,
    /background:\s*var\(--strong\)/,
    'la seconda superficie forte non è bordeaux',
  );
  assert.match(
    strong,
    /color:\s*var\(--strong-ink\)/,
    'la seconda superficie forte non legge il testo crema',
  );
  assert.match(
    strong,
    /--rule:\s*var\(--strong-rule\)/,
    'la seconda superficie forte non legge il filetto oro chiaro',
  );
  // The strong ground flips the ornament's job: the prose is cream, so a
  // light gold line would merge with the letters. The same gold share is
  // mixed into the strong ground, and cream keeps AA where the paragraph
  // crosses a stroke.
  const ornament = strong.match(
    /--ornament:\s*color-mix\(\s*in srgb\s*,\s*var\(--gold\)\s+(\d+(?:\.\d+)?)%\s*,\s*var\(--strong\)\s*\)/,
  );
  assert.ok(
    ornament,
    'la superficie forte non mescola l’oro nel proprio fondo',
  );
  const share = Number(ornament[1]) / 100;
  assert.equal(
    share,
    0.4,
    `la superficie forte non usa la stessa quota d’oro del fregio: ${share}`,
  );
  const gold = rgb(resolveTokenColour('gold', css));
  const bordeaux = rgb(resolveTokenColour('strong', css));
  const plateInk = {
    r: gold.r * share + bordeaux.r * (1 - share),
    g: gold.g * share + bordeaux.g * (1 - share),
    b: gold.b * share + bordeaux.b * (1 - share),
  };
  const onPlate = contrastRatio(rgb(resolveTokenColour('cream', css)), plateInk);
  assert.ok(
    onPlate >= 4.5,
    `la crema sul fregio del Programma misura ${onPlate.toFixed(2)}:1, sotto AA`,
  );
  const plateOnGround = contrastRatio(plateInk, bordeaux);
  assert.ok(
    plateOnGround >= 1.4,
    `il fregio del Programma si perde nel bordeaux: ${plateOnGround.toFixed(2)}:1`,
  );
  const halo = ruleBodyFor(css, '.chapter--strong .programma > p');
  assert.match(
    halo,
    /text-shadow:[\s\S]*var\(--strong\)[\s\S]*var\(--strong\)/,
    'il paragrafo del Programma non ha l’alone bordeaux sul fregio',
  );

  const tokens = layerBlock(css, 'tokens');
  assert.match(
    tokens,
    /--chapter-pad:\s*max\([\s\S]*var\(--measure\)/,
    'la misura dei capitoli non parte dai 48 rem del telefono',
  );

  const desktop = desktopComposition(css);
  assert.match(
    desktop,
    /:root\s*\{[^}]*--chapter-pad:\s*max\([\s\S]*64rem/s,
    'la misura dei capitoli non si allarga a 64 rem sul desktop',
  );
  assert.match(
    desktop,
    /\.gallery__row\s*\{[^}]*align-items:\s*start/s,
    'la fila della galleria non parte dall’alto',
  );
  assert.match(
    desktop,
    /\.gallery__row > \.gallery__frame:nth-child\(2\)\s*\{[^}]*margin-block-start:\s*var\(--space-8\)/s,
    'il ritratto centrale della galleria non è sfalsato sul desktop',
  );

  const layout = layerBlock(css, 'layout');
  const phone = atRuleBlocks(layout, '@container\\s*\\(max-width:\\s*37rem\\)');
  assert.equal(phone.length, 1, 'manca la composizione da telefono della galleria');
  assert.doesNotMatch(
    layout.slice(phone[0].start, phone[0].end + 1),
    /nth-child\(2\)/,
    'lo sfalsamento della galleria scende nel layout da telefono',
  );
});

test('la pagina ha una shell e una sola composizione desktop', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);

  const tokens = layerBlock(css, 'tokens');
  assert.match(tokens, /--shell\s*:\s*76rem\s*;/, 'la shell non è 76 rem');
  assert.match(tokens, /--measure\s*:\s*48rem\s*;/, 'la misura della prosa non è 48 rem');
  assert.match(
    tokens,
    /--gutter\s*:\s*clamp\(/,
    'il margine della pagina non è fluido',
  );
  assert.match(
    tokens,
    /--shell-pad\s*:\s*max\(var\(--gutter\),\s*calc\(\(100%\s*-\s*var\(--shell\)\)\s*\/\s*2\)\)/,
    'la shell non calcola il proprio inset',
  );

  const layout = layerBlock(css, 'layout');
  assert.match(
    layout,
    /\.page\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s,
    'la pagina non è una griglia a piena larghezza',
  );
  assert.doesNotMatch(
    layout,
    /\.page\s*\{[^}]*max-inline-size/s,
    'la pagina conserva una misura: è ancora una colonna',
  );
});

test('la fotografia esce dai margini della pagina a ogni larghezza', () => {
  const css = stripCssComments(servedStylesheet());
  assertDesktopComposition(css);
  const layout = layerBlock(css, 'layout');

  /*
   * The page is the viewport, so the photograph bleeds by occupying the grid's
   * whole column. It declares no measure of its own and no negative margin —
   * the old trick for escaping a column that no longer exists.
   */
  assert.match(
    layout,
    /\.page\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s,
    'la pagina non è a piena larghezza',
  );

  const band = layout.match(/\.photo-band\s*\{([^}]*)\}/s);
  assert.ok(band, 'manca la banda della fotografia');
  assert.match(
    band[1],
    /inline-size:\s*100%/,
    'la fotografia non occupa la larghezza della pagina',
  );
  assert.match(
    band[1],
    /margin:\s*0/,
    'la fotografia conserva un margine laterale',
  );
  assert.doesNotMatch(
    band[1],
    /\d(?:vw|vmin|vmax)\b/,
    'la fotografia si dimensiona con il viewport e può scorrere in orizzontale',
  );
});

test('l’immagine di apertura ha alta priorità, la cantina no, e nessuna è precaricata', () => {
  const document = loadSite();
  const hero = document.querySelector('.hero-photo picture img');
  const cantina = document.querySelector('.photo-band picture img');
  assert.ok(hero, 'manca l’immagine di apertura');
  assert.ok(cantina, 'manca la fotografia della cantina');

  assert.equal(
    hero.getAttribute('decoding'),
    'async',
    'l’immagine di apertura non decodifica in asincrono',
  );
  assert.equal(
    hero.getAttribute('fetchpriority'),
    'high',
    'l’immagine di apertura non ha alta priorità di caricamento',
  );
  assert.equal(
    cantina.getAttribute('decoding'),
    'async',
    'la fotografia della cantina non decodifica in asincrono',
  );
  assert.equal(
    cantina.getAttribute('fetchpriority'),
    'low',
    'la fotografia della cantina non cede la priorità all’apertura',
  );

  const preloads = [...document.querySelectorAll('link[rel~="preload"]')].filter(
    (link) =>
      link.getAttribute('as') === 'image' ||
      /svino-(?:cantina|borgo)/.test(link.getAttribute('href') ?? ''),
  );
  assert.deepEqual(
    preloads.map((link) => link.getAttribute('href')),
    [],
    'un’immagine è precaricata: il preload duplica il caricamento',
  );
});

test('la testata riporta la firma come tracciato inline con nome accessibile e il lockup come testo', () => {
  const document = loadSite();
  const heading = document.querySelector('h1');
  assert.ok(heading, 'manca il titolo principale');

  const signature = heading.querySelector('svg[role="img"]');
  assert.ok(signature, 'la firma non è un SVG inline con role="img"');

  const name = accessibleName(document, signature);
  assert.match(
    name,
    /sVino/,
    `il nome accessibile della firma non nomina l’evento: "${name}"`,
  );

  const outline = [...signature.querySelectorAll('path[d]')].find(
    (path) => normalize(path.getAttribute('d') ?? '') !== '',
  );
  assert.ok(
    outline,
    'lo SVG della firma non contiene un tracciato vettoriale inline',
  );

  const lockup = [...signature.querySelectorAll('text')]
    .map((node) => normalize(node.textContent))
    .find((value) => value === 'II EDIZIONE');
  assert.ok(lockup, 'il lockup II EDIZIONE non è testo dentro lo SVG');

  for (const element of document.querySelectorAll(
    'img[src], object[data], embed[src]',
  )) {
    const source =
      element.getAttribute('src') ?? element.getAttribute('data') ?? '';
    assert.doesNotMatch(
      source,
      /signature/i,
      `la firma è distribuita come risorsa invece che inline: ${source}`,
    );
  }
});

/*
 * The stylesheet URL carries the sheet's own hash. GitHub Pages serves every
 * file with `max-age=600`, and the page and the sheet are separate cache
 * entries: a browser can fetch the new page and still hold the previous sheet
 * under the same URL, which is how the Mappa lost its styles after a deploy on
 * 2026-11-27 (ADR-0029). With the hash in the URL the new page asks for a URL
 * the browser has never cached, so the two arrive together. Recomputing the
 * hash here means editing the sheet without restamping the link fails the
 * suite, and the message names the value to paste.
 */
test('il collegamento al foglio di stile porta l’impronta del foglio', () => {
  const sheet = readFileSync(join(SITE, 'assets', 'css', 'style.css'));
  const stamp = createHash('sha256').update(sheet).digest('hex').slice(0, 10);
  const links = [...loadSite().querySelectorAll('link[rel~="stylesheet"]')];

  assert.equal(links.length, 1, 'la pagina collega un solo foglio di stile');
  assert.equal(
    links[0].getAttribute('href'),
    `/assets/css/style.css?v=${stamp}`,
    `il collegamento al foglio di stile non porta l’impronta corrente (${stamp}): aggiorna href in index.html`,
  );
});

test('i font auto-ospitati sono WOFF2 dello stesso sito', () => {
  const cssPath = join(SITE, 'assets', 'css', 'style.css');
  const css = servedStylesheet();
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].map(
    (match) => match[1],
  );

  assert.ok(faces.length >= 4, 'mancano le facce @font-face dei due font');

  for (const face of faces) {
    const source = face.match(/src\s*:\s*url\(\s*["']?([^"')]+)["']?\s*\)\s*format\(\s*["']woff2["']\s*\)/i);
    assert.ok(
      source,
      `una faccia @font-face non punta a un WOFF2: ${face}`,
    );

    const url = source[1].trim();
    assert.ok(
      !/^(?:[a-z]+:)?\/\//i.test(url),
      `il font è richiesto da un host esterno: ${url}`,
    );
    assert.ok(
      !url.startsWith('/'),
      `il font usa un percorso assoluto invece di uno relativo: ${url}`,
    );

    const asset = resolve(dirname(cssPath), url);
    assert.ok(existsSync(asset), `il file WOFF2 dichiarato manca: ${url}`);
    assert.match(asset, /\.woff2$/i);

    assert.match(face, /font-display\s*:\s*swap/i, `font-display: swap manca in ${url}`);
  }

  for (const name of [
    'SVSerif-Regular',
    'SVSerif-Bold',
    'SVSans-Regular',
    'SVSans-Bold',
  ]) {
    assert.ok(
      existsSync(join(SITE, 'assets', 'fonts', `${name}.woff2`)),
      `manca il font ${name}.woff2 nel sito`,
    );
  }
});

/*
 * Third of the three narrow guards. It keeps the unlicensed demo font out of
 * the site and every font request on the origin: no Breathing file, no
 * shipped signature file, no Google Fonts host, no external font load from
 * the page, stylesheet or their imports, and every @font-face resolving to a
 * local WOFF2.
 */
test('il font Breathing, la firma spedita e i font fuori sede restano fuori dal sito', () => {
  const files = shippedFiles();
  for (const file of files) {
    assert.doesNotMatch(
      file,
      /breathing/i,
      `il sito contiene il font Breathing: ${file}`,
    );
  }
  assert.deepEqual(
    files.filter((file) => /signature/i.test(file)),
    [],
    'la firma è distribuita come file separato invece che inline',
  );

  const fontFiles = shippedFilesOnDisk().filter((file) =>
    /\.(?:woff2?|ttf|otf)$/i.test(file),
  );
  for (const file of fontFiles) {
    assert.match(
      file,
      /(?:^|\/)assets\/fonts\/(?:SVSerif|SVSans)-(?:Regular|Bold)\.woff2$/,
      `il sito contiene un font non ammesso: ${file}`,
    );
  }

  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  assert.doesNotMatch(
    html,
    /breathing|fonts\.(?:googleapis|gstatic)\.com|@font-face/i,
    'la pagina richiede o nomina un font esterno',
  );
  // A font can also be fetched around the stylesheet: an inline url(http...)
  // in a style attribute or style element, or an external @import.
  assert.doesNotMatch(
    html,
    /url\(\s*['"]?(?:https?:)?\/\//i,
    'la pagina richiede un font da un host esterno',
  );
  assert.doesNotMatch(
    html,
    /@import\s+(?:url\(\s*)?['"]?\s*(?:https?:)?\/\//i,
    'la pagina importa un foglio di stile da un host esterno',
  );
  /*
   * Or through a link: a preload/prefetch of a font file, or a stylesheet,
   * which is where @font-face is declared. Those stay on the origin, so a
   * font CDN cannot slip in beside the local stylesheet.
   */
  for (const link of loadSite().querySelectorAll('link[href]')) {
    const href = (link.getAttribute('href') ?? '').trim();
    if (!/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(href)) {
      continue;
    }
    const rel = (link.getAttribute('rel') ?? '').toLowerCase().split(/\s+/);
    const type = (link.getAttribute('type') ?? '').toLowerCase();
    const as = (link.getAttribute('as') ?? '').toLowerCase();
    assert.ok(
      !(type.startsWith('font/') || as === 'font' || rel.includes('stylesheet')),
      `la pagina carica un font o un foglio di stile fuori sede: ${href}`,
    );
  }

  const css = servedStylesheet();
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].map(
    (match) => match[1],
  );
  assert.ok(faces.length > 0, 'il foglio di stile non dichiara facce @font-face');

  for (const face of faces) {
    const source = face.match(/src\s*:\s*url\(\s*["']?([^"')]+)["']?\s*\)/i);
    assert.ok(source, `una faccia @font-face non dichiara un src: ${face}`);
    const url = source[1].trim();
    assert.match(url, /\.woff2$/i, `il font non è un WOFF2 locale: ${url}`);
    assert.ok(
      !/^(?:[a-z]+:)?\/\//i.test(url) && !url.startsWith('/'),
      `il font è richiesto fuori sede: ${url}`,
    );
  }

  assert.doesNotMatch(
    css,
    /fonts\.(?:googleapis|gstatic)\.com/i,
    'il foglio di stile nomina Google Fonts',
  );
  assert.doesNotMatch(
    css,
    /url\(\s*['"]?(?:https?:)?\/\//i,
    'il foglio di stile richiede un font da un host esterno',
  );
  assert.doesNotMatch(
    css,
    /@import\s+(?:url\(\s*)?['"]?\s*(?:https?:)?\/\//i,
    'il foglio di stile importa un foglio da un host esterno',
  );
});

test('la licenza dei font è la OFL 1.1 completa e nomina i titolari dei diritti', () => {
  const licencePath = join(SITE, 'assets', 'fonts', 'OFL-1.1.txt');
  assert.ok(
    existsSync(licencePath),
    'manca il testo della licenza OFL accanto ai font',
  );

  const licence = readFileSync(licencePath, 'utf8');
  assert.match(
    licence,
    /SIL OPEN FONT LICENSE Version 1\.1/i,
    'il file di licenza non è la SIL OFL 1.1',
  );
  assert.doesNotMatch(
    licence,
    /<[^>\n]+>/,
    'la licenza contiene ancora segnaposto <...>',
  );
  assert.match(
    licence,
    /The Lora Project Authors/,
    'la licenza non nomina il titolare dei diritti di Lora',
  );
  assert.match(
    licence,
    /tyPoland Lukasz Dziedzic/,
    'la licenza non nomina il titolare dei diritti di Lato',
  );
  assert.match(
    licence,
    /Reserved Font Name "Lora"/,
    'la licenza non riporta il nome riservato Lora',
  );
  assert.match(
    licence,
    /Reserved Font Name "Lato"/,
    'la licenza non riporta il nome riservato Lato',
  );
  assert.match(licence, /SV Serif/, 'la licenza non spiega il nome SV Serif');
  assert.match(licence, /SV Sans/, 'la licenza non spiega il nome SV Sans');
});

test('la gerarchia dei titoli segue l’ordine visivo senza saltare livelli', () => {
  const document = loadSite();
  const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')];

  assert.ok(headings.length > 0, 'la pagina non ha titoli');
  assert.equal(
    headings.filter((heading) => heading.tagName === 'H1').length,
    1,
    'la pagina deve avere un solo titolo principale',
  );
  assert.equal(headings[0].tagName, 'H1', 'il primo titolo non è il titolo principale');

  let previous = 0;
  for (const heading of headings) {
    const level = Number(heading.tagName.slice(1));
    assert.ok(
      level <= previous + 1,
      `salto di livello: da h${previous} a h${level} ("${normalize(heading.textContent)}")`,
    );
    previous = level;
  }

  const heading = headings[0];
  const headingName = [
    normalize(heading.textContent),
    normalize(heading.querySelector('svg[role="img"] title')?.textContent ?? ''),
  ].join(' ');
  assert.match(
    headingName,
    /sVino/,
    'il nome del titolo principale non nomina l’evento',
  );
});

test('ogni immagine ha una descrizione testuale, salvo il contatore decorativo', () => {
  const document = loadSite();
  const images = [...document.querySelectorAll('img')];

  assert.ok(images.length > 0, 'la pagina non contiene immagini');
  for (const image of images) {
    const alt = image.getAttribute('alt');
    assert.notEqual(
      alt,
      null,
      `immagine senza attributo alt: ${image.getAttribute('src') ?? '(senza src)'}`,
    );
    if (alt === '') {
      assert.match(
        image.getAttribute('src') ?? '',
        /^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count\?/,
        'solo il contatore può avere un alt vuoto',
      );
      assert.ok(
        image.closest('noscript'),
        'solo il pixel di riserva può avere un alt vuoto',
      );
      assert.equal(image.getAttribute('width'), '1');
      assert.equal(image.getAttribute('height'), '1');
      continue;
    }
    assert.ok(
      normalize(alt).length > 0,
      `immagine senza descrizione: ${image.getAttribute('src') ?? '(senza src)'}`,
    );
  }
});

test('ogni link ha un nome discernibile e resta raggiungibile da tastiera', () => {
  const document = loadSite();
  const links = [...document.querySelectorAll('a')];

  assert.ok(links.length > 0, 'la pagina non contiene link');
  for (const link of links) {
    const href = link.getAttribute('href');
    assert.ok(href, 'un link non ha href');
    assert.ok(
      accessibleName(document, link).length > 0,
      `link senza nome discernibile: ${href}`,
    );
    assert.notEqual(
      link.getAttribute('tabindex'),
      '-1',
      `un link è escluso dall’ordine di tabulazione: ${href}`,
    );
  }
});

test('il foglio di stile espone un indicatore di focus visibile sui link', () => {
  const css = servedStylesheet();
  const rules = [...css.matchAll(/([^{}]+:focus-visible[^{}]*)\{([^}]*)\}/g)];
  const linkRule = rules.find((rule) =>
    /(?:^|,)\s*a\s*:focus-visible/i.test(rule[1]),
  );

  assert.ok(linkRule, 'manca una regola :focus-visible per i link');

  const outline = linkRule[2].match(/(?:^|;)\s*outline\s*:\s*([^;}]+)/i);
  assert.ok(outline, 'la regola :focus-visible non dichiara un outline');

  const value = outline[1].trim();
  assert.doesNotMatch(
    value,
    /\bnone\b|\b0(?:px)?\b/i,
    `l’indicatore di focus è assente: outline: ${value}`,
  );
  assert.match(value, /\b(?:solid|dashed|dotted|double|auto)\b/i, `stile di outline non visibile: ${value}`);

  const width = value.match(/(\d+(?:\.\d+)?)(px|rem)/i);
  assert.ok(width, `l’outline non dichiara una larghezza: ${value}`);
  const pixels = width[2].toLowerCase() === 'rem'
    ? Number(width[1]) * 16
    : Number(width[1]);
  assert.ok(pixels >= 2, `outline troppo sottile: ${value}`);
});

test('il movimento della pagina usa i token, lascia fermo l’eroe e ha una via per chi riduce il movimento', () => {
  const css = servedStylesheet();

  const noPreference = atRuleBlocks(
    css,
    '@media\\s*\\(prefers-reduced-motion:\\s*no-preference\\)',
  );
  assert.ok(noPreference.length > 0, 'manca il blocco no-preference');

  const animations = [...css.matchAll(/(?:^|[;{\s])animation\s*:\s*([^;}]+)/g)];
  assert.ok(animations.length > 0, 'manca il movimento d’ingresso');

  /*
   * Motion repeats exactly once: the Mappa's dots bloom a ring of their ink,
   * the one loop the page keeps, because the plan is read on a phone where
   * nothing hovers to say it can be opened. Every other animation runs once.
   */
  const loops = animations.filter(([, value]) => /\binfinite\b/i.test(value));
  assert.equal(loops.length, 1, 'solo i punti della Mappa si ripetono');
  assert.match(
    loops[0][1],
    /ink-bloom/,
    `il movimento che si ripete non è la fioritura dei punti: ${normalize(loops[0][1])}`,
  );

  for (const animation of animations) {
    assert.ok(
      noPreference.some(
        ({ start, end }) => animation.index > start && animation.index < end,
      ),
      `animazione fuori da no-preference: ${normalize(animation[1])}`,
    );
    assert.match(
      animation[1],
      /var\(--motion-/,
      `l’animazione non usa un token di durata: ${normalize(animation[1])}`,
    );
    assert.doesNotMatch(
      animation[1],
      /(?:^|\s)\d+(?:\.\d+)?m?s(?:\s|$)/,
      `l’animazione contiene una durata magica: ${normalize(animation[1])}`,
    );
  }

  /*
   * The entrance is a sequence, not five simultaneous arrivals: every step
   * after the paper waits on a delay token, never on a raw number.
   */
  const stagger = [...css.matchAll(/var\(--motion-after-[a-z-]+\)/g)];
  assert.ok(stagger.length >= 4, 'l’ingresso non è sequenziato');

  /*
   * The photograph is the paper, so it opens by stepping back out of the arch
   * and is never dissolved: every photograph keyframe moves the view, none
   * touches its opacity. The fade was what the page read as a template, and a
   * browser is the only place that can judge it; this guard keeps the rule.
   */
  const photograph = atRuleBlocks(css, '@keyframes\\s+photograph-[\\w-]+\\s*\\{');
  assert.ok(photograph.length > 0, 'manca il movimento della fotografia');
  for (const block of photograph) {
    const body = css.slice(block.start, block.end);
    assert.doesNotMatch(
      body,
      /\bopacity\s*:/,
      'la fotografia sfuma invece di arretrare',
    );
    assert.match(body, /transform\s*:\s*scale\(/, 'la fotografia non arretra');
  }

  /*
   * Every duration and delay comes from the motion tokens, in the shorthand
   * above, in any duration or delay longhand, and in the base transitions. The
   * reduce block's `transition: none` is the one exception: it is how the page
   * stands still.
   */
  const durations = [
    ...css.matchAll(
      /(?:^|[;{\s])(animation-duration|animation-delay|transition-duration|transition)\s*:\s*([^;}]+)/g,
    ),
  ];
  assert.ok(durations.length > 0, 'manca una transizione da misurare');
  for (const [, property, rawValue] of durations) {
    const value = normalize(rawValue);
    if (property === 'transition' && value === 'none') {
      continue;
    }
    assert.match(
      value,
      /var\(--motion-/,
      `il tempo di ${property} non usa un token: ${value}`,
    );
    assert.doesNotMatch(
      value,
      /\d+(?:\.\d+)?m?s\b/,
      `il tempo di ${property} è un numero magico: ${value}`,
    );
  }

  const supports = atRuleBlocks(
    css,
    '@supports\\s*\\(animation-timeline:\\s*view\\(\\)\\)',
  );
  assert.ok(supports.length > 0, 'manca il blocco @supports per view()');

  for (const use of css.matchAll(/animation-timeline\s*:\s*view\(\)/g)) {
    assert.ok(
      supports.some(({ start, end }) => use.index > start && use.index < end),
      'animation-timeline: view() è fuori dal blocco @supports',
    );
  }

  /*
   * The page reveals only the Cantina photograph, the prose and Programma, the
   * gallery and the band as they enter the viewport. The hero — the signature,
   * its lockup and subtitle, and the date — is present on the first screen and
   * never waits for the scroll. Its one scroll effect is the grapes' drift,
   * which is transform-only and never hides the cover.
   */
  const rules = stripCssComments(css);
  const reveals = viewTimelines(rules);
  assert.ok(reveals.length > 0, 'manca il reveal scroll della prosa e della banda');
  assert.ok(
    reveals.some((selector) => /\.apertura__prose\b/.test(selector)),
    'la prosa non si rivela entrando nel viewport',
  );
  assert.ok(
    reveals.some((selector) => /\.facts\b/.test(selector)),
    'i fatti non si rivelano entrando nel viewport',
  );

  /*
   * The reveal subjects are an explicit list, not a pattern: the opening
   * glass, the two prose paragraphs, the Mappa, Programma and Mercatino
   * chapters, the photographs, the fact rows and the action rules. A selector
   * outside the list must be a deliberate decision, not a regex accident.
   */
  const REVEAL_SUBJECTS = new Set([
    '.apertura > .cantina__plate',
    '.apertura__prose > p:nth-of-type(1)',
    '.apertura__prose > p:nth-of-type(2)',
    '.chapter.mappa > h2',
    '.chapter.mappa > .mappa__board',
    '.chapter.programma > h2',
    '.chapter.programma > .programma__plate',
    '.chapter.programma > p',
    '.chapter.mercatino > h2',
    '.chapter.mercatino > .mercatino__plate',
    '.chapter.mercatino > p',
    '.photo-band img',
    '.gallery__frame--wide img',
    '.gallery__row > .gallery__frame:nth-child(1) img',
    '.gallery__row > .gallery__frame:nth-child(2) img',
    '.gallery__row > .gallery__frame:nth-child(3) img',
    '.cartoline__sheet > .cartolina:nth-child(1)',
    '.cartoline__sheet > .cartolina:nth-child(2)',
    '.cartoline__sheet > .cartolina:nth-child(3)',
    '.cartoline__sheet > .cartolina:nth-child(4)',
    '.cartoline__sheet > .cartolina:nth-child(5)',
    '.cartoline__sheet > .cartolina:nth-child(6)',
    '.cartoline__sheet > .cartolina:nth-child(7)',
    '.cartoline__sheet > .cartolina:nth-child(8)',
    '.facts > :nth-child(1)',
    '.facts > :nth-child(2)',
    '.band__actions > p:nth-of-type(1) > a::before',
    '.band__actions > p:nth-of-type(2) > a::before',
    '.band__actions > .band__social > a::before',
  ]);

  const HERO_DRIFT = /\.hero-photo\s+picture\b/;
  for (const selector of reveals) {
    if (HERO_DRIFT.test(selector)) {
      continue;
    }
    assert.doesNotMatch(
      selector,
      /(?:\.masthead|\.signature|\.lockup|\.subtitle|\.date|\.hero-photo)\b/,
      `l’eroe ha un reveal scroll: ${selector}`,
    );
    assert.ok(
      REVEAL_SUBJECTS.has(selector),
      `il reveal scroll è fuori dal vocabolario della pagina: ${selector}`,
    );
    assert.doesNotMatch(
      selector,
      /\.band__inner\b/,
      'la banda intera sfuma: le azioni non devono stare in un contenitore che sfuma',
    );
  }

  /*
   * The cover's drift is the one hero scroll effect. It rides the picture
   * wrapper, never fades, and keeps a scale margin so the frame's edges stay
   * covered. It is not a reveal: no opacity, no clip.
   */
  assert.equal(
    reveals.filter((selector) => HERO_DRIFT.test(selector)).length,
    1,
    'manca la deriva dell’uva dietro la testata',
  );
  const driftRule =
    rules.match(/\.hero-photo\s+picture\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(driftRule, /animation:\s*cover-drift\b/, 'la deriva non è la copertina');
  assert.match(
    driftRule,
    /animation-timeline:\s*view\(\)/,
    'la deriva non segue lo scorrimento',
  );
  assert.match(
    driftRule,
    /animation-range:\s*exit\s+0%\s+exit\s+100%/,
    'la deriva non parte dal primo pixel di scorrimento',
  );
  assert.doesNotMatch(driftRule, /\bopacity\s*:/, 'l’uva sfuma invece di scorrere');

  const driftKeyframes = atRuleBlocks(css, '@keyframes\\s+cover-drift\\s*\\{');
  assert.equal(driftKeyframes.length, 1, 'manca la sequenza della deriva');
  const driftBody = css.slice(driftKeyframes[0].start, driftKeyframes[0].end);
  assert.doesNotMatch(driftBody, /\bopacity\s*:/, 'la deriva dell’uva è una dissolvenza');
  assert.match(
    driftBody,
    /scale\(\s*1\.0[4-9]/,
    'la deriva non tiene il margine della cornice',
  );
  assert.match(driftBody, /translateY\(\s*-?2%\)/, 'la deriva non scorre');

  /*
   * The date's numeral is set into the band with the rest of the press.
   */
  const numeralRule =
    [...rules.matchAll(/\.date-day\s*\{([^}]*)\}/gs)]
      .map((match) => match[1])
      .find((body) => /numeral-set/.test(body)) ?? '';
  assert.match(
    numeralRule,
    /animation:\s*numeral-set\s+var\(--motion-numeral\)/,
    'il numero della data non si posa con un token',
  );
  assert.match(
    numeralRule,
    /var\(--motion-after-paper\)/,
    'il numero non entra con la data',
  );
  const numeralKeyframes = atRuleBlocks(css, '@keyframes\\s+numeral-set\\s*\\{');
  assert.equal(numeralKeyframes.length, 1, 'manca la posa del numero');
  const numeralBody = css.slice(numeralKeyframes[0].start, numeralKeyframes[0].end);
  assert.match(numeralBody, /translateY\(\s*0\.06em\s*\)/, 'il numero non si posa');
  assert.doesNotMatch(numeralBody, /\bopacity\s*:/, 'il numero sfuma invece di posarsi');

  /*
   * The prose prints in reading order. The range starts are asserted to be
   * increasing, so a later paragraph cannot arrive before an earlier one.
   */
  const proseOrder = [
    '.apertura__prose > p:nth-of-type(1)',
    '.apertura__prose > p:nth-of-type(2)',
    '.chapter.programma > p',
  ];
  const proseStarts = proseOrder.map((selector) => {
    const body = ruleBodyFor(rules, selector);
    assert.match(
      body,
      /animation:\s*section-rise\b/,
      `la prosa non sale: ${selector}`,
    );
    return rangeStart(body);
  });
  assert.deepEqual(
    proseStarts,
    [...proseStarts].sort((a, b) => a - b),
    'la prosa non si stampa in ordine',
  );
  assert.equal(
    new Set(proseStarts).size,
    proseStarts.length,
    'la prosa si rivela tutta insieme',
  );

  const labelBody = ruleBodyFor(rules, '.chapter.programma > h2');
  assert.match(
    labelBody,
    /animation:\s*ink-in\b/,
    'l’etichetta del Programma non si inchiostra',
  );
  assert.match(
    labelBody,
    /animation-timeline:\s*view\(\)/,
    'l’etichetta non segue lo scorrimento',
  );

  /*
   * The plate is the drawing between the label and the paragraph: it inks
   * after the label and before the prose, so the section prints in order.
   */
  const plateBody = ruleBodyFor(rules, '.chapter.programma > .programma__plate');
  assert.match(plateBody, /animation:\s*ink-in\b/, 'il fregio non si inchiostra');
  assert.match(
    plateBody,
    /animation-timeline:\s*view\(\)/,
    'il fregio non segue lo scorrimento',
  );
  const plateStart = Number(
    plateBody.match(/animation-range:\s*entry\s+(\d+)%/)?.[1],
  );
  const labelStart = Number(
    labelBody.match(/animation-range:\s*entry\s+(\d+)%/)?.[1],
  );
  assert.ok(
    labelStart < plateStart && plateStart < proseStarts[2],
    'il fregio non si inchiostra fra l’etichetta e il paragrafo',
  );

  /*
   * The gallery recedes lead first, then the portraits left to right.
   */
  const galleryOrder = [
    '.gallery__frame--wide img',
    '.gallery__row > .gallery__frame:nth-child(1) img',
    '.gallery__row > .gallery__frame:nth-child(2) img',
    '.gallery__row > .gallery__frame:nth-child(3) img',
  ];
  const galleryStarts = galleryOrder.map((selector) => {
    const body = ruleBodyFor(rules, selector);
    assert.match(
      body,
      /animation:\s*photograph-recede\b/,
      `la galleria non arretra: ${selector}`,
    );
    const start = body.match(/animation-range:\s*cover\s+(\d+)%/)?.[1];
    assert.ok(start !== undefined, `manca l’intervallo della galleria: ${selector}`);
    return Number(start);
  });
  assert.deepEqual(
    galleryStarts,
    [...galleryStarts].sort((a, b) => a - b),
    'la galleria non va dalla guida ai ritratti',
  );

  /*
   * The cartoline settle in reading order: each card's range starts later than
   * the one before, and the keyframe is a rotation, never a fade.
   */
  const postcardOrder = POSTCARDS.map(
    (_card, index) => `.cartoline__sheet > .cartolina:nth-child(${index + 1})`,
  );
  const postcardStarts = postcardOrder.map((selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const bodies = [
      ...rules.matchAll(new RegExp(`${escaped}\\s*\\{([^{}]*)\\}`, 'gs')),
    ].map((match) => match[1]);    const body = bodies.find((candidate) => /card-settle/.test(candidate)) ?? '';
    assert.match(
      body,
      /animation:\s*card-settle\b/,
      `la cartolina non si posa: ${selector}`,
    );
    assert.doesNotMatch(body, /\bopacity\s*:/, 'la cartolina sfuma invece di posarsi');
    const start = body.match(/animation-range:\s*entry\s+(\d+)%/)?.[1];
    assert.ok(start !== undefined, `manca l’intervallo della cartolina: ${selector}`);
    return Number(start);
  });
  assert.deepEqual(
    postcardStarts,
    [...postcardStarts].sort((a, b) => a - b),
    'le cartoline non si posano in ordine di lettura',
  );

  const settle = atRuleBlocks(css, '@keyframes\\s+card-settle\\s*\\{');
  assert.equal(settle.length, 1, 'manca la posa della cartolina');
  const settleBody = css.slice(settle[0].start, settle[0].end);
  assert.match(
    settleBody,
    /rotate\(calc\(var\(--card-tilt\)\s*\+\s*2deg\)\)/,
    'la cartolina non arriva girata',
  );
  assert.doesNotMatch(settleBody, /\bopacity\s*:/, 'la posa della cartolina è una dissolvenza');

  /*
   * The facts rise in order and are never hidden; the action rules draw in
   * order. The band itself carries no animation.
   */
  const factsOrder = ['.facts > :nth-child(1)', '.facts > :nth-child(2)'];
  const factStarts = factsOrder.map((selector) => {
    const body = ruleBodyFor(rules, selector);
    assert.match(body, /animation:\s*fact-rise\b/, `i fatti non salgono: ${selector}`);
    assert.doesNotMatch(body, /\bopacity\s*:/, 'i fatti vengono nascosti');
    const start = body.match(/animation-range:\s*entry\s+(\d+)%/)?.[1];
    assert.ok(start !== undefined, `manca l’intervallo dei fatti: ${selector}`);
    return Number(start);
  });
  assert.deepEqual(factStarts, [...factStarts].sort((a, b) => a - b));

  const actionOrder = [
    '.band__actions > p:nth-of-type(1) > a::before',
    '.band__actions > p:nth-of-type(2) > a::before',
    '.band__actions > .band__social > a::before',
  ];
  const actionStarts = actionOrder.map((selector) => {
    const body = ruleBodyFor(rules, selector);
    assert.match(body, /animation:\s*rule-rule\b/, `il filetto non si tira: ${selector}`);
    const start = body.match(/animation-range:\s*entry\s+(\d+)%/)?.[1];
    assert.ok(start !== undefined, `manca l’intervallo del filetto: ${selector}`);
    return Number(start);
  });
  assert.deepEqual(actionStarts, [...actionStarts].sort((a, b) => a - b));
  assert.equal(
    actionStarts[2],
    actionStarts[1],
    'i filetti dei profili non si tirano con la Locandina',
  );
  assert.doesNotMatch(
    rules,
    /\.facts\s*\{[^}]*\bopacity\s*:/s,
    'i fatti sono nascosti dal loro contenitore',
  );
  assert.doesNotMatch(
    rules,
    /\.band(?:__inner|__actions)?\s*\{[^}]*\bopacity\s*:/s,
    'la banda o le azioni vengono nascoste',
  );

  /*
   * Two ways the photograph's reveal was silently still, both invisible to a
   * static check and both found by driving a browser. The frame crops with
   * `clip`: a `hidden` frame is the nearest scroll container, so the image's
   * view() timeline is measured against a box that never scrolls and pins at
   * its end. And the range is measured over the whole crossing (`cover`): on a
   * phone the band is already most of the way through `entry` when the page
   * settles, so the recede is over before it is seen. These two assertions
   * guard the lines that fix it; the rendering itself needs a browser.
   */
  const frame = rules.match(/\.photo-frame\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    frame,
    /overflow:\s*clip\b/,
    'la cornice crea un contenitore di scorrimento e ferma il reveal della fotografia',
  );
  const photoReveal = rules.match(/\.photo-band\s+img\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    photoReveal,
    /animation-range:\s*cover\b/,
    'il reveal della fotografia si misura con entry e finisce prima di essere visto',
  );

  /*
   * Nothing waits for an animation to be usable: the band that holds the two
   * actions never fades as a whole, and focus is immediate.
   */
  const clean = stripCssComments(css);
  assert.doesNotMatch(
    clean,
    /\.band(?:__inner|__actions)?\s*\{[^}]*\banimation\s*:/s,
    'la banda o le sue azioni sfumano: le azioni devono essere subito visibili',
  );
  for (const [, selector, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/:focus(?:-visible|-within)?\b/.test(selector)) {
      assert.doesNotMatch(
        body,
        /\b(?:animation|transition)\s*:/,
        `il focus anima: ${normalize(selector)}`,
      );
    }
  }

  /*
   * With motion off, the served page is the finished spread: no element is
   * left invisible or shrunk by the base stylesheet. Only the keyframes and
   * the no-preference blocks may hold an entrance's first frame.
   */
  const keyframes = atRuleBlocks(css, '@keyframes\\s+[\\w-]+\\s*\\{');
  const base = withoutBlocks(css, [...noPreference, ...keyframes]);
  assert.doesNotMatch(
    base,
    /\bopacity\s*:\s*0(?:[;\s}]|$)/,
    'un elemento parte invisibile fuori dal movimento',
  );
  assert.doesNotMatch(
    base,
    /\btransform\s*:[^;]*\bscale[XY]?\(\s*0\s*\)/,
    'un elemento parte rimpicciolito fuori dal movimento',
  );

  const reduce = atRuleBlocks(
    css,
    '@media\\s*\\(prefers-reduced-motion:\\s*reduce\\)',
  );
  assert.deepEqual(reduce.length, 1, 'manca il blocco reduce');
  assert.match(
    css.slice(reduce[0].start, reduce[0].end),
    /transition\s*:\s*none/,
    'il blocco reduce non spegne le transizioni',
  );
});

/*
 * La Mappa del Borgo: the walk's picture, between the Cantina prose and the
 * Programma. The drawing is the real plan, served as an image, with the three
 * place labels and the dots as HTML over it. The ten Cantine of the
 * Comitato's plan and the piazzale, in their order; no count, no numbered pins,
 * no route line, no unconfirmed title or provider; every dot and every entry
 * share one id set.
 * The chapter carries no digit at all: no count and no numbered pin.
 */
/*
 * La descrizione del piano: la frase confermata, senza cifra e senza la
 * vecchia cautela sulle posizioni.
 */
const MAPPA_ALT =
  'Pianta del borgo di Turania: i fabbricati, le strade e la piazza, con le cantine e il piazzale della chiesa segnati in bordeaux, le due casse in oro e i due bagni in bronzo.';

/*
 * Le voci del piano, nell'ordine servito. `x` e `y` sono la posizione vera in
 * percentuale del riquadro del disegno, nord in alto; `nudge` è lo scostamento
 * in pixel che ogni anello fa per lasciare un bersaglio da 44 px al pollice: è
 * scritto nel markup, mai calcolato dallo script. Due punti — Medecu e
 * Santuccella — non si scostano e non portano il filo.
 */
const MAPPA_ENTRIES = Object.freeze([
  {
    id: 'cantina-medecu',
    name: 'Quissi de lu Medecu',
    providers: ['Pro Loco Civita'],
    sentence:
      'Fermatevi per le polpette al sugo: una sosta lungo la passeggiata.',
    x: '35.41%',
    y: '29.05%',
    nudge: { dx: 0, dy: 0 },
  },
  {
    id: 'cantina-casianu',
    name: 'Quissi de Casianu',
    providers: [],
    wines: [
      { name: 'Montepulciano La Grondaia', producer: 'Olivastri', type: 'Rosso' },
      { name: 'Cerasuolo', producer: 'Buzzarone', type: 'Rosato' },
    ],
    x: '43.52%',
    y: '43.19%',
    // Il sigillo da 22 px, nella piazza, prende il passo più grande fra i
    // sigilli: deve lasciare libero il Bagno della chiesa senza schiacciare
    // l'anello di Enzo né il piazzale.
    nudge: { dx: 12, dy: -13 },
  },
  {
    id: 'cantina-enzo',
    name: 'Quissi de Cacafino',
    providers: ['La Cortesia Home Restaurant'],
    sentence:
      'Trovate pasta e fagioli, trippa al sugo: piatti che sanno di casa.',
    x: '41.47%',
    y: '42.07%',
    nudge: { dx: -16, dy: -8 },
  },
  /*
   * La Cantina con due provider confermati apre due servizi: due punti e due
   * pannelli sotto lo stesso titolo di casa. Il punto di 7 Capocce resta
   * l'anello semplice; quello di Palaterra è il disco bordeaux con il boccale
   * di birra. Entrambi si legano allo stesso punto vero del piano con un filo
   * d'oro, e per questo lo scostamento supera il tetto dei 18 px.
   */
  {
    id: 'cantina-callaru-capocce',
    name: 'Quissi de Callaru',
    providers: ['La Forcella - 7 Capocce'],
    sentence: 'Assaggiate i ravioli al tartufo. Un momento da condividere.',
    x: '54.04%',
    y: '49.44%',
    nudge: { dx: 30, dy: 0 },
    split: true,
  },
  {
    id: 'cantina-callaru-palaterra',
    name: 'Quissi de Callaru',
    providers: ['Palaterra'],
    sentence:
      'Gustate la birra artigianale, per una pausa che sa di festa.',
    x: '54.04%',
    y: '49.44%',
    nudge: { dx: 12, dy: 29 },
    split: true,
    beer: true,
  },
  {
    id: 'cantina-santuccella',
    name: 'Quissi de Santuccella',
    providers: [],
    wines: [
      { name: 'Pecorino', producer: 'Gentile', type: 'Bianco' },
      {
        name: 'Montepulciano Paries',
        producer: 'La Valle Dei Parete',
        type: 'Rosso',
      },
    ],
    x: '61.21%',
    y: '75.24%',
    nudge: { dx: 0, dy: 0 },
  },
  {
    id: 'cantina-macellaru',
    name: 'Quissi de Santu',
    providers: [],
    wines: [
      { name: 'Ripasso della Valpolicella', producer: 'Tommasi', type: 'Rosso' },
      { name: 'Cerasuolo Scuderie Ducali', producer: 'Centorame', type: 'Rosato' },
    ],
    x: '47.43%',
    y: '72.24%',
    nudge: { dx: -5, dy: 16 },
  },
  {
    id: 'cantina-brunetto',
    name: 'Quissi de Brunetto',
    providers: ['Da Tobia'],
    sentence: 'Fermatevi per gin e amari.',
    x: '47.42%',
    y: '68.00%',
    nudge: { dx: 11, dy: -5 },
  },
  {
    id: 'cantina-ammazzatora',
    name: 'L’ammazzatora',
    providers: ['Il Grembiule Bistrot'],
    sentence:
      'Assaggiate taglieri e dolci, per una pausa che sa di domenica.',
    x: '45.18%',
    y: '60.06%',
    nudge: { dx: 3, dy: -12 },
  },
  {
    id: 'cantina-santu',
    name: 'La cantina a lu Puzzicò',
    providers: ['La Cueva Home Restaurant'],
    sentence:
      'Assaggiate la polenta, un piatto semplice.',
    x: '37.07%',
    y: '57.35%',
    nudge: { dx: -16, dy: 0 },
  },
  {
    id: 'cantina-gabriele',
    name: 'Quissi de Gabriele',
    providers: [],
    wines: [
      { name: 'Montepulciano Incanto', producer: 'Marramiero', type: 'Rosso' },
      { name: 'Pecorino Scuderie Ducali', producer: 'Centorame', type: 'Bianco' },
    ],
    x: '27.65%',
    y: '44.30%',
    nudge: { dx: -11, dy: 7 },
  },
  {
    id: 'piazzale-della-chiesa',
    name: 'Piazzale della chiesa',
    providers: ['Pro Loco Turania'],
    sentence:
      'Assaggiate arrosticini, panini con salsiccia e hot dog: la sosta golosa ai piedi della chiesa.',
    x: '49.40%',
    y: '53.50%',
    nudge: { dx: -11, dy: -14 },
  },
]);

/*
 * Il sigillo del vino è una regola, non un elenco: un punto è un sigillo se e
 * solo se il suo pannello non nomina un provider e lista soltanto i suoi vini.
 * Il raggio del segno visibile è il disco da 22 px per un sigillo e l'anello da
 * 13 px per ogni altro punto.
 */
const panelIsWineOnly = (document, id) => {
  const panel = document.getElementById(`${id}-dialog`);
  const provider = panel.querySelector('.mappa__dialog-provider');
  const wines = panel.querySelectorAll('.mappa__dialog-wine').length;
  return provider === null && wines > 0;
};
/*
 * Il disco da 22 px è del sigillo del vino e del servizio che serve birra;
 * ogni altro punto è l'anello da 13 px. Il raggio è quello del segno visibile,
 * non del bersaglio da 44 px.
 */
const markRadius = (document, entry) =>
  panelIsWineOnly(document, entry.id) || entry.beer ? 11 : 6.5;

/*
 * Il servizio diviso nomina anche il provider nel nome accessibile: il titolo
 * di casa è lo stesso nei due pannelli, quindi il provider è ciò che distingue
 * i due comandi. Gli altri punti restano intitolati dal solo titolo.
 */
const entryLabelledBy = (entry) =>
  entry.split
    ? `${entry.id}-dialog-title ${entry.id}-dialog-provider`
    : `${entry.id}-dialog-title`;
const entryAccessibleName = (entry) =>
  entry.split ? `${entry.name} ${entry.providers[0]}` : entry.name;

/*
 * Un pictogramma Material: decorativo, riempito con currentColor, senza testo
 * né immagini, nel riquadro da ventiquattro unità. Il nome accessibile non
 * passa mai dal disegno. I Bagni e i sigilli del vino condividono il contratto.
 */
function assertMaterialGlyph(svg, label) {
  assert.equal(
    svg.getAttribute('aria-hidden'),
    'true',
    `${label}: il pictogramma non è nascosto a chi non vede`,
  );
  assert.equal(
    svg.getAttribute('focusable'),
    'false',
    `${label}: il pictogramma prende il focus`,
  );
  assert.equal(
    svg.getAttribute('viewBox'),
    '0 0 24 24',
    `${label}: il pictogramma non è nel riquadro da ventiquattro unità`,
  );
  assert.equal(
    svg.getAttribute('fill'),
    'currentColor',
    `${label}: il pictogramma non si riempie con il colore del segno`,
  );
  const paints = [...svg.querySelectorAll('[fill], [stroke]')].flatMap((node) =>
    ['fill', 'stroke'].flatMap((attribute) => {
      const value = node.getAttribute(attribute);
      return value === null ? [] : [value];
    }),
  );
  assert.ok(
    paints.every((value) => value === 'currentColor' || value === 'none'),
    `${label}: il pictogramma ha un colore proprio invece di currentColor`,
  );
  assert.equal(
    svg.querySelector('text, image'),
    null,
    `${label}: il pictogramma porta testo o un'immagine`,
  );
}

/*
 * I due Bagni del piano, con i punti del Comitato — dots 13 e 14 — e lo
 * scostamento del segno, in pixel: `dx`/`dy` spostano la targa dalla chiesa di
 * quanto basta a lasciare leggibile l'etichetta `la chiesa`, a destra e in
 * alto. La targa è un cerchio da 22 px: lo scostamento di 17 px tiene il suo
 * bordo sinistro e quello inferiore dove stavano quelli della targa nuda da
 * 16 px, così i 2,83 px dall'anello di Casianu non cambiano. Il bagno
 * accessibile sta al suo punto, senza scostamento.
 */
const MAPPA_BAGNI = Object.freeze([
  { label: 'Bagno', x: '50.78%', y: '47.44%', sign: { dx: 17, dy: -17 } },
  { label: 'Bagno accessibile', x: '72.33%', y: '82.53%', sign: { dx: 0, dy: 0 } },
]);

/*
 * The names in a provider paragraph, in reading order. A serving names one
 * provider on one line, so the parser still reads a <br> as a split: a stray
 * line break would show up as an extra name in the list.
 */
const providerNames = (paragraph) => {
  if (!paragraph) {
    return [];
  }
  const lines = [[]];
  for (const node of paragraph.childNodes) {
    if (node.nodeType === 3) {
      lines.at(-1).push(node.textContent);
    } else if (node.nodeName === 'BR') {
      lines.push([]);
    }
  }
  return lines.map((chunk) => normalize(chunk.join('')));
};

/*
 * I vini di un pannello, in ordine di lettura: ogni coppia nome + produttore +
 * tipo. Il tipo si legge dentro il nome, accanto al vino; il produttore dalla
 * riga sotto. Un pannello senza lista restituisce [].
 */
const winePairs = (panel) =>
  [...(panel?.querySelectorAll('.mappa__dialog-wine') ?? [])].map((pair) => ({
    name: normalize(pair.querySelector('.mappa__dialog-wine-label')?.textContent),
    producer: normalize(
      pair.querySelector('.mappa__dialog-wine-producer')?.textContent,
    ),
    type: normalize(
      pair.querySelector('.mappa__dialog-wine-name .mappa__dialog-wine-type')
        ?.textContent,
    ),
  }));

// Gli anelli scostati: quelli che portano uno scostamento scritto, e solo quelli.
const displacedDots = () =>
  MAPPA_ENTRIES.filter(({ nudge }) => nudge.dx !== 0 || nudge.dy !== 0);

test('la Mappa del Borgo sta fra la prosa e il Programma e pubblica le voci del piano', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  assert.ok(section, 'manca la Mappa del Borgo');
  assert.equal(
    normalize(section.querySelector('h2')?.textContent),
    'LA MAPPA DEL BORGO',
    'la Mappa non ha la sua etichetta stampata',
  );

  const elements = [...document.querySelectorAll('*')];
  const prose = document.querySelector('#cantine');
  const programme = document.querySelector('#programma');
  assert.ok(elements.indexOf(prose) < elements.indexOf(section), 'la Mappa precede la prosa');
  assert.ok(elements.indexOf(section) < elements.indexOf(programme), 'la Mappa segue il Programma');

  /*
   * The visible list left the page in #82: the dialogs are the only
   * entries, so no list, no <details>, and no second copy of the Cantina text.
   * The only `dl` the chapter may carry is a wine panel's list.
   */
  assert.equal(
    section.querySelectorAll('ul, ol, details, .mappa__list, .mappa__entry').length,
    0,
    'la Mappa ha ancora l’elenco delle voci: i dialoghi sono le uniche voci',
  );
  assert.equal(
    section.querySelectorAll('dl:not(.mappa__dialog-wines)').length,
    0,
    'la Mappa ha un elenco fuori dai pannelli: i dialoghi sono le uniche voci',
  );

  const dialogs = [...section.querySelectorAll('dialog.mappa__dialog')];
  assert.equal(
    dialogs.length,
    MAPPA_ENTRIES.length,
    'la Mappa non ha le voci del piano',
  );
  assert.deepEqual(
    dialogs.map((dialog) => dialog.id),
    MAPPA_ENTRIES.map((entry) => `${entry.id}-dialog`),
    'gli id dei dialoghi non sono quelli attesi, in ordine',
  );

  // The visible text excludes the fallback stylesheet's own source: CSS is not
  // prose, but every Cantina title, provider line, sentence and wine must still
  // appear only in its dialogs. The four Cantine that serve only wine carry a
  // list instead of a sentence, so the expected copy is whichever the row
  // confirms.
  const clone = section.cloneNode(true);
  for (const style of clone.querySelectorAll('style')) {
    style.remove();
  }
  const text = normalize(clone.textContent);
  const quote = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Whole titles, not substrings: `Quissi de Santu` is contained in
  // `Quissi de Santuccella`, and both are rows of their own.
  const count = (value) =>
    (text.match(new RegExp(`(?:^|\\s)${quote(value)}(?=\\s|$)`, 'g')) ?? []).length;
  const sentenceCount = (sentence) =>
    MAPPA_ENTRIES.filter((entry) => entry.sentence === sentence).length;
  // Il titolo di casa si ripete su ogni servizio della Cantina divisa: il
  // conteggio atteso è il numero di voci che lo portano, non sempre uno.
  const nameCount = (name) =>
    MAPPA_ENTRIES.filter((entry) => entry.name === name).length;
  dialogs.forEach((dialog, index) => {
    const expected = MAPPA_ENTRIES[index];
    assert.equal(
      normalize(dialog.querySelector('h3')?.textContent),
      expected.name,
      `il dialogo ${expected.id} non porta il titolo della voce`,
    );
    assert.deepEqual(
      providerNames(dialog.querySelector('.mappa__dialog-provider')),
      expected.providers,
      `il dialogo ${expected.id} non porta i provider confermati, alla lettera`,
    );
    assert.equal(
      count(expected.name),
      nameCount(expected.name),
      `il titolo ${expected.id} compare fuori dai dialoghi: i dialoghi sono l’unica voce`,
    );
    if (expected.wines) {
      assert.equal(
        dialog.querySelector('.mappa__dialog-sentence'),
        null,
        `il dialogo ${expected.id} porta ancora la frase al posto della lista dei vini`,
      );
      const list = dialog.querySelector('.mappa__dialog-wines');
      assert.ok(list, `il dialogo ${expected.id} non porta la lista dei vini`);
      assert.equal(
        normalize(list.getAttribute('aria-label') ?? ''),
        'I vini',
        `la lista dei vini di ${expected.id} non è introdotta come «I vini»`,
      );
      assert.deepEqual(
        winePairs(list),
        expected.wines,
        `la lista dei vini di ${expected.id} non è quella confermata, in ordine`,
      );
    } else {
      assert.equal(
        normalize(dialog.querySelector('.mappa__dialog-sentence')?.textContent),
        expected.sentence,
        `il dialogo ${expected.id} non porta la sua frase, alla lettera`,
      );
      assert.equal(
        dialog.querySelector('.mappa__dialog-wines'),
        null,
        `il dialogo ${expected.id} porta una lista dei vini senza vini confermati`,
      );
      assert.equal(
        count(expected.sentence),
        sentenceCount(expected.sentence),
        `la frase di ${expected.id} compare fuori dal suo dialogo: i dialoghi sono l’unica voce`,
      );
    }
  });

  // I vini vivono solo nei loro pannelli: fuori dai dialoghi non resta né un
  // nome né un produttore.
  const outside = section.cloneNode(true);
  for (const node of outside.querySelectorAll('style, dialog.mappa__dialog')) {
    node.remove();
  }
  const outsideText = normalize(outside.textContent);
  for (const entry of MAPPA_ENTRIES) {
    for (const wine of entry.wines ?? []) {
      assert.ok(
        !outsideText.includes(wine.name),
        `il vino ${wine.name} compare fuori dai dialoghi: i dialoghi sono l’unica voce`,
      );
      assert.ok(
        !outsideText.includes(wine.producer),
        `il produttore ${wine.producer} compare fuori dai dialoghi: i dialoghi sono l’unica voce`,
      );
    }
  }
});

test('le intestazioni, i provider, le frasi e i vini della Mappa sono, in ordine, quelli del piano', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const dialogs = [...section.querySelectorAll('dialog.mappa__dialog')];

  /*
   * The plan's rows are the whole set, in its order: a heading, a provider
   * line, a sentence or a wine list left over from another register would
   * change one of these lists and fail. Pinning the set is how absence is
   * kept — the suite does not reprint the names it retired.
   */
  assert.equal(dialogs.length, MAPPA_ENTRIES.length, 'la Mappa non ha le righe del piano');
  assert.deepEqual(
    dialogs.map((dialog) => normalize(dialog.querySelector('h3')?.textContent)),
    MAPPA_ENTRIES.map((entry) => entry.name),
    'i titoli dei pannelli non sono, in ordine, quelli del piano',
  );
  assert.deepEqual(
    dialogs.map((dialog) => providerNames(dialog.querySelector('.mappa__dialog-provider'))),
    MAPPA_ENTRIES.map((entry) => entry.providers),
    'i provider dei pannelli non sono, in ordine, quelli confermati',
  );
  const panelCopy = (dialog) =>
    dialog.querySelector('.mappa__dialog-wines')
      ? { wines: winePairs(dialog) }
      : {
          sentence: normalize(
            dialog.querySelector('.mappa__dialog-sentence')?.textContent,
          ),
        };
  assert.deepEqual(
    dialogs.map(panelCopy),
    MAPPA_ENTRIES.map((entry) =>
      entry.wines ? { wines: entry.wines } : { sentence: entry.sentence },
    ),
    'le frasi e le liste dei vini dei pannelli non sono, in ordine, quelle approvate',
  );

  /*
   * The old single inside line joined the provider and the food with a dash:
   * it is gone from the markup and from the stylesheet, so no panel can fall
   * back to it.
   */
  assert.equal(
    section.querySelectorAll('.mappa__dialog-inside').length,
    0,
    'la Mappa porta ancora la vecchia riga unica del dentro',
  );
  assert.doesNotMatch(
    stripCssComments(servedStylesheet()),
    /\.mappa__dialog-inside\b/,
    'il foglio conserva la regola della vecchia riga unica',
  );

  // One dot per row and no dot outside the set: the id pairing is the whole
  // register, so a Cantina cannot arrive with a dot and no row or a row and
  // no dot.
  const dots = [...section.querySelectorAll('button.mappa__dot')];
  assert.deepEqual(
    dots.map((dot) => dot.getAttribute('aria-labelledby')),
    MAPPA_ENTRIES.map(entryLabelledBy),
    'i punti non sono nominati, in ordine, dal titolo e dal provider del piano',
  );
});

test('ogni punto della Mappa è un pulsante che apre il suo dialogo e nessun punto porta un numero', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const drawing = section.querySelector('.mappa__drawing');
  assert.ok(drawing, 'manca il riquadro posizionato del disegno');
  const pins = [...drawing.querySelectorAll('button.mappa__dot')];
  assert.equal(pins.length, MAPPA_ENTRIES.length, 'la Mappa non ha un punto per voce');
  assert.equal(
    drawing.querySelectorAll('a.mappa__dot').length,
    0,
    'un punto è ancora un link invece di un pulsante',
  );
  assert.deepEqual(
    pins.map((pin) => pin.getAttribute('data-dialog')),
    MAPPA_ENTRIES.map((entry) => `${entry.id}-dialog`),
    'i punti non aprono i dialoghi delle cantine confermate, in ordine',
  );

  const spots = [];
  pins.forEach((pin, index) => {
    const expected = MAPPA_ENTRIES[index];
    assert.equal(
      pin.getAttribute('type'),
      'button',
      `il punto ${expected.id} non è un pulsante esplicito`,
    );
    assert.equal(
      pin.getAttribute('aria-controls'),
      `${expected.id}-dialog`,
      `il punto ${expected.id} non dichiara il dialogo che apre`,
    );
    // The name lives in one place: the dialog's heading. The dot points at
    // it instead of repeating it in an aria-label.
    assert.equal(
      pin.hasAttribute('aria-label'),
      false,
      `il punto ${expected.id} ripete il nome in un aria-label invece di puntare al dialogo`,
    );
    assert.equal(
      pin.getAttribute('aria-labelledby'),
      entryLabelledBy(expected),
      `il punto ${expected.id} non è intitolato dal titolo e dal provider del suo dialogo`,
    );
    const heading = document.getElementById(`${expected.id}-dialog-title`);
    assert.ok(heading, `manca l'intestazione che nomina il punto ${expected.id}`);
    assert.equal(
      normalize(heading.textContent),
      expected.name,
      `l'intestazione del dialogo ${expected.id} non porta il nome confermato`,
    );
    assert.equal(
      normalize(accessibleName(document, pin)),
      entryAccessibleName(expected),
      `il punto ${expected.id} non ha il nome accessibile della voce`,
    );
    assert.equal(
      normalize(pin.textContent),
      '',
      'un punto porta un numero o un testo: il percorso non è deciso',
    );
    /*
     * Il sigillo del vino: un punto è un sigillo se e solo se il suo pannello
     * non nomina un provider e lista soltanto i suoi vini. Il
     * servizio che serve birra porta invece un disco bordeaux con il boccale:
     * una classe sua, non quella del sigillo. Entrambi i glifi sono decorativi
     * e riempiti con currentColor, come i pictogrammi dei Bagni: non
     * aggiungono una parola, un nome accessibile o un focus.
     */
    const isSeal = panelIsWineOnly(document, expected.id);
    const isBeer = Boolean(expected.beer);
    assert.ok(
      pin.classList.contains('mappa__dot'),
      `il punto ${expected.id} non è più un punto: il sigillo veste il segno, non cambia il comando`,
    );
    assert.equal(
      pin.classList.contains('mappa__dot--seal'),
      isSeal,
      `il punto ${expected.id} non porta il sigillo che il suo pannello chiede`,
    );
    assert.equal(
      pin.classList.contains('mappa__dot--beer'),
      isBeer,
      `il punto ${expected.id} non porta il disco della birra che il suo pannello chiede`,
    );
    const glyphs = [...pin.querySelectorAll('svg')];
    assert.equal(
      glyphs.length,
      isSeal || isBeer ? 1 : 0,
      isSeal
        ? `il sigillo ${expected.id} non porta il bicchiere`
        : isBeer
          ? `il disco ${expected.id} non porta il boccale`
          : `il punto ${expected.id} porta un pictogramma pur servendo altro`,
    );
    if (isSeal || isBeer) {
      const [glyph] = glyphs;
      assert.equal(
        glyph.closest('.mappa__dot-mark'),
        pin.querySelector('.mappa__dot-mark'),
        `il pictogramma di ${expected.id} non sta nel suo segno`,
      );
      assertMaterialGlyph(glyph, `il pictogramma di ${expected.id}`);
      const paths = [...glyph.querySelectorAll('path')];
      assert.equal(
        paths.length,
        1,
        `il pictogramma di ${expected.id} non è l'icona Material attesa`,
      );
      assert.equal(
        paths[0].getAttribute('d'),
        isSeal ? WINE_BAR_PATH : SPORTS_BAR_PATH,
        `il pictogramma di ${expected.id} è una forma ridisegnata invece dell'icona Material`,
      );
    }
    /*
     * La posizione è quella del piano, alla percentuale esatta. Lo
     * scostamento, se c'è, è un altro paio di valori, scritti nel markup: la
     * posizione vera non si sposta e il filo la riporta sulla carta.
     */
    const style = pin.getAttribute('style') ?? '';
    const x = style.match(/--x:\s*([\d.]+%)/)?.[1];
    const y = style.match(/--y:\s*([\d.]+%)/)?.[1];
    assert.equal(x, expected.x, `il punto ${expected.id} non è alla x del piano`);
    assert.equal(y, expected.y, `il punto ${expected.id} non è alla y del piano`);
    const { dx: nx, dy: ny } = expected.nudge;
    const authoredX = style.match(/--nudge-x:\s*(-?\d+)/)?.[1];
    const authoredY = style.match(/--nudge-y:\s*(-?\d+)/)?.[1];
    if (nx === 0 && ny === 0) {
      assert.equal(authoredX, undefined, `il punto ${expected.id} si scosta senza motivo`);
      assert.equal(authoredY, undefined, `il punto ${expected.id} si scosta senza motivo`);
    } else {
      assert.equal(Number(authoredX), nx, `il punto ${expected.id} non è scostato alla x scritta`);
      assert.equal(Number(authoredY), ny, `il punto ${expected.id} non è scostato alla y scritta`);
    }
    /*
     * Il tetto degli 18 px è la regola dei punti singoli. Il servizio diviso
     * è l'eccezione dichiarata: i due punti partono dallo stesso punto vero e
     * devono restare abbastanza distanti che il bersaglio da 44 px dell'uno
     * non copra il centro dell'altro, e per questo si scostano di più.
     */
    if (expected.split) {
      assert.ok(
        Math.hypot(nx, ny) > 18,
        `il punto ${expected.id} non si scosta abbastanza dallo stesso punto vero`,
      );
      assert.ok(
        Math.hypot(nx, ny) <= 40,
        `il punto ${expected.id} si allontana troppo dal suo punto vero`,
      );
    } else {
      assert.ok(
        Math.hypot(nx, ny) <= 18,
        `il punto ${expected.id} si scosta oltre i 18 px`,
      );
    }
    const px = Number.parseFloat(x);
    const py = Number.parseFloat(y);
    assert.ok(
      px > 0 && px < 100 && py > 0 && py < 100,
      `il punto ${expected.id} cade fuori dal piano`,
    );
    // La posizione finale, scostamento compreso: i due servizi della Cantina
    // divisa partono dallo stesso punto vero e restano due segnaposto distinti.
    spots.push(`${x}+${nx}px/${y}+${ny}px`);
    assert.ok(
      document.getElementById(`${expected.id}-dialog`),
      `manca il dialogo ${expected.id}-dialog`,
    );
  });
  assert.equal(
    new Set(spots).size,
    MAPPA_ENTRIES.length,
    'due punti cadono sullo stesso posto: le posizioni sono segnaposto distinti',
  );

  /*
   * Lo scostamento non è una scusa per far cadere due voci sullo stesso punto
   * vero: l'unica coppia che condivide la posizione del piano è quella
   * dichiarata della Cantina divisa. Ogni altra voce ha un punto suo.
   */
  const truePoints = MAPPA_ENTRIES.map((entry) => `${entry.x}/${entry.y}`);
  const sharedPoints = [
    ...new Set(truePoints.filter((point, index) => truePoints.indexOf(point) !== index)),
  ];
  assert.deepEqual(
    sharedPoints,
    ['54.04%/49.44%'],
    'due voci non dichiarate condividono il punto vero del piano',
  );
  assert.deepEqual(
    MAPPA_ENTRIES.filter((entry) => `${entry.x}/${entry.y}` === sharedPoints[0])
      .map((entry) => entry.id)
      .sort(),
    ['cantina-callaru-capocce', 'cantina-callaru-palaterra'],
    'la coppia che condivide il punto vero non è quella della Cantina divisa',
  );

  // The dialogs are the only entries: the old list ids are gone, and each
  // Cantina keeps one dot bound to its one dialog.
  for (const entry of MAPPA_ENTRIES) {
    assert.equal(
      document.getElementById(entry.id),
      null,
      `resta una voce separata dal dialogo: ${entry.id}`,
    );
    assert.equal(
      pins.filter((pin) => pin.getAttribute('data-dialog') === `${entry.id}-dialog`)
        .length,
      1,
      `la voce ${entry.id} non ha un solo punto`,
    );
  }
});

test('ogni anello scostato è legato al suo punto vero da un filo, e solo lui', () => {
  const document = loadSite();
  const layer = document.querySelector('.mappa__zoom');
  const dots = [...layer.querySelectorAll('button.mappa__dot')];
  assert.equal(dots.length, MAPPA_ENTRIES.length, 'la Mappa non ha un punto per voce');

  const displaced = displacedDots();

  dots.forEach((dot, index) => {
    const expected = MAPPA_ENTRIES[index];
    const { dx: nx, dy: ny } = expected.nudge;
    const leaders = [...dot.querySelectorAll('.mappa__leader')];
    if (nx === 0 && ny === 0) {
      assert.equal(
        leaders.length,
        0,
        `il punto ${expected.id} non si scosta ma porta un filo`,
      );
      return;
    }
    assert.equal(leaders.length, 1, `il punto ${expected.id} non ha il suo filo`);
    const [leader] = leaders;
    assert.equal(
      leader.getAttribute('aria-hidden'),
      'true',
      `il filo di ${expected.id} è letto da chi non vede`,
    );
    assert.equal(
      normalize(leader.textContent),
      '',
      `il filo di ${expected.id} porta testo, una punta o un tappo`,
    );
    // Il filo è sotto l'anello: primo figlio, poi il segno del punto.
    assert.equal(
      dot.firstElementChild,
      leader,
      `il filo di ${expected.id} non parte dal punto vero`,
    );
    assert.equal(
      leader.nextElementSibling?.classList.contains('mappa__dot-mark'),
      true,
      `il filo di ${expected.id} copre l’anello invece di passargli sotto`,
    );
    // Lo scostamento sta nel markup, non nello script: due numeri interi.
    const style = dot.getAttribute('style') ?? '';
    assert.equal(style.match(/--nudge-x:\s*(-?\d+)/)?.[1], String(nx));
    assert.equal(style.match(/--nudge-y:\s*(-?\d+)/)?.[1], String(ny));
  });

  // Il filo è solo di chi si scosta: dieci anelli su dodici.
  assert.equal(
    document.querySelectorAll('.mappa__dot .mappa__leader').length,
    displaced.length,
    'la pagina non porta un filo per ogni anello scostato',
  );
  assert.ok(
    [...document.querySelectorAll('.mappa__leader')].every(
      (leader) =>
        leader.closest('button.mappa__dot') !== null ||
        leader.closest('.mappa__bagno') !== null,
    ),
    'un filo vive fuori dal punto o dalla targa che lo possiede',
  );

  // Lo script non conosce né lo scostamento né il filo.
  const code = executableScripts(document)[0].textContent;
  assert.doesNotMatch(
    code,
    /nudge|leader|hypot|atan2/i,
    'lo script calcola lo scostamento o disegna il filo',
  );
});

test('il filo del punto è un pixel d’oro, senza punta né tappo, e cresce col disegno', () => {
  const css = stripCssComments(servedStylesheet());
  const leader = ruleBodyFor(css, '.mappa__leader');
  assert.ok(leader, 'manca la regola del filo che lega l’anello al punto vero');
  assert.match(leader, /position:\s*absolute/, 'il filo non è posato sul piano');
  assert.match(leader, /block-size:\s*1px/, 'il filo non è di un pixel');
  assert.match(leader, /background:\s*var\(--gold\)/, 'il filo non è d’oro');
  assert.match(leader, /pointer-events:\s*none/, 'il filo intercetta il tocco');
  assert.doesNotMatch(leader, /border-radius/, 'il filo ha un tappo tondo');
  assert.doesNotMatch(leader, /\bborder\s*:/, 'il filo porta un bordo o una punta');
  assert.doesNotMatch(
    leader,
    /\b(?:animation|transition)\s*:/,
    'il filo aggiunge movimento',
  );
  // Nessuna punta, nessun tappo, nessun secondo segno.
  assert.doesNotMatch(css, /\.mappa__leader[^{]*::(?:before|after)/s, 'il filo porta un secondo segno');
  assert.doesNotMatch(leader, /marker|clip-path/, 'il filo porta una punta o un taglio');

  /*
   * La geometria viene dagli stessi due numeri scritti sul punto: la
   * lunghezza è la loro ipotenusa e l'angolo la loro direzione. Lo script non
   * li tocca; il filo sta nel layer che lo zoom scala con il disegno.
   */
  assert.match(
    leader,
    /calc\(\s*hypot\(\s*var\(--nudge-x\)\s*,\s*var\(--nudge-y\)\s*\)\s*\*\s*1px\s*\)/,
    'il filo non prende la lunghezza dallo scostamento scritto',
  );
  assert.match(
    leader,
    /atan2\(\s*var\(--nudge-y\)\s*,\s*var\(--nudge-x\)\s*\)/,
    'il filo non prende la direzione dallo scostamento scritto',
  );
  assert.match(
    ruleBodyFor(css, '.mappa__dot'),
    /var\(--nudge-x,\s*0\)\s*\*\s*1px/,
    'il punto non si scosta della x scritta',
  );
  assert.match(
    ruleBodyFor(css, '.mappa__dot'),
    /var\(--nudge-y,\s*0\)\s*\*\s*1px/,
    'il punto non si scosta della y scritta',
  );
});

test('ogni voce si apre in un dialogo nativo, intitolato col suo nome, col provider e con la frase', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const dialogs = [...section.querySelectorAll('dialog.mappa__dialog')];
  assert.equal(
    dialogs.length,
    MAPPA_ENTRIES.length,
    'la Mappa non ha un dialogo per voce',
  );
  assert.deepEqual(
    dialogs.map((dialog) => dialog.id),
    MAPPA_ENTRIES.map((entry) => `${entry.id}-dialog`),
    'gli id dei dialoghi non sono quelli attesi, in ordine',
  );

  const withProvider = MAPPA_ENTRIES.filter((entry) => entry.providers.length > 0);

  dialogs.forEach((dialog, index) => {
    const expected = MAPPA_ENTRIES[index];
    assert.ok(
      !dialog.hasAttribute('open'),
      `il dialogo ${expected.id} si apre da solo`,
    );

    const heading = dialog.querySelector('h3');
    assert.ok(heading, `il dialogo ${expected.id} non ha il titolo`);
    assert.equal(
      dialog.getAttribute('aria-labelledby'),
      entryLabelledBy(expected),
      `il dialogo ${expected.id} non è intitolato dal titolo e dal provider`,
    );
    assert.equal(
      normalize(heading.textContent),
      expected.name,
      `il titolo del dialogo ${expected.id} non è il nome della voce`,
    );
    assert.equal(
      normalize(accessibleName(document, dialog)),
      entryAccessibleName(expected),
      `il dialogo ${expected.id} non è annunciato col nome della voce`,
    );

    /*
     * The provider is its own paragraph under the heading, present only where
     * the Comitato confirmed one. Where no provider is confirmed the element
     * is absent — not empty, not a dash and not an invented name. The panel's
     * last content is the sentence, or the wine list on the four Cantine that
     * serve only wine.
     */
    const provider = dialog.querySelector('.mappa__dialog-provider');
    const sentence = dialog.querySelector('.mappa__dialog-sentence');
    if (expected.providers.length === 0) {
      assert.equal(
        provider,
        null,
        `il dialogo ${expected.id} porta una riga del provider senza un provider confermato`,
      );
    } else {
      assert.ok(provider, `il dialogo ${expected.id} non ha la riga del provider`);
      assert.deepEqual(
        providerNames(provider),
        expected.providers,
        `il dialogo ${expected.id} non nomina i provider confermati, alla lettera`,
      );
      // Un servizio nomina un provider solo: nessuna riga si spezza più.
      assert.equal(
        provider.querySelectorAll('br').length,
        Math.max(expected.providers.length - 1, 0),
        `i provider di ${expected.id} non stanno uno per riga`,
      );
      assert.equal(
        heading.nextElementSibling,
        provider,
        `la riga del provider di ${expected.id} non segue il titolo`,
      );
      // Il servizio diviso nomina il provider nel nome accessibile, e per
      // questo il paragrafo porta l'id a cui punta aria-labelledby.
      if (expected.split) {
        assert.equal(
          provider.getAttribute('id'),
          `${expected.id}-dialog-provider`,
          `la riga del provider di ${expected.id} non è nominabile dal punto`,
        );
      }
    }
    if (expected.wines) {
      assert.equal(
        sentence,
        null,
        `il dialogo ${expected.id} porta ancora una frase oltre alla lista dei vini`,
      );
      const list = dialog.querySelector('.mappa__dialog-wines');
      assert.ok(list, `il dialogo ${expected.id} non ha la lista dei vini`);
      assert.equal(
        normalize(list.getAttribute('aria-label') ?? ''),
        'I vini',
        `la lista dei vini di ${expected.id} non è introdotta come «I vini»`,
      );
      assert.equal(
        list.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]'),
        null,
        `la lista dei vini di ${expected.id} porta un titolo visibile`,
      );
      assert.deepEqual(
        winePairs(list),
        expected.wines,
        `la lista dei vini di ${expected.id} non è quella approvata`,
      );
      assert.equal(
        (provider ?? heading).nextElementSibling,
        list,
        `la lista dei vini di ${expected.id} non segue il titolo`,
      );
    } else {
      assert.ok(sentence, `il dialogo ${expected.id} non ha la sua frase`);
      assert.equal(
        normalize(sentence.textContent),
        expected.sentence,
        `la frase del dialogo ${expected.id} non è quella approvata`,
      );
      assert.equal(
        dialog.querySelector('.mappa__dialog-wines'),
        null,
        `il dialogo ${expected.id} porta una lista dei vini senza vini confermati`,
      );
      assert.equal(
        provider ? provider.nextElementSibling : heading.nextElementSibling,
        sentence,
        `la frase di ${expected.id} non segue il provider o, se manca, il titolo`,
      );
    }

    // La cautela è uscita da ogni pannello: il piano colloca i punti.
    assert.equal(
      Boolean(dialog.querySelector('.mappa__dialog-note')),
      false,
      `il dialogo ${expected.id} porta ancora la nota sulla posizione`,
    );
    assert.doesNotMatch(
      normalize(dialog.textContent),
      /Posizione indicativa|indicativ/i,
      `il dialogo ${expected.id} si scusa ancora per le posizioni`,
    );
    const close = dialog.querySelector('button[data-close]');
    assert.ok(close, `il dialogo ${expected.id} non ha il controllo Chiudi`);
    assert.equal(
      close.getAttribute('type'),
      'button',
      'Chiudi non è un pulsante esplicito',
    );
    assert.equal(
      normalize(close.textContent),
      'Chiudi',
      'il controllo di chiusura non dice Chiudi',
    );
    assert.equal(
      close.previousElementSibling,
      expected.wines ? dialog.querySelector('.mappa__dialog-wines') : sentence,
      `Chiudi non segue la frase o la lista dei vini nel dialogo ${expected.id}`,
    );
  });

  // Eight of the twelve panels name a provider; the split Cantina's two panels
  // name one each, so no provider line breaks any more.
  assert.equal(
    section.querySelectorAll('.mappa__dialog-provider').length,
    withProvider.length,
    'la Mappa non ha una riga del provider per ogni voce con un provider confermato',
  );
  assert.equal(
    section.querySelectorAll('.mappa__dialog-provider br').length,
    0,
    'la riga del provider sta ancora su due righe',
  );
});

test('senza JavaScript i dodici dialoghi scorrono sotto il piano, mentre Chiudi e i punti tacciono', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const fallback = section.querySelector('noscript');
  assert.ok(fallback, 'manca il ripiego senza JavaScript');
  const style = fallback.querySelector('style');
  assert.ok(style, 'il ripiego senza JavaScript non porta il suo foglio');
  const css = stripCssComments(style.textContent ?? '');

  /*
   * A closed <dialog> is display:none from the browser's own stylesheet; the
   * fallback resets that and the browser's positioning, so the entries
   * flow in the chapter under the plan instead of floating in a modal box.
   */
  const panel = ruleBodyFor(css, '.mappa__dialog');
  assert.match(panel, /display:\s*block/, 'senza JavaScript il dialogo resta chiuso');
  assert.match(panel, /position:\s*static/, 'il dialogo resta posizionato dall’interfaccia');
  assert.match(panel, /inset:\s*auto/, 'il dialogo conserva l’inset dell’interfaccia');
  assert.match(
    panel,
    /(?:inline-size|width):\s*auto/,
    'il dialogo conserva la larghezza dell’interfaccia',
  );
  assert.match(
    panel,
    /(?:max-inline-size|max-width):\s*none/,
    'il dialogo conserva il limite di larghezza dell’interfaccia',
  );
  assert.match(
    panel,
    /(?:max-block-size|max-height):\s*none/,
    'il dialogo conserva il limite di altezza dell’interfaccia',
  );

  // The page's spacing, and a gold hairline between the stacked entries.
  assert.match(
    css,
    /\.mappa__dialog\s*\+\s*\.mappa__dialog\s*\{[^}]*(?:border-block-start|border-top):[^;}]*var\(--rule\)/s,
    'i dialoghi in linea non hanno il filo d’oro che li separa',
  );

  // The dead controls go: a dot with no script opens nothing, and Chiudi has
  // no modal to close.
  assert.match(
    ruleBodyFor(css, '.mappa__dot'),
    /display:\s*none/,
    'senza JavaScript i punti morti restano sul piano',
  );
  assert.match(
    ruleBodyFor(css, '.mappa__dialog-close'),
    /display:\s*none/,
    'senza JavaScript Chiudi resta in una voce che non è un dialogo',
  );

  // The Cassa ring is a screen mark: without JavaScript the hollow gold ring
  // goes, but the `Cassa` label stays with the plan.
  assert.match(
    ruleBodyFor(css, '.mappa__cassa-mark'),
    /display:\s*none/,
    'senza JavaScript l’anello della Cassa resta sul piano',
  );
  assert.doesNotMatch(
    ruleBodyFor(css, '.mappa__cassa'),
    /display:\s*none/,
    'senza JavaScript la Cassa sparisce con il suo segno',
  );

  // The fallback hides controls, not content: the plan and its labels stay.
  for (const selector of ['.mappa__plan', '.mappa__label', '.mappa__board']) {
    assert.doesNotMatch(
      ruleBodyFor(css, selector),
      /display:\s*none/,
      `senza JavaScript il piano perde ${selector}`,
    );
  }

  // Anche i due Bagni sono contenuto, non comandi: il ripiego non li nasconde.
  for (const selector of ['.mappa__bagno', '.mappa__bagno svg']) {
    assert.doesNotMatch(
      ruleBodyFor(css, selector),
      /display:\s*none/,
      `senza JavaScript il piano perde la targa ${selector}`,
    );
  }

  // The dialogs follow the plan, and they are the same entries: the
  // fallback reuses their content instead of adding a second list.
  const order = [
    ...section.querySelectorAll('figure.mappa__board, dialog.mappa__dialog'),
  ];
  assert.equal(
    order.length,
    MAPPA_ENTRIES.length + 1,
    'il ripiego non mostra il piano e i dodici dialoghi',
  );
  assert.ok(
    order[0].classList.contains('mappa__board'),
    'i dialoghi precedono il piano nel ripiego',
  );
});

test('in stampa il piano e i dodici dialoghi si seguono, Chiudi si nasconde e i punti restano segni', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const css = stripCssComments(servedStylesheet());
  const blocks = atRuleBlocks(css, '@media\\s+print\\s*\\{');
  assert.equal(blocks.length, 1, 'manca la regola di stampa della Mappa');
  const block = css.slice(blocks[0].start, blocks[0].end + 1);

  const panel = ruleBodyFor(block, '.mappa__dialog');
  assert.match(panel, /display:\s*block/, 'in stampa i dialoghi non si vedono');
  assert.match(panel, /position:\s*static/, 'in stampa i dialoghi restano posizionati');
  assert.match(
    panel,
    /(?:max-block-size|max-height):\s*none/,
    'in stampa il dialogo resta limitato all’altezza dello schermo',
  );
  assert.match(
    panel,
    /break-inside:\s*avoid/,
    'in stampa una voce può spezzarsi fra due pagine',
  );
  assert.match(
    ruleBodyFor(block, '.mappa__dialog-close'),
    /display:\s*none/,
    'in stampa Chiudi resta sulla carta',
  );
  assert.match(
    block,
    /\.mappa__dot\s*\{[^}]*(?:-webkit-)?print-color-adjust:\s*exact/s,
    'in stampa i punti perdono il loro riempimento',
  );

  // Le due Casse sono segni stampati: l’anello resta e il colore non si perde.
  assert.match(
    block,
    /\.mappa__cassa\s*\{[^}]*(?:-webkit-)?print-color-adjust:\s*exact/s,
    'in stampa le Casse perdono il loro colore',
  );
  assert.doesNotMatch(
    ruleBodyFor(block, '.mappa__cassa'),
    /display:\s*none/,
    'in stampa le Casse spariscono',
  );

  // Le due targhe dei Bagni sono segni stampati: restano e tengono il bronzo.
  assert.match(
    block,
    /\.mappa__bagno\s*\{[^}]*(?:-webkit-)?print-color-adjust:\s*exact/s,
    'in stampa i Bagni perdono il loro colore',
  );
  assert.doesNotMatch(
    ruleBodyFor(block, '.mappa__bagno'),
    /display:\s*none/,
    'in stampa i Bagni spariscono',
  );
  assert.equal(
    section.querySelectorAll('.mappa__cassa').length,
    2,
    'la stampa non porta le due Casse',
  );
  // Il filo è dentro il punto, e il punto dice di stampare il suo inchiostro:
  // l'oro del filo va sulla carta con l'anello.
  assert.equal(
    section.querySelectorAll('.mappa__dot .mappa__leader').length,
    displacedDots().length,
    'la stampa non porta il filo di ogni anello scostato',
  );
  assert.ok(
    [...section.querySelectorAll('.mappa__leader')].every(
      (leader) =>
        leader.closest('.mappa__dot') !== null ||
        leader.closest('.mappa__bagno') !== null,
    ),
    'in stampa un filo vive fuori dal punto o dalla targa che lo porta sulla carta',
  );
  assert.doesNotMatch(
    ruleBodyFor(block, '.mappa__plan'),
    /display:\s*none/,
    'in stampa il piano sparisce',
  );
  assert.match(
    ruleBodyFor(block, 'figure.mappa__board'),
    /break-inside:\s*avoid/,
    'in stampa il piano può spezzarsi fra due pagine',
  );
  assert.match(
    ruleBodyFor(block, 'figure.mappa__board'),
    /max-inline-size:\s*38rem/,
    'in stampa il piano non è dimensionato per stare in una pagina',
  );
  assert.match(
    block,
    /\.chapter\.mappa > \.mappa__board\s*\{[^}]*animation-name:\s*none/s,
    'in stampa il piano resta tagliato dall’animazione di rivelazione',
  );

  // The print view reuses the same dialogs, after the plan.
  const order = [
    ...section.querySelectorAll('figure.mappa__board, dialog.mappa__dialog'),
  ];
  assert.equal(
    order.length,
    MAPPA_ENTRIES.length + 1,
    'la stampa non ha il piano e le voci',
  );
  assert.ok(
    order[0].classList.contains('mappa__board'),
    'in stampa le voci precedono il piano',
  );
});

test('il dialogo della Mappa si posa aprendosi e si ritira chiudendosi, e la carta resta ferma', () => {
  const css = stripCssComments(servedStylesheet());
  const noPreference = atRuleBlocks(
    css,
    '@media\\s*\\(prefers-reduced-motion:\\s*no-preference\\)',
  );
  const screen = atRuleBlocks(css, '@media\\s+screen\\s*\\{');
  assert.equal(screen.length, 1, 'manca il blocco di movimento del dialogo');
  const { start, end } = screen[0];
  assert.ok(
    noPreference.some((outer) => start > outer.start && end < outer.end),
    'il movimento del dialogo sta fuori da no-preference',
  );

  /*
   * The panel is not a card that pops: it is laid down a few pixels high and
   * inked into the page while the scrim darkens, and it leaves the same way.
   * `allow-discrete` on `display` and `overlay` is what lets a native dialog
   * animate its closing at all: without it the browser drops the whole
   * transition and the panel snaps shut.
   */
  const motion = css.slice(start, end + 1);
  const panel = ruleBodyFor(motion, '.mappa__dialog');
  assert.match(panel, /transition:/, 'il dialogo compare senza movimento');
  assert.match(
    panel,
    /opacity\s+var\(--motion-[a-z-]+\)/,
    'l’opacità del dialogo non usa un token',
  );
  assert.match(
    panel,
    /transform\s+var\(--motion-[a-z-]+\)/,
    'la posizione del dialogo non usa un token',
  );
  assert.match(
    panel,
    /display\s+var\(--motion-[a-z-]+\)\s+allow-discrete/,
    'il dialogo non resta disegnato mentre si chiude',
  );
  assert.match(
    panel,
    /overlay\s+var\(--motion-[a-z-]+\)\s+allow-discrete/,
    'il dialogo lascia il livello superiore prima di svanire',
  );

  const closed = ruleBodyFor(motion, '.mappa__dialog:not([open])');
  assert.match(closed, /opacity:\s*0/, 'il dialogo chiuso resta opaco');
  assert.match(
    closed,
    /transform:\s*translateY\(/,
    'il dialogo chiuso non si abbassa',
  );

  assert.match(
    motion,
    /@starting-style\s*\{\s*\.mappa__dialog\[open\]\s*\{[^}]*opacity:\s*0[^}]*transform:\s*translateY\(/s,
    'manca lo stato di partenza del dialogo che si apre',
  );

  const backdrop = motion.match(/\.mappa__dialog::backdrop\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(backdrop, /transition:/, 'il velo non ha movimento');
  assert.match(
    backdrop,
    /opacity\s+var\(--motion-[a-z-]+\)/,
    'il velo non sfuma con un token',
  );
  assert.match(
    motion,
    /\.mappa__dialog:not\(\[open\]\)::backdrop\s*\{[^}]*opacity:\s*0/s,
    'il velo resta acceso quando il dialogo si chiude',
  );
  assert.match(
    motion,
    /@starting-style\s*\{\s*\.mappa__dialog\[open\]::backdrop\s*\{[^}]*opacity:\s*0/s,
    'il velo compare di colpo all’apertura',
  );

  /*
   * The fallback flows the same closed dialogs into the chapter, so it
   * must undo the closed state the motion adds; otherwise a reader without
   * JavaScript gets invisible entries.
   */
  const document = loadSite();
  const fallback = stripCssComments(
    document.querySelector('section.mappa noscript style')?.textContent ?? '',
  );
  const fallbackPanel = ruleBodyFor(fallback, '.mappa__dialog');
  assert.match(
    fallbackPanel,
    /opacity:\s*1/,
    'senza JavaScript i dodici dialoghi restano trasparenti',
  );
  assert.match(
    fallbackPanel,
    /transform:\s*none/,
    'senza JavaScript i dodici dialoghi restano abbassati',
  );
});

test('i punti della Mappa fioriscono il proprio inchiostro, e la carta resta ferma', () => {
  const css = stripCssComments(servedStylesheet());
  const noPreference = atRuleBlocks(
    css,
    '@media\\s*\\(prefers-reduced-motion:\\s*no-preference\\)',
  );
  const screen = atRuleBlocks(css, '@media\\s+screen\\s*\\{');
  assert.equal(screen.length, 1, 'manca il blocco di movimento dello schermo');
  const { start, end } = screen[0];
  assert.ok(
    noPreference.some((outer) => start > outer.start && end < outer.end),
    'il battito dei punti sta fuori da no-preference',
  );

  /*
   * The dot is a hotspot: a hairline ring of its own ink leaves the mark and
   * thins out as it grows to the 44 px target, so the plan keeps saying it can
   * be opened where nothing hovers. The dot itself never moves or changes
   * colour, and the ring starts and ends invisible so the loop has no seam.
   */
  const motion = css.slice(start, end + 1);
  const ring = ruleBodyFor(motion, '.mappa__dot-mark::before');
  assert.match(ring, /content:\s*""/, 'il punto non ha il suo anello');
  assert.match(ring, /inline-size:\s*13px/, 'l’anello non parte dal segno');
  assert.match(ring, /border-radius:\s*50%/, 'l’anello non è tondo');
  assert.match(ring, /pointer-events:\s*none/, 'l’anello intercetta il tocco');
  assert.match(
    ring,
    /border:\s*[^;]*currentColor/,
    'l’anello non è nell’inchiostro del punto',
  );
  assert.match(
    ring,
    /animation:\s*ink-bloom\s+var\(--motion-bloom\)[^;]*\binfinite\b/,
    'il punto non respira',
  );

  /*
   * Il sigillo è più largo del punto semplice: il suo anello parte dal bordo
   * del disco da 22 px, così fiorisce dal segno com'è. Lo scatto, il bersaglio
   * da 44 px e il filo non cambiano; l'anello è lo stesso, non un secondo.
   */
  const sealRing = ruleBodyFor(motion, '.mappa__dot--seal .mappa__dot-mark::before');
  assert.ok(sealRing, 'l’anello del sigillo non fiorisce');
  assert.match(sealRing, /inline-size:\s*var\(--seal-size\)/, 'l’anello del sigillo non parte dal disco');
  assert.match(sealRing, /block-size:\s*var\(--seal-size\)/, 'l’anello del sigillo non parte dal disco');
  assert.match(sealRing, /--bloom-scale:\s*2\b/, 'l’anello del sigillo supera il bersaglio da 44 px');
  assert.doesNotMatch(
    sealRing,
    /animation|border:|content:/,
    'l’anello del sigillo è una seconda animazione invece della stessa',
  );

  const keyframes = atRuleBlocks(css, '@keyframes\\s+ink-bloom\\s*\\{');
  assert.equal(keyframes.length, 1, 'manca la fioritura dei punti');
  const bloom = css.slice(keyframes[0].start, keyframes[0].end);
  assert.match(
    bloom,
    /scale\(var\(--bloom-scale,\s*3\.2\)\)/,
    'l’anello non si allarga fino al bersaglio da 44 px',
  );
  assert.doesNotMatch(
    bloom,
    /\b(?:color|background|border-color)\s*:/,
    'la fioritura cambia colore invece di diradarsi',
  );

  /*
   * One step behind the last: the first dot has no delay and the rest carry
   * the multipliers from one to the last, so the dots read as one field. The
   * multiplier is each dot's own `--bloom`, written in its markup, so adding a
   * dot needs no stylesheet rule — only its place in the plan. One rule, not
   * one positional selector per dot.
   */
  assert.match(
    motion,
    /animation-delay:\s*calc\(\s*var\(--motion-bloom-step\)\s*\*\s*var\(--bloom(?:,\s*0)?\)\s*\)/,
    'lo sfalsamento dei punti non moltiplica il proprio --bloom',
  );
  assert.equal(
    [...motion.matchAll(/var\(--bloom\b/g)].length,
    1,
    'lo sfalsamento dei punti non è una regola sola',
  );
  assert.doesNotMatch(
    motion,
    /\.mappa__dot:nth-of-type\(\d+\)\s+\.mappa__dot-mark::before/,
    'lo sfalsamento dei punti dipende ancora dalla posizione nel documento',
  );
  const document = loadSite();
  const staggered = [...document.querySelectorAll('.mappa__zoom button.mappa__dot')];
  assert.equal(staggered.length, MAPPA_ENTRIES.length, 'la Mappa non ha un punto per voce');
  assert.deepEqual(
    staggered.map((dot) => {
      const style = dot.getAttribute('style') ?? '';
      return Number(style.match(/--bloom:\s*(\d+)/)?.[1]);
    }),
    MAPPA_ENTRIES.map((_, index) => index),
    'i punti non portano, in ordine di piano, il proprio passo di fioritura',
  );

  /*
   * Nothing of the ring exists without motion: the base stylesheet has no
   * pseudo, so under reduce and on paper the dots are the plain marks they
   * were and the page is the finished spread.
   */
  const keyframeBlocks = atRuleBlocks(css, '@keyframes\\s+[\\w-]+\\s*\\{');
  const base = withoutBlocks(css, [...noPreference, ...keyframeBlocks]);
  assert.doesNotMatch(
    base,
    /\.mappa__dot-mark::before/,
    'l’anello dei punti esiste anche senza movimento',
  );

  /*
   * The dots pause behind a Cantina panel only. Once the map opens, the
   * drawing and its dots leave the chapter for the map dialog, and a panel
   * opened from a dot stacks over that dialog rather than nesting inside it:
   * the pause therefore answers to the page, wherever the dots now live.
   * Inside the expanded map the dots are the surface's own hotspots and keep
   * pulsing; the map being open is not itself a reason to stop them. No key
   * handler and no third animation.
   */
  assert.match(
    motion,
    /body:has\(\s*dialog\.mappa__dialog\[open\]\s*\)\s+\.mappa__dot-mark::before\s*\{[^}]*animation-play-state:\s*paused/s,
    'i punti non tacciono quando un pannello è aperto sopra la Mappa',
  );
  assert.doesNotMatch(
    motion,
    /dialog\.mappa__map\[open\][^\{]*\.mappa__dot-mark::before\s*\{[^}]*animation-play-state:\s*paused/s,
    'la Mappa aperta ferma da sola l’anello dei punti',
  );
  assert.doesNotMatch(
    motion,
    /section\.mappa:has\(\.mappa__dialog\[open\]\)\s+\.mappa__dot-mark::before\s*\{/s,
    'la pausa dei punti risponde ancora solo al capitolo, dove i punti non stanno più',
  );
});

test('il disco della birra prende la ricetta del sigillo senza esserne il sigillo', () => {
  const css = stripCssComments(servedStylesheet());

  // Il disco è da 22 px col boccale da 16, riempito del bordeaux del segno.
  const variables = ruleBodyFor(css, '.mappa__dot--beer');
  assert.match(variables, /--disc-size:\s*22px/, 'il disco della birra non è da 22 px');
  assert.match(variables, /--disc-glyph:\s*16px/, 'il boccale della birra non è da 16 px');
  const mark = ruleBodyFor(css, '.mappa__dot--beer .mappa__dot-mark');
  assert.match(mark, /inline-size:\s*var\(--disc-size\)/, 'il disco non prende la sua larghezza');
  assert.match(mark, /block-size:\s*var\(--disc-size\)/, 'il disco non prende la sua altezza');
  assert.match(mark, /background:\s*var\(--ink\)/, 'il disco non è del bordeaux del segno');
  assert.match(mark, /border-radius:\s*50%/, 'il disco non è tondo');
  assert.match(
    ruleBodyFor(css, '.mappa__dot--beer .mappa__dot-mark::after'),
    /content:\s*none/,
    'il punto interno del segno semplice si disegna dentro il disco',
  );
  const glyph = ruleBodyFor(css, '.mappa__dot--beer .mappa__dot-mark svg');
  assert.match(glyph, /inline-size:\s*var\(--disc-glyph\)/, 'il boccale non ha la sua misura');
  assert.match(glyph, /color:\s*var\(--surface\)/, 'il boccale non è di crema');

  // Il bronzo del passaggio e del focus, e null'altro: il disco non aggiunge
  // un secondo segno.
  assert.match(
    css,
    /\.mappa__dot--beer:hover \.mappa__dot-mark,\s*\.mappa__dot--beer:focus-visible \.mappa__dot-mark\s*\{[^}]*background:\s*var\(--link-hover\)/s,
    'il disco della birra non passa al bronzo col passaggio',
  );

  // La fioritura parte dal bordo del disco e si ferma sul bersaglio da 44 px.
  const noPreference = atRuleBlocks(
    css,
    '@media\\s*\\(prefers-reduced-motion:\\s*no-preference\\)',
  );
  const screen = atRuleBlocks(css, '@media\\s+screen\\s*\\{');
  const motion = css.slice(screen[0].start, screen[0].end + 1);
  assert.ok(
    noPreference.some(
      (outer) => screen[0].start > outer.start && screen[0].end < outer.end,
    ),
    'la fioritura del disco sta fuori da no-preference',
  );
  const ring = ruleBodyFor(motion, '.mappa__dot--beer .mappa__dot-mark::before');
  assert.match(ring, /--bloom-scale:\s*2\b/, 'l’anello del disco supera il bersaglio da 44 px');
  assert.match(ring, /inline-size:\s*var\(--disc-size\)/, 'l’anello del disco non parte dal disco');
  assert.match(ring, /block-size:\s*var\(--disc-size\)/, 'l’anello del disco non parte dal disco');

  // Il disco è un punto stampato: la regola di stampa dei punti vale anche
  // per lui, perché il disco è un `.mappa__dot`.
  const blocks = atRuleBlocks(css, '@media\\s+print\\s*\\{');
  const print = css.slice(blocks[0].start, blocks[0].end + 1);
  assert.match(
    print,
    /\.mappa__dot\s*\{[^}]*(?:-webkit-)?print-color-adjust:\s*exact/s,
    'in stampa il disco della birra perde il suo riempimento',
  );
});

test('la Mappa non conta, non disegna un percorso e non nomina ciò che non è confermato', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  // The visible text, not the fallback stylesheet's source: CSS carries
  // numbers (a pixel hairline), and the guard is about what a reader sees.
  const clone = section.cloneNode(true);
  for (const style of clone.querySelectorAll('style')) {
    style.remove();
  }
  const text = normalize(clone.textContent);

  // Il capitolo non porta alcuna cifra: né una conta né un numero di punto —
  // salvo la cifra che fa parte del nome confermato «La Forcella - 7 Capocce».
  const withoutProviderDigit = text.replace('La Forcella - 7 Capocce', '');
  assert.doesNotMatch(
    withoutProviderDigit,
    /\d/,
    'la Mappa porta un numero: una conta o un numero di punto',
  );
  assert.equal(
    section.querySelectorAll('.mappa__route').length,
    0,
    'la Mappa disegna un percorso: il registro lo lascia indeciso',
  );
  assert.equal(
    (text.match(/Piazza Umberto I/g) ?? []).length,
    1,
    'la piazza non compare una sola volta nel corpo visibile',
  );

  /*
   * Il sigillo è una regola, non un elenco: un punto è un sigillo se e solo
   * se il suo pannello non nomina un provider e lista soltanto i suoi vini.
   * Oggi sono quattro, e la suite li nomina verbatim perché un edit di
   * contenuto che ne cambi il numero si veda in revisione e non si scopra
   * sulla pagina. Brunetto, che ha un provider ma nessun piatto, resta un
   * punto semplice: il segno dice «solo vino», non «cibo».
   */
  const sealIds = [
    'cantina-casianu',
    'cantina-santuccella',
    'cantina-macellaru',
    'cantina-gabriele',
  ];
  assert.deepEqual(
    [...section.querySelectorAll('button.mappa__dot--seal')].map((pin) =>
      pin.getAttribute('data-dialog').replace(/-dialog$/, ''),
    ),
    sealIds,
    'i sigilli del vino non sono i quattro punti che i pannelli confermano',
  );
  for (const entry of MAPPA_ENTRIES) {
    const shouldSeal = panelIsWineOnly(document, entry.id);
    assert.equal(
      document
        .querySelector(`button.mappa__dot[data-dialog="${entry.id}-dialog"]`)
        .classList.contains('mappa__dot--seal'),
      shouldSeal,
      `il punto ${entry.id} non segue il suo pannello: il sigillo è del solo vino`,
    );
  }
  assert.equal(
    document
      .querySelector('button.mappa__dot[data-dialog="cantina-brunetto-dialog"]')
      .classList.contains('mappa__dot--seal'),
    false,
    'Quissi de Brunetto porta il sigillo del vino pur servendo gin e amari',
  );

  /*
   * Il disco della birra è suo, non del sigillo: il solo punto che lo porta è
   * il servizio di Palaterra, e il segno non è quello del bicchiere.
   */
  assert.deepEqual(
    [...section.querySelectorAll('button.mappa__dot--beer')].map((pin) =>
      pin.getAttribute('data-dialog').replace(/-dialog$/, ''),
    ),
    ['cantina-callaru-palaterra'],
    'il disco della birra non è il solo servizio che serve birra',
  );
  assert.equal(
    document
      .querySelector('button.mappa__dot[data-dialog="cantina-callaru-palaterra-dialog"]')
      .classList.contains('mappa__dot--seal'),
    false,
    'il servizio della birra porta anche il sigillo del vino',
  );
});

test('il piano della Mappa è un’immagine dichiarata, caricata con calma e descritta senza cifra', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const board = section.querySelector('figure.mappa__board');
  assert.ok(board, 'manca il riquadro del disegno');
  const drawing = board.querySelector('.mappa__drawing');
  assert.ok(drawing, 'manca il riquadro posizionato del piano');
  const image = drawing.querySelector('img');
  assert.ok(image, 'manca l’immagine del piano');
  assert.equal(
    image.getAttribute('src'),
    'assets/img/mappa-del-borgo.svg',
    'l’immagine non punta al piano spedito',
  );
  assert.equal(image.getAttribute('width'), '546', 'manca la larghezza intrinseca del piano');
  assert.equal(image.getAttribute('height'), '792', 'manca l’altezza intrinseca del piano');
  assert.equal(image.getAttribute('loading'), 'lazy', 'il piano non carica con calma');
  assert.equal(image.getAttribute('decoding'), 'async', 'il piano non decodifica in modo asincrono');

  const alt = normalize(image.getAttribute('alt') ?? '');
  assert.equal(alt, MAPPA_ALT, 'l’alt del piano non è la frase confermata');
  assert.doesNotMatch(alt, /\d/, 'l’alt del piano porta un numero');
  assert.match(alt, /e i due bagni in bronzo/, 'l’alt non nomina i due bagni');
  assert.doesNotMatch(alt, /Piazza Umberto I/i, 'l’alt nomina la piazza');
  assert.match(alt, /\bpiazza\b/i, 'l’alt non descrive la piazza');
  assert.doesNotMatch(
    alt,
    /indicativ|segnapost/i,
    'l’alt si scusa ancora per le posizioni',
  );

  assert.equal(
    section.querySelectorAll('figure.mappa__board > svg, .mappa__drawing > svg').length,
    0,
    'il vecchio disegno schematico è ancora nella Mappa',
  );
});

test('la Mappa non si scusa più per le posizioni: la cautela è uscita dal corpo e dal foglio', () => {
  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  assert.doesNotMatch(
    html,
    /Posizione indicativa/i,
    'la pagina porta ancora «Posizione indicativa»',
  );
  assert.doesNotMatch(
    html,
    /mappa__dialog-note/,
    'la pagina porta ancora l’elemento della cautela',
  );
  const css = servedStylesheet();
  assert.doesNotMatch(
    css,
    /Posizione indicativa/i,
    'il foglio porta ancora la cautela',
  );
  assert.doesNotMatch(
    css,
    /\.mappa__dialog-note\s*\{/,
    'il foglio conserva la regola che vestiva la cautela',
  );
});

/*
 * La resa del pollice, coi numeri veri. A 320 px di viewport il capitolo ha
 * 20 px di margine per lato e il piano è largo 280 px; a 350, 640 e 728 px il
 * disegno cresce. I bersagli sarebbero cerchi da 44 px, ma qui due cerchi pieni
 * da 44 px non possono essere disgiunti: Casianu ed Enzo partono a 7,32 px di
 * centro e il tetto di 18 px per anello ne guadagna al massimo 36, cioè 43,32
 * px, sotto i 44. Il tetto è rispettato — nessun anello si sposta oltre 18 px —
 * e il criterio del pollice è raggiunto con l'area distinta degli anelli. Il
 * piazzale della chiesa cade nel punto più fitto della passeggiata, fra gli
 * anelli della piazza e la catena del sud: il suo anello lascia 28,73 px dal
 * centro più vicino, l'ammazzatora. I segni non si toccano: i sigilli da 22 px
 * e gli anelli da 13 px lasciano almeno 15,73 px bordo a bordo, l'ammazzatora
 * e il piazzale, cioè quanto lasciavano prima dei sigilli. Il sigillo di
 * Casianu, più largo dell'anello che era, si scosta di 12/−13 px — il passo
 * più grande fra i sigilli — per non coprire il Bagno della chiesa senza
 * schiacciare l'anello di Enzo: il suo bersaglio resta a 33,74 px dal più
 * vicino. Nessun scontro nuovo e il divario cresce a ogni larghezza.
 */
test('a 320 px i bersagli sono separati il più possibile e i divari crescono col disegno', () => {
  const document = loadSite();
  const layer = document.querySelector('.mappa__zoom');
  const dots = [...layer.querySelectorAll('button.mappa__dot')];
  assert.equal(dots.length, MAPPA_ENTRIES.length, 'la Mappa non ha un punto per voce');

  /*
   * (a) Il tetto è 18 px per anello singolo, e nessuno lo supera. La Cantina
   * divisa è l'eccezione dichiarata: i suoi due punti partono dallo stesso
   * punto vero e devono restare abbastanza distanti che ciascun bersaglio da
   * 44 px non copra il centro dell'altro.
   */
  const displacement = Math.max(
    ...MAPPA_ENTRIES.filter(({ split }) => !split).map(({ nudge }) =>
      Math.hypot(nudge.dx, nudge.dy),
    ),
  );
  assert.ok(
    displacement <= 18,
    `un anello si scosta di ${displacement.toFixed(2)} px: oltre il tetto di 18`,
  );
  const [capocce, palaterra] = [
    MAPPA_ENTRIES.find(({ id }) => id === 'cantina-callaru-capocce'),
    MAPPA_ENTRIES.find(({ id }) => id === 'cantina-callaru-palaterra'),
  ];
  assert.deepEqual(
    { x: capocce.x, y: capocce.y },
    { x: palaterra.x, y: palaterra.y },
    'i due servizi della Cantina divisa non partono dallo stesso punto vero',
  );
  const pairSeparation = Math.hypot(
    capocce.nudge.dx - palaterra.nudge.dx,
    capocce.nudge.dy - palaterra.nudge.dy,
  );
  assert.ok(
    pairSeparation > 22,
    `i bersagli dei due servizi distano ${pairSeparation.toFixed(2)} px: uno copre il centro dell'altro`,
  );

  const centres = MAPPA_ENTRIES.map(({ x, y, nudge }) => ({
    x: Number.parseFloat(x) / 100,
    y: Number.parseFloat(y) / 100,
    dx: nudge.dx,
    dy: nudge.dy,
  }));
  const pairOf = (a, b) => [MAPPA_ENTRIES[a].id, MAPPA_ENTRIES[b].id].sort().join('/');
  const crowded = new Set(
    [
      ['cantina-casianu', 'cantina-enzo'],
      ['cantina-enzo', 'cantina-gabriele'],
      ['cantina-santuccella', 'cantina-macellaru'],
      ['cantina-macellaru', 'cantina-brunetto'],
      ['cantina-brunetto', 'cantina-ammazzatora'],
      ['cantina-ammazzatora', 'cantina-santu'],
      ['piazzale-della-chiesa', 'cantina-casianu'],
      ['piazzale-della-chiesa', 'cantina-ammazzatora'],
      // I due servizi della Cantina divisa condividono il punto vero e restano
      // sotto i 44 px fra loro: è la coppia dichiarata, non uno scontro.
      ['cantina-callaru-capocce', 'cantina-callaru-palaterra'],
      // Il disco della birra si scosta verso sud-est, restando vicino
      // all'ammazzatora senza toccarne il segno.
      ['cantina-ammazzatora', 'cantina-callaru-palaterra'],
    ].map(([a, b]) => [a, b].sort().join('/')),
  );

  const widths = [280, 350, 640, 728];
  const distance = (a, b, width) => {
    const height = (width * 396) / 273;
    const A = centres[a];
    const B = centres[b];
    return Math.hypot(
      (B.x - A.x) * width + (B.dx - A.dx),
      (B.y - A.y) * height + (B.dy - A.dy),
    );
  };

  const collidingAtNarrowest = [];
  let narrowest = Infinity;
  let narrowestEdge = Infinity;
  for (let a = 0; a < centres.length; a += 1) {
    for (let b = a + 1; b < centres.length; b += 1) {
      const name = pairOf(a, b);
      const gap = distance(a, b, widths[0]);
      if (gap < narrowest) narrowest = gap;
      const edge =
        gap -
        markRadius(document, MAPPA_ENTRIES[a]) -
        markRadius(document, MAPPA_ENTRIES[b]);
      if (edge < narrowestEdge) narrowestEdge = edge;
      if (gap < 44) collidingAtNarrowest.push(name);
      // Nessuno scontro nuovo: chi stava fuori dai 44 px ci resta fuori.
      if (!crowded.has(name)) {
        assert.ok(
          gap >= 44,
          `${name} cade sotto i 44 px senza essere una coppia stretta`,
        );
      }
      // Il divario non torna mai indietro quando il disegno si allarga.
      const gaps = widths.map((width) => distance(a, b, width));
      for (let index = 1; index < gaps.length; index += 1) {
        assert.ok(
          gaps[index] >= gaps[index - 1] - 1e-9,
          `${name} si riavvicina a ${widths[index]} px invece di allargarsi`,
        );
      }
    }
  }

  // (b) A 280 px il divario minimo fra due centri, misurato, è 28,73 px.
  assert.ok(
    Math.abs(narrowest - 28.73) < 0.01,
    `il divario minimo fra due centri a 280 px è ${narrowest.toFixed(2)} px, non 28,73`,
  );

  /*
   * (c) I segni non si toccano, sigilli compresi: fra i bordi del disco da
   * 22 px e dell'anello da 13 px restano almeno 15,73 px, l'ammazzatora e il
   * piazzale, cioè quanto restava prima dei sigilli.
   */
  assert.ok(
    Math.abs(narrowestEdge - 15.73) < 0.01,
    `il divario minimo fra i bordi dei segni a 280 px è ${narrowestEdge.toFixed(2)} px, non 15,73`,
  );
  assert.ok(
    narrowestEdge >= 13,
    `i segni si avvicinano a ${narrowestEdge.toFixed(2)} px bordo a bordo: meno di 13`,
  );

  assert.deepEqual(
    [...collidingAtNarrowest].sort(),
    [...crowded].sort(),
    'le coppie strette non sono più quelle del piano, o ne è comparsa una nuova',
  );

  /*
   * Il sigillo di Casianu è più largo, e il suo scostamento non deve
   * schiacciare la piazza: il suo bersaglio resta almeno a 33,74 px da quello
   * più vicino, Enzo. I 44 px pieni sono impossibili qui; la misura tiene il
   * sigillo al suo posto senza avvicinare i due comandi fino a sovrapporsi.
   */
  const casianu = MAPPA_ENTRIES.findIndex(
    ({ id }) => id === 'cantina-casianu',
  );
  const casianuNearest = Math.min(
    ...centres.map((_, index) =>
      index === casianu ? Infinity : distance(casianu, index, widths[0]),
    ),
  );
  assert.ok(
    Math.abs(casianuNearest - 33.74) < 0.01,
    `il sigillo di Casianu lascia ${casianuNearest.toFixed(2)} px dal bersaglio più vicino a 280 px, non 33,74`,
  );

  /*
   * La targa del Bagno alla chiesa sta sul punto vero, scostata di +17/−17 px
   * perché il punto cade dentro l'etichetta `la chiesa`, e un filo di bronzo
   * la riunisce al punto, come il filo delle voci scostate. A 280 px il
   * cerchio da 22 px lascia 3,33 px di riquadro dal segno più vicino, il
   * sigillo di Casianu: il sigillo si è scostato anche per questo, e il
   * divario cresce col disegno.
   */
  const churchSign = MAPPA_BAGNI.find(
    ({ sign }) => sign.dx !== 0 || sign.dy !== 0,
  );
  assert.ok(churchSign, 'manca la targa del Bagno scostata dalla chiesa');

  const signBox = (width) => {
    const height = (width * 396) / 273;
    const x =
      (Number.parseFloat(churchSign.x) / 100) * width + churchSign.sign.dx;
    const y =
      (Number.parseFloat(churchSign.y) / 100) * height + churchSign.sign.dy;
    return { x0: x - 11, x1: x + 11, y0: y - 11, y1: y + 11 };
  };
  const ringBox = (entry, width) => {
    const height = (width * 396) / 273;
    const x = (Number.parseFloat(entry.x) / 100) * width + entry.nudge.dx;
    const y = (Number.parseFloat(entry.y) / 100) * height + entry.nudge.dy;
    const r = markRadius(document, entry);
    return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
  };
  const boxGap = (a, b) =>
    Math.hypot(
      Math.max(a.x0 - b.x1, b.x0 - a.x1, 0),
      Math.max(a.y0 - b.y1, b.y0 - a.y1, 0),
    );
  const ringClearance = (width) =>
    Math.min(
      ...MAPPA_ENTRIES.map((entry) => boxGap(signBox(width), ringBox(entry, width))),
    );

  // Il divario misurato a 280 px è 3,33 px.
  assert.ok(
    Math.abs(ringClearance(280) - 3.33) < 0.01,
    `la targa del Bagno lascia ${ringClearance(280).toFixed(2)} px dal segno più vicino a 280 px, non 3,33`,
  );

  // Il divario non torna mai indietro quando il disegno si allarga.
  const clearances = widths.map((width) => ringClearance(width));
  for (let index = 1; index < clearances.length; index += 1) {
    assert.ok(
      clearances[index] > clearances[index - 1],
      `la targa del Bagno si riavvicina agli anelli a ${widths[index]} px invece di allontanarsi`,
    );
  }
});

test('le etichette della Mappa sono testo HTML: la piazza una volta, la via dritta, il comune fra i luoghi', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const drawing = section.querySelector('.mappa__drawing');
  assert.ok(drawing, 'manca il riquadro posizionato del piano');

  const labels = [...drawing.querySelectorAll('.mappa__label')];
  assert.deepEqual(
    labels.map((label) => normalize(label.textContent)),
    ['Piazza Umberto I', 'la chiesa', 'Corso Trieste', 'il comune', 'Cassa', 'Cassa'],
    'le etichette visibili non sono quelle dei luoghi e delle due Casse',
  );
  assert.ok(
    labels.every((label) => label.querySelector('svg, img, text') === null),
    'un’etichetta è disegnata invece di essere testo HTML',
  );
  assert.equal(
    (normalize(section.textContent).match(/Piazza Umberto I/g) ?? []).length,
    1,
    'la piazza non compare una sola volta nel corpo visibile',
  );

  // La via porta il registro di strada e resta dritta, come la piazza e la
  // chiesa: nessuna etichetta si ruota sul piano.
  const streets = labels.filter((label) =>
    label.classList.contains('mappa__label--street'),
  );
  assert.deepEqual(
    streets.map((label) => normalize(label.textContent)),
    ['Corso Trieste'],
    'la via non porta il registro di strada',
  );
  // Il comune è un'etichetta dei luoghi come la chiesa, e una sola volta: porta
  // il registro semplice, non quello della piazza né quello della via.
  const comuni = labels.filter((label) => normalize(label.textContent) === 'il comune');
  assert.equal(comuni.length, 1, 'il comune non è etichettato una sola volta');
  assert.ok(
    !comuni[0].classList.contains('mappa__label--place') &&
      !comuni[0].classList.contains('mappa__label--street'),
    'l’etichetta del comune porta il registro della piazza o della via',
  );

  const north = drawing.querySelector('.mappa__north');
  assert.ok(north, 'manca il segno del nord');
  assert.equal(
    north.getAttribute('aria-hidden'),
    'true',
    'il nord non è nascosto a chi non lo vede',
  );
  assert.equal(normalize(north.textContent), 'N', 'il segno del nord non è una N');

  assert.equal(
    section.querySelectorAll('figcaption').length,
    0,
    'la Mappa ha una didascalia visibile',
  );
  assert.equal(
    section.querySelectorAll('.mappa__scale, .mappa__grid, .mappa__frame').length,
    0,
    'la Mappa porta una scala, una griglia o una cornice',
  );
  const outsideDialogs = [...section.querySelectorAll('p')].filter(
    (node) => !node.closest('.mappa__dialog'),
  );
  assert.equal(
    outsideDialogs.length,
    0,
    'la Mappa porta un testo visibile fuori dal piano e dai dialoghi',
  );
});

test('i due Bagni sono targhe di bronzo che si nominano: span senza comandi, pictogrammi decorativi alle posizioni del piano', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const layer = section.querySelector('.mappa__zoom');
  assert.ok(layer, 'manca il layer che scala il piano');

  const bagni = [...layer.querySelectorAll('span.mappa__bagno')];
  assert.deepEqual(
    bagni.map((bagno) => accessibleName(document, bagno)),
    MAPPA_BAGNI.map(({ label }) => label),
    'i due Bagni non sono nominati `Bagno` e `Bagno accessibile`',
  );

  bagni.forEach((bagno, index) => {
    const { x, y, sign } = MAPPA_BAGNI[index];
    const style = bagno.getAttribute('style') ?? '';
    assert.equal(
      style.match(/--x:\s*([\d.]+%)/)?.[1],
      x,
      `il Bagno ${index + 1} non è alla x del piano`,
    );
    assert.equal(
      style.match(/--y:\s*([\d.]+%)/)?.[1],
      y,
      `il Bagno ${index + 1} non è alla y del piano`,
    );
    assert.equal(
      style.match(/--sign-x:\s*(-?[\d.]+)/)?.[1] ?? '0',
      String(sign.dx),
      `il Bagno ${index + 1} non porta lo scostamento del segno in orizzontale`,
    );
    assert.equal(
      style.match(/--sign-y:\s*(-?[\d.]+)/)?.[1] ?? '0',
      String(sign.dy),
      `il Bagno ${index + 1} non porta lo scostamento del segno in verticale`,
    );

    // Un segno, non una voce né un comando: nessun dialogo, nessun focus.
    assert.equal(bagno.tagName, 'SPAN', 'un Bagno è un controllo invece di una targa');
    assert.equal(bagno.getAttribute('role'), 'img', 'un Bagno non si annuncia come immagine');
    assert.equal(bagno.hasAttribute('tabindex'), false, 'un Bagno si raggiunge con Tab');
    assert.equal(bagno.hasAttribute('data-dialog'), false, 'un Bagno apre un dialogo');
    assert.equal(bagno.hasAttribute('aria-controls'), false, 'un Bagno dichiara un dialogo');
    assert.equal(
      bagno.querySelector('button, a, [tabindex]'),
      null,
      'un Bagno porta un controllo o un elemento focalizzabile',
    );

    // Il pictogramma è decorativo: il nome sta sulla targa, non nel disegno.
    const icons = bagno.querySelectorAll('svg');
    assert.equal(icons.length, 1, 'un Bagno non ha un solo pictogramma');
    const [icon] = icons;
    // Il disegno è l'icona scaricata, riempita col colore della targa: nessuna
    // forma ridisegnata e nessun colore proprio.
    assertMaterialGlyph(icon, 'il pictogramma del Bagno');
    assert.equal(
      normalize(bagno.textContent),
      '',
      'un Bagno porta una parola visibile: è solo un segno',
    );
  });

  // Solo la targa scostata porta il filo: unisce il punto vero sul piano alla
  // targa, come il filo d'oro delle voci. È un segno decorativo, non un comando.
  const leaders = [
    ...layer.querySelectorAll('.mappa__bagno .mappa__leader'),
  ];
  assert.equal(
    leaders.length,
    1,
    'i Bagni non portano un solo filo, quello della targa scostata',
  );
  const offsetSign = bagni.find((bagno) =>
    /--sign-[xy]:\s*(?!0\b)-?\d+/.test(bagno.getAttribute('style') ?? ''),
  );
  assert.ok(offsetSign, 'nessuna targa porta lo scostamento del segno');
  assert.ok(
    offsetSign.contains(leaders[0]),
    'il filo non appartiene alla targa scostata',
  );
  assert.equal(
    leaders[0].getAttribute('aria-hidden'),
    'true',
    'il filo della targa non è nascosto a chi non vede',
  );
  assert.equal(
    leaders[0].tagName,
    'SPAN',
    'il filo della targa è un controllo invece di un segno',
  );

  // Nessun Bagno è una voce della Mappa o una Cassa: non apre pannelli e non
  // entra nell'ordine della fioritura.
  assert.equal(
    layer.querySelectorAll('.mappa__dot .mappa__bagno, .mappa__cassa .mappa__bagno').length,
    0,
    'un Bagno vive dentro un punto o una Cassa',
  );
  assert.equal(
    document.querySelectorAll('.mappa__bagno[data-dialog], .mappa__bagno[style*="--bloom"]').length,
    0,
    'un Bagno è legato a un dialogo o alla fioritura',
  );

  // I segni stanno nel layer dopo le etichette e prima delle voci, così le
  // voci si dipingono sopra e i Bagni crescono con il piano.
  const children = [...layer.children];
  const firstDot = layer.querySelector('button.mappa__dot');
  const lastLabel = [...layer.querySelectorAll('.mappa__label, .mappa__north')].at(-1);
  for (const bagno of bagni) {
    assert.ok(
      children.indexOf(bagno) > children.indexOf(lastLabel),
      'un Bagno precede le etichette dei luoghi',
    );
    assert.ok(
      children.indexOf(bagno) < children.indexOf(firstDot),
      'un Bagno segue le voci della Mappa',
    );
  }
});

test('le targhe dei Bagni sono cerchi di bronzo intorno al pictogramma, con alone di crema e senza movimento', () => {
  const css = stripCssComments(servedStylesheet());

  const mark = ruleBodyFor(css, '.mappa__bagno');
  assert.match(mark, /position:\s*absolute/, 'una targa non è posata sul piano');
  assert.match(mark, /inset-block-start:\s*var\(--y\)/, 'una targa non sta alla y del piano');
  assert.match(
    mark,
    /inset-inline-start:\s*var\(--x\)/,
    'una targa non sta alla x del piano',
  );
  // La targa è un cerchio di bronzo: il diametro è una variabile, perché il
  // filo ne sottrae il raggio per fermarsi sul bordo.
  assert.match(mark, /--bagno-size:\s*22px/, 'il cerchio della targa non misura ventidue pixel');
  assert.match(
    mark,
    /inline-size:\s*var\(--bagno-size\)/,
    'la targa non è larga quanto il suo cerchio',
  );
  assert.match(
    mark,
    /block-size:\s*var\(--bagno-size\)/,
    'la targa non è alta quanto il suo cerchio',
  );
  assert.match(mark, /border:\s*1px solid currentColor/, 'la targa non ha il cerchio nel suo inchiostro');
  assert.match(mark, /border-radius:\s*50%/, 'la targa non è un cerchio');
  assert.match(mark, /padding:\s*2px/, 'il pictogramma riempie il cerchio invece di starci dentro');
  assert.match(mark, /color:\s*var\(--ink-muted\)/, 'la targa non è bronzo');
  assert.match(mark, /pointer-events:\s*none/, 'la targa prende il tocco');
  assert.match(mark, /transform:\s*translate\(/, 'la targa non è centrata sul suo segno');
  assert.match(mark, /var\(--sign-x/, 'la targa non porta lo scostamento orizzontale');
  assert.match(mark, /var\(--sign-y/, 'la targa non porta lo scostamento verticale');
  assert.match(
    mark,
    /filter:[^;]*var\(--surface\)/s,
    'la targa non porta l’alone di crema',
  );
  assert.doesNotMatch(mark, /animation|transition/, 'la targa si muove');

  // Il pictogramma è disegnato col colore della targa, non con un colore suo.
  assert.match(
    ruleBodyFor(css, '.mappa__bagno svg'),
    /display:\s*block/,
    'il pictogramma della targa non riempie il suo riquadro',
  );

  // Il filo parte dal punto vero (il centro della targa meno lo scostamento),
  // ne prende la direzione, è di bronzo e si ferma sul bordo del cerchio:
  // alla lunghezza dello scostamento toglie il raggio della targa.
  const leader = ruleBodyFor(css, '.mappa__bagno .mappa__leader');
  assert.match(
    leader,
    /inset-block-start:\s*calc\(50% - var\(--sign-y\)/,
    'il filo della targa non parte dal punto vero in verticale',
  );
  assert.match(
    leader,
    /inset-inline-start:\s*calc\(50% - var\(--sign-x\)/,
    'il filo della targa non parte dal punto vero in orizzontale',
  );
  assert.match(
    leader,
    /inline-size:\s*calc\(\s*hypot\(var\(--sign-x\), var\(--sign-y\)\)\s*\*\s*1px\s*-\s*var\(--bagno-size\)\s*\/\s*2\s*\)/,
    'il filo della targa non si ferma sul bordo del cerchio',
  );
  assert.match(
    leader,
    /rotate\(atan2\(var\(--sign-y\), var\(--sign-x\)\)\)/,
    'il filo della targa non prende la direzione dello scostamento',
  );
  assert.match(
    leader,
    /background:\s*currentColor/,
    'il filo della targa non è del colore della targa',
  );

  // Nessun movimento, nessuna fioritura, nessun anello: la targa non è una voce.
  assert.doesNotMatch(
    css,
    /\.mappa__bagno[^{]*\{[^}]*(?:animation|transition)/s,
    'una targa dei Bagni porta un movimento suo',
  );
});

test('le due Casse sono segni d’oro che si nominano: span senza comandi, un anello cavo nascosto e l’etichetta «Cassa»', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const layer = section.querySelector('.mappa__zoom');
  assert.ok(layer, 'manca il layer che scala il piano');

  const casse = [...layer.querySelectorAll('span.mappa__cassa')];
  assert.equal(casse.length, 2, 'la Mappa non porta due Casse nel disegno');

  const places = [
    { x: '24.45%', y: '16.23%' },
    { x: '46.57%', y: '77.81%' },
  ];

  casse.forEach((cassa, index) => {
    const { x, y } = places[index];
    const style = cassa.getAttribute('style') ?? '';
    assert.equal(
      style.match(/--x:\s*([\d.]+%)/)?.[1],
      x,
      `la Cassa ${index + 1} non è alla x del piano`,
    );
    assert.equal(
      style.match(/--y:\s*([\d.]+%)/)?.[1],
      y,
      `la Cassa ${index + 1} non è alla y del piano`,
    );

    // Un segno, non una voce: nessun controllo, nessun dialogo, nessun focus.
    assert.equal(cassa.hasAttribute('tabindex'), false, 'una Cassa si raggiunge con Tab');
    assert.equal(cassa.hasAttribute('data-dialog'), false, 'una Cassa apre un dialogo');
    assert.equal(cassa.hasAttribute('aria-controls'), false, 'una Cassa dichiara un dialogo');
    assert.equal(
      cassa.querySelector('button, a, [tabindex]'),
      null,
      'una Cassa porta un controllo o un elemento focalizzabile',
    );

    const marks = cassa.querySelectorAll('.mappa__cassa-mark');
    assert.equal(marks.length, 1, 'una Cassa non ha un solo anello');
    assert.equal(
      marks[0].getAttribute('aria-hidden'),
      'true',
      'l’anello della Cassa non è nascosto a chi non vede',
    );

    const labels = cassa.querySelectorAll('.mappa__label--cassa');
    assert.equal(labels.length, 1, 'una Cassa non ha una sola etichetta');
    assert.equal(
      normalize(labels[0].textContent),
      'Cassa',
      'l’etichetta della Cassa non dice «Cassa»',
    );
    assert.equal(
      labels[0].getAttribute('aria-hidden'),
      null,
      'l’etichetta della Cassa è nascosta a chi legge',
    );
  });

  // Le due etichette entrano nel gruppo delle etichette; le quattro dei luoghi restano.
  const labels = [...layer.querySelectorAll('.mappa__label')];
  assert.equal(labels.length, 6, 'il layer non tiene le quattro etichette e le due Casse');
  assert.deepEqual(
    labels
      .filter((label) => !label.classList.contains('mappa__label--cassa'))
      .map((label) => normalize(label.textContent)),
    ['Piazza Umberto I', 'la chiesa', 'Corso Trieste', 'il comune'],
    'le quattro etichette dei luoghi non sono più quelle del piano',
  );

  // I segni non sono voci della Mappa: nessuna Cassa ha un pannello da aprire.
  assert.equal(
    document.querySelectorAll('.mappa__cassa[data-dialog]').length,
    0,
    'una Cassa è legata a un dialogo',
  );
});

test('il riquadro della Mappa ha il rapporto del piano, etichette con alone, punti da 44 px e sigilli da 22 px', () => {
  const css = stripCssComments(servedStylesheet());

  const drawing = ruleBodyFor(css, '.mappa__drawing');
  assert.match(drawing, /position:\s*relative/, 'il riquadro non àncora le etichette e i punti');
  assert.match(
    drawing,
    /aspect-ratio:\s*273\s*\/\s*396/,
    'il riquadro non ha il rapporto del piano (273:396)',
  );

  const plan = ruleBodyFor(css, '.mappa__plan');
  assert.match(plan, /(?:inline-size|width):\s*100%/, 'il piano non riempie il riquadro');
  assert.match(plan, /(?:block-size|height):\s*auto/, 'il piano non conserva il rapporto');
  assert.match(
    plan,
    /(?:max-inline-size|max-width):\s*100%/,
    'il piano può traboccare dal riquadro',
  );

  const label = ruleBodyFor(css, '.mappa__label');
  assert.match(label, /position:\s*absolute/, 'le etichette non sono posate sul piano');
  assert.match(
    label,
    /text-shadow:[^;]*var\(--surface\)/s,
    'le etichette non hanno l’alone di crema',
  );
  assert.match(label, /pointer-events:\s*none/, 'le etichette intercettano i punti');
  assert.doesNotMatch(label, /rotate\(/, 'le etichette sono ruotate invece di restare dritte');

  const street = ruleBodyFor(css, '.mappa__label--street');
  assert.doesNotMatch(street, /rotate\(/, 'le vie sono ruotate invece di restare dritte');

  // La piazza sta nel passo delle altre etichette: il serif la distingue, non
  // il corpo più grande.
  const place = ruleBodyFor(css, '.mappa__label--place');
  assert.match(
    place,
    /font-size:\s*var\(--step--1\)/,
    'la piazza non è ridotta al passo delle altre etichette',
  );

  const dot = ruleBodyFor(css, '.mappa__dot');
  assert.match(dot, /position:\s*absolute/, 'i punti non sono posati sul piano');
  assert.match(dot, /inline-size:\s*44px/, 'il bersaglio del punto non è largo 44 px');
  assert.match(dot, /block-size:\s*44px/, 'il bersaglio del punto non è alto 44 px');
  assert.match(dot, /border-radius:\s*50%/, 'il bersaglio del punto non è tondo');

  const mark = ruleBodyFor(css, '.mappa__dot-mark');
  assert.match(mark, /border-radius:\s*50%/, 'l’anello del punto non è tondo');
  assert.match(
    mark,
    /(?:border[^;]*var\(--ink\)|color:\s*var\(--ink\))/,
    'l’anello del punto non è in bordeaux',
  );

  const inner = css.match(/\.mappa__dot-mark::after\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(inner, /background:\s*var\(--ink\)/, 'il punto non è un riempimento bordeaux');
  assert.match(inner, /border-radius:\s*50%/, 'il punto non è tondo');

  assert.match(
    css,
    /\.mappa__dot:hover\s+\.mappa__dot-mark[^{]*\{[^}]*border-color:\s*var\(--link-hover\)/s,
    'il punto non risponde al passaggio del puntatore',
  );
  assert.match(
    css,
    /\.mappa__dot:focus-visible\s*\{[^}]*outline/s,
    'il punto non prende l’indicatore di focus della pagina',
  );

  /*
   * Il sigillo del vino: un disco bordeaux da 22 px col bicchiere di crema
   * dentro, senza anello. Il punto semplice resta com'è. Il segno si distingue
   * per riempimento e contrasto invertito, non per tinta: un Bagno è bronzo su
   * crema, un sigillo è crema su bordeaux.
   */
  const sealTokens = ruleBodyFor(css, '.mappa__dot--seal');
  assert.match(sealTokens, /--seal-size:\s*22px/, 'il disco del sigillo non è da 22 px');
  assert.match(sealTokens, /--seal-glyph:\s*16px/, 'il bicchiere del sigillo non è da 16 px');

  const seal = ruleBodyFor(css, '.mappa__dot--seal .mappa__dot-mark');
  assert.ok(seal, 'manca il disco bordeaux del sigillo');
  assert.match(seal, /inline-size:\s*var\(--seal-size\)/, 'il sigillo non è largo quanto il suo token');
  assert.match(seal, /block-size:\s*var\(--seal-size\)/, 'il sigillo non è alto quanto il suo token');
  assert.match(seal, /border-radius:\s*50%/, 'il sigillo non è tondo');
  assert.match(
    seal,
    /background:\s*var\(--ink\)/,
    'il sigillo non è riempito del bordeaux delle voci',
  );
  assert.doesNotMatch(
    seal,
    /(?:^|[;\s])color:\s*/,
    'il sigillo cambia il colore del suo anello invece di vestire solo il disco',
  );
  assert.match(seal, /\bborder:\s*0/, 'il sigillo porta un anello invece di un disco');
  assert.doesNotMatch(
    seal,
    /var\(--gold\)|var\(--link\)/,
    'il sigillo prende una tinta che non è il suo inchiostro',
  );

  // Il punto interno del segno semplice non si disegna dentro il sigillo.
  assert.match(
    css,
    /\.mappa__dot--seal\s+\.mappa__dot-mark::after\s*\{[^}]*content:\s*none/s,
    'il sigillo porta ancora il punto interno del segno semplice',
  );

  // Il bicchiere è 16 px, la misura dei pictogrammi dei Bagni; currentColor lo
  // lascia crema, sul disco bordeaux.
  const glass = ruleBodyFor(css, '.mappa__dot--seal .mappa__dot-mark svg');
  assert.ok(glass, 'il bicchiere del sigillo non ha una misura');
  assert.match(glass, /inline-size:\s*var\(--seal-glyph\)/, 'il bicchiere del sigillo non è largo quanto il suo token');
  assert.match(glass, /block-size:\s*var\(--seal-glyph\)/, 'il bicchiere del sigillo non è alto quanto il suo token');
  assert.match(
    glass,
    /color:\s*var\(--surface\)/,
    'il bicchiere del sigillo non è di crema',
  );

  // Passaggio e focus portano il riempimento al bronzo; il bicchiere resta
  // crema. L'indicatore di focus sul bersaglio da 44 px non cambia.
  assert.match(
    css,
    /\.mappa__dot--seal:hover\s+\.mappa__dot-mark[^{]*\{[^}]*background:\s*var\(--link-hover\)/s,
    'il sigillo non risponde al passaggio del puntatore',
  );
  assert.match(
    css,
    /\.mappa__dot--seal:focus-visible\s+\.mappa__dot-mark[^{]*\{[^}]*background:\s*var\(--link-hover\)/s,
    'il sigillo non risponde al focus',
  );

  for (const selector of ['.mappa', '.mappa__board', '.mappa__drawing']) {
    assert.doesNotMatch(
      ruleBodyFor(css, selector),
      /box-shadow|border-radius/,
      `la Mappa proietta un’ombra o arrotonda: ${selector} non è una scheda`,
    );
  }
});

test('l’anello della Cassa è cavo in oro e la sua etichetta sta nel registro dei valori piccoli, senza fiorire', () => {
  const css = stripCssComments(servedStylesheet());

  const cassa = ruleBodyFor(css, '.mappa__cassa');
  assert.ok(cassa, 'manca la regola della Cassa');
  assert.match(cassa, /position:\s*absolute/, 'la Cassa non è posata sul piano');
  assert.match(cassa, /pointer-events:\s*none/, 'la Cassa intercetta i punti');

  // L’anello è un filo d’oro cavo: il riempimento bordeaux resta alle cantine.
  const mark = ruleBodyFor(css, '.mappa__cassa-mark');
  assert.ok(mark, 'manca la regola dell’anello della Cassa');
  assert.match(
    mark,
    /border:[^;]*\b1px\b[^;]*var\(--gold\)/,
    'l’anello della Cassa non è un filo d’oro di un pixel',
  );
  assert.match(mark, /border-radius:\s*50%/, 'l’anello della Cassa non è tondo');
  assert.doesNotMatch(mark, /background:\s*var\(--ink\)/, 'l’anello della Cassa è riempito di bordeaux');

  // Il registro dei valori piccoli: sans, gradino più piccolo, spaziatura della pagina, inchiostro spento.
  const label = ruleBodyFor(css, '.mappa__label--cassa');
  assert.ok(label, 'manca la regola dell’etichetta della Cassa');
  assert.match(label, /color:\s*var\(--ink-muted\)/, 'l’etichetta della Cassa non usa l’inchiostro spento');
  assert.match(label, /font-family:\s*var\(--sans\)/, 'l’etichetta della Cassa non usa il sans');
  assert.match(
    label,
    /font-size:\s*var\(--step--1\)/,
    'l’etichetta della Cassa non usa il gradino più piccolo',
  );
  assert.match(
    label,
    /letter-spacing:\s*0\.16em/,
    'l’etichetta della Cassa non usa la spaziatura della pagina',
  );

  // Le Casse non fioriscono: nessun anello animato e nessun prima.
  assert.doesNotMatch(
    css,
    /\.mappa__cassa(?:-mark)?[^{]*\{[^}]*\banimation(?:-name)?\s*:/s,
    'la Cassa porta un movimento che non le appartiene',
  );
  assert.doesNotMatch(css, /\.mappa__cassa[^{]*::before/s, 'la Cassa porta un anello che fiorisce');
});

test('il dialogo della Mappa è carta di crema con filo d’oro, senza ombra né angoli tondi, e il fondale è bordeaux', () => {
  const css = stripCssComments(servedStylesheet());

  const panel = ruleBodyFor(css, '.mappa__dialog');
  assert.match(panel, /background:\s*var\(--surface\)/, 'il dialogo non è carta di crema');
  assert.match(panel, /color:\s*var\(--ink\)/, 'il dialogo non scrive in inchiostro');
  assert.match(panel, /border:[^;]*var\(--rule\)/, 'il dialogo non ha il filo d’oro');
  assert.match(panel, /border-radius:\s*0/, 'il dialogo arrotonda gli angoli');
  assert.match(panel, /box-shadow:\s*none/, 'il dialogo proietta un’ombra');
  assert.doesNotMatch(
    panel,
    /\b(?:transition|animation)\s*:/,
    'il dialogo aggiunge movimento',
  );
  // The panel must fit the viewport at 200% text zoom instead of pushing the
  // page sideways: a bounded height and its own scroll.
  assert.match(panel, /max-block-size:[^;]*vh/, 'il dialogo non è limitato all’altezza dello schermo');
  assert.match(panel, /overflow:\s*auto/, 'il dialogo non fa scorrere il testo che non ci sta');

  /*
   * A native dialog can take the focus itself when it opens, and the browser
   * then draws its own ring around the whole panel — a blue box the page never
   * asked for. Chiudi and the dots keep the page's indicator; the panel, which
   * is the page, wears none.
   */
  assert.match(
    css,
    /\.mappa__dialog:focus\s*\{[^}]*outline:\s*none/s,
    'il pannello indossa l’indicatore di focus del browser',
  );

  /*
   * A tap paints the phone's own flash over the control it lands on — on
   * Android a blue square. The page has no blue: a touch answers with the
   * control's mark and with the dialog.
   */
  assert.match(
    css,
    /(?:html|:root)\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent/s,
    'il tocco accende il lampo blu del browser',
  );

  const backdrop = ruleBodyFor(css, '.mappa__dialog::backdrop');
  assert.match(
    backdrop,
    /background:[^;]*var\(--bordeaux\)/,
    'il fondale del dialogo non è una velatura bordeaux',
  );
  assert.doesNotMatch(
    backdrop,
    /\b(?:transition|animation)\s*:/,
    'il fondale del dialogo aggiunge movimento',
  );

  /*
   * A button carries the browser's own face and border unless they are reset:
   * the dot must show only its ring and its mark.
   */
  const dot = ruleBodyFor(css, '.mappa__dot');
  assert.match(dot, /background:\s*none/, 'il pulsante del punto conserva il fondo del browser');
  assert.match(dot, /border:\s*0/, 'il pulsante del punto conserva il bordo del browser');
  assert.match(dot, /padding:\s*0/, 'il pulsante del punto conserva il cuscinetto del browser');

  const close = ruleBodyFor(css, '.mappa__dialog-close');
  assert.match(close, /cursor:\s*pointer/, 'Chiudi non si annuncia come controllo');
  assert.match(close, /min-block-size:\s*44px/, 'Chiudi non ha un bersaglio da 44 px');
  assert.match(
    css,
    /\.mappa__dialog-close:focus-visible\s*\{[^}]*outline/s,
    'Chiudi non prende l’indicatore di focus della pagina',
  );
});

/*
 * A native dialog is modal for the controls, not for the wheel: with a panel
 * open the page behind still scrolls, and the scrim carries the chapter away
 * under the panel. The lock answers to the page, as the dots' pause does: it
 * holds for any open dialog — a Cantina's panel or the expanded map — and not
 * for the no-script entries, which are closed dialogs and never carry `open`.
 * `scrollbar-gutter` keeps the bar's place while the bar goes, so nothing
 * shifts sideways as the panel opens; the dialog's own `overflow` still
 * scrolls. The print block releases the lock, because on paper the entries are
 * static and a hidden root would clip them: the page keeps its five media
 * queries and its one screen block.
 */
test('mentre un pannello o la Mappa è aperto la pagina dietro non scorre', () => {
  const css = stripCssComments(servedStylesheet());
  const base = layerBlock(css, 'base');
  const lock = ruleBodyFor(base, 'html:has(dialog[open])');
  assert.match(lock, /overflow:\s*hidden/, 'la pagina dietro un dialogo aperto continua a scorrere');
  assert.match(
    lock,
    /scrollbar-gutter:\s*stable/,
    'la pagina salta di lato quando il dialogo le toglie la barra',
  );

  // The lock is the page's, not one class's: a panel opened from a dot and
  // the map are both modal surfaces, and the guard pins the loose selector.
  assert.doesNotMatch(
    base,
    /html:has\(\s*(?:\.mappa__dialog|dialog\.mappa__(?:dialog|map))\[open\]\s*\)\s*\{/s,
    'il blocco dello scorrimento vale solo per una superficie',
  );

  // On paper the lock lets go: the print view reuses the dialogs as static
  // entries, and an unlayered print rule outranks the base layer's.
  const print = atRuleBlocks(css, '@media\\s+print')[0];
  assert.ok(print, 'manca il blocco di stampa');
  assert.match(
    ruleBodyFor(css.slice(print.start, print.end + 1), 'html:has(dialog[open])'),
    /overflow:\s*visible/,
    'in stampa la pagina resta bloccata e le voci si tagliano',
  );
});

test('il pannello della Mappa separa chi serve dalla frase, in due registri', () => {
  const css = stripCssComments(servedStylesheet());

  /*
   * The provider line wears the page's printed-label vocabulary — the same
   * sans, small step, weight and tracking as `Cassa` and the chapter labels —
   * and the muted ink, so it reads as a caption and not as part of the food
   * list. It is uppercased in CSS, so the markup keeps the confirmed names'
   * own spelling.
   */
  const provider = ruleBodyFor(css, '.mappa__dialog-provider');
  assert.ok(provider, 'manca la regola della riga del provider');
  assert.match(provider, /font-family:\s*var\(--sans\)/, 'la riga del provider non usa il sans');
  assert.match(provider, /text-transform:\s*uppercase/, 'la riga del provider non è maiuscola');
  assert.match(
    provider,
    /font-size:\s*var\(--step--1\)/,
    'la riga del provider non usa il gradino più piccolo',
  );
  assert.match(provider, /font-weight:\s*700/, 'la riga del provider non è in grassetto');
  assert.match(
    provider,
    /letter-spacing:\s*0\.16em/,
    'la riga del provider non usa la spaziatura delle etichette stampate',
  );
  assert.match(
    provider,
    /color:\s*var\(--ink-muted\)/,
    'la riga del provider non usa l’inchiostro spento',
  );
  assert.match(
    provider,
    /margin:\s*var\(--space-2\)\s+0\s+0/,
    'la riga del provider non si stacca dal titolo di --space-2',
  );

  /*
   * The sentence stays in the dialog's serif at the reading step, one and a
   * half lines tall, in full ink. It follows the provider, or the heading where
   * the provider is absent, at --space-3.
   */
  const sentence = ruleBodyFor(css, '.mappa__dialog-sentence');
  assert.ok(sentence, 'manca la regola della frase del pannello');
  assert.match(sentence, /font-family:\s*var\(--serif\)/, 'la frase non usa il serif del pannello');
  assert.match(sentence, /font-size:\s*var\(--step-0\)/, 'la frase non usa il gradino di lettura');
  assert.match(sentence, /line-height:\s*1\.5/, 'la frase non ha l’interlinea approvata');
  assert.match(sentence, /color:\s*var\(--ink\)/, 'la frase non scrive in inchiostro');
  assert.match(
    sentence,
    /margin:\s*var\(--space-3\)\s+0\s+0/,
    'la frase non si stacca di --space-3 dal provider o dal titolo',
  );

  /*
   * The wine list takes the sentence's place on the four wine panels: a
   * description list without a visible title, set --space-3 below the heading,
   * one pair --space-2 from the next. The wine keeps the sentence's serif
   * register at the reading step; the type, beside it, and the producer, below
   * it, reuse the provider line's printed-label register, so the panel's two
   * registers stay two.
   */
  const wines = ruleBodyFor(css, '.mappa__dialog-wines');
  assert.ok(wines, 'manca la regola della lista dei vini');
  assert.match(
    wines,
    /margin:\s*var\(--space-3\)\s+0\s+0/,
    'la lista dei vini non si stacca di --space-3 dal titolo',
  );

  const winePair = ruleBodyFor(css, '.mappa__dialog-wine + .mappa__dialog-wine');
  assert.ok(winePair, 'manca la regola che separa le coppie della lista dei vini');
  assert.match(
    winePair,
    /margin-block-start:\s*var\(--space-2\)/,
    'le coppie della lista dei vini non si staccano di --space-2',
  );

  const wineName = ruleBodyFor(css, '.mappa__dialog-wine-name');
  assert.ok(wineName, 'manca la regola del nome del vino');
  assert.match(wineName, /font-family:\s*var\(--serif\)/, 'il vino non usa il serif del pannello');
  assert.match(wineName, /font-size:\s*var\(--step-0\)/, 'il vino non usa il gradino di lettura');
  assert.match(wineName, /color:\s*var\(--ink\)/, 'il vino non scrive in inchiostro');

  const wineProducer = ruleBodyFor(css, '.mappa__dialog-wine-producer');
  assert.ok(wineProducer, 'manca la regola del produttore del vino');
  assert.match(wineProducer, /font-family:\s*var\(--sans\)/, 'il produttore non usa il sans');
  assert.match(wineProducer, /text-transform:\s*uppercase/, 'il produttore non è maiuscolo');
  assert.match(
    wineProducer,
    /font-size:\s*var\(--step--1\)/,
    'il produttore non usa il gradino più piccolo',
  );
  assert.match(wineProducer, /font-weight:\s*700/, 'il produttore non è in grassetto');
  assert.match(
    wineProducer,
    /letter-spacing:\s*0\.16em/,
    'il produttore non usa la spaziatura delle etichette stampate',
  );
  assert.match(
    wineProducer,
    /color:\s*var\(--ink-muted\)/,
    'il produttore non usa l’inchiostro spento',
  );

  const wineType = ruleBodyFor(css, '.mappa__dialog-wine-type');
  assert.ok(wineType, 'manca la regola del tipo del vino');
  assert.match(wineType, /font-family:\s*var\(--sans\)/, 'il tipo non usa il sans');
  assert.match(wineType, /text-transform:\s*uppercase/, 'il tipo non è maiuscolo');
  assert.match(
    wineType,
    /font-size:\s*var\(--step--1\)/,
    'il tipo non usa il gradino più piccolo',
  );
  assert.match(wineType, /font-weight:\s*700/, 'il tipo non è in grassetto');
  assert.match(
    wineType,
    /letter-spacing:\s*0\.16em/,
    'il tipo non usa la spaziatura delle etichette stampate',
  );
  assert.match(
    wineType,
    /color:\s*var\(--ink-muted\)/,
    'il tipo non usa l’inchiostro spento',
  );

  const wineSeparator = ruleBodyFor(css, '.mappa__dialog-wine-type::before');
  assert.ok(wineSeparator, 'manca il punto medio fra nome e tipo');
  assert.match(wineSeparator, /content:\s*"·"/, 'il tipo non è separato dal nome');
  assert.match(
    wineSeparator,
    /padding-inline-end:\s*var\(--space-1\)/,
    'il punto medio non si stacca dal tipo di --space-1',
  );

  // The frame, the close control and the panel's motion are untouched by the
  // new content: the register adds no colour, font, rule, shadow or radius.
  for (const body of [provider, sentence, wines, winePair, wineName, wineProducer, wineType, wineSeparator]) {
    assert.doesNotMatch(body, /border|box-shadow|background|border-radius/, 'la nuova riga porta una cornice o un fondo');
    assert.doesNotMatch(body, /\b(?:animation|transition)\s*:/, 'la nuova riga aggiunge movimento');
  }
});

test('la Mappa usa tutta la misura sul telefono ed è centrata e limitata a 40 rem da tablet in su', () => {
  const css = stripCssComments(servedStylesheet());
  const board = ruleBodyFor(css, '.mappa__board');
  assert.doesNotMatch(
    board,
    /max-inline-size:\s*\d/,
    'la Mappa è già limitata sul telefono',
  );
  assert.match(
    board,
    /(?:inline-size|width):\s*100%|max-inline-size:\s*none/,
    'la Mappa non usa la misura del capitolo sul telefono',
  );

  const desktop = atRuleBlocks(css, '@media\\s*\\(min-width:\\s*64rem\\)\\s*\\{');
  assert.equal(desktop.length, 1, 'manca il blocco desktop');
  const block = css.slice(desktop[0].start, desktop[0].end);
  const wide = block.match(/\.mappa__board\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(
    wide,
    /max-inline-size:\s*40rem/,
    'il disegno non è limitato a 40 rem da tablet in su',
  );
  assert.match(
    wide,
    /margin-inline:\s*auto/,
    'il disegno non è centrato da tablet in su',
  );
  const mappa = block.match(/\.mappa\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.doesNotMatch(
    mappa,
    /minmax\(0,\s*1fr\)\s+minmax/,
    'la Mappa tiene ancora la colonna dell’elenco',
  );

  const reveals = viewTimelines(css);
  assert.ok(
    reveals.includes('.chapter.mappa > .mappa__board'),
    'il riquadro del disegno non si rivela',
  );
});

/*
 * #86: the chapter gains one quiet control that opens the plan in a view of
 * its own. It is a visible-text button after the drawing, inside the figure —
 * not a digit, not a paragraph, not a list, not a disclosure. The map dialog
 * is a separate native surface with its own class, and opening it *moves* the
 * chapter's one drawing instead of copying it.
 */
test('il capitolo della Mappa ha un solo comando Ingrandisci la Mappa, dopo il disegno dentro la figura', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const figure = section.querySelector('figure.mappa__board');
  const drawing = figure.querySelector('.mappa__drawing');
  assert.ok(figure && drawing, 'manca il riquadro del disegno');

  const expands = [...section.querySelectorAll('.mappa__expand')];
  assert.equal(expands.length, 1, 'la Mappa non ha un solo comando per ingrandirla');
  const expand = expands[0];
  assert.equal(
    expand.tagName.toLowerCase(),
    'button',
    'Ingrandisci la Mappa non è un pulsante',
  );
  assert.equal(
    expand.getAttribute('type'),
    'button',
    'Ingrandisci la Mappa non è un pulsante esplicito',
  );
  assert.equal(
    normalize(expand.textContent),
    'Ingrandisci la Mappa',
    'il comando non porta il testo visibile «Ingrandisci la Mappa»',
  );
  assert.doesNotMatch(
    normalize(expand.textContent),
    /\d/,
    'il comando porta una cifra: la Mappa non conta',
  );

  // It lives after the drawing, inside the figure, and nowhere else.
  assert.equal(expand.parentElement, figure, 'il comando non sta dentro la figura');
  assert.equal(
    drawing.nextElementSibling,
    expand,
    'il comando non sta subito dopo il disegno',
  );
  assert.equal(
    figure.lastElementChild,
    expand,
    'il comando non è l’ultimo elemento della figura',
  );
  assert.equal(
    section.querySelectorAll('.mappa__expand').length,
    1,
    'il comando compare più di una volta nel capitolo',
  );

  // Not a paragraph, a list or a disclosure: the chapter keeps no such prose.
  assert.equal(expand.closest('details')?.nodeName ?? null, null, 'il comando è un disclosure');
  assert.equal(
    figure.querySelectorAll('p, ul, ol, dl, details').length,
    0,
    'il comando prende la forma di un paragrafo, di un elenco o di un disclosure',
  );

  // The script is what makes the button open the map dialog.
  const code = executableScripts(document)[0].textContent;
  assert.match(code, /\.mappa__expand\b/, 'lo script non lega Ingrandisci la Mappa');
  assert.match(code, /showModal\s*\(/, 'Ingrandisci la Mappa non apre un dialogo');
});

test('senza JavaScript e in stampa Ingrandisci la Mappa tace, mentre il capitolo resta quello di sempre', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const expand = section.querySelector('.mappa__expand');
  assert.ok(expand, 'manca il comando Ingrandisci la Mappa');

  const fallback = stripCssComments(
    section.querySelector('noscript style')?.textContent ?? '',
  );
  assert.match(
    ruleBodyFor(fallback, '.mappa__expand'),
    /display:\s*none/,
    'senza JavaScript il comando resta vivo e non apre nulla',
  );

  const css = stripCssComments(servedStylesheet());
  const print = atRuleBlocks(css, '@media\\s+print\\s*\\{');
  assert.equal(print.length, 1, 'manca la regola di stampa della Mappa');
  const block = css.slice(print[0].start, print[0].end + 1);
  assert.match(
    ruleBodyFor(block, '.mappa__expand'),
    /display:\s*none/,
    'in stampa il comando finisce sulla carta',
  );

  // The base control is shown when the script exists.
  assert.doesNotMatch(
    ruleBodyFor(css, '.mappa__expand'),
    /display:\s*none/,
    'il comando è nascosto anche con JavaScript',
  );

  // Without JavaScript the chapter is today's: plan in the figure, the entries.
  assert.equal(
    section.querySelectorAll('figure.mappa__board .mappa__plan').length,
    1,
    'il piano non resta nella figura senza JavaScript',
  );
  assert.equal(
    section.querySelectorAll('dialog.mappa__dialog').length,
    MAPPA_ENTRIES.length,
    'senza JavaScript le voci non sono più quelle del piano',
  );
});

test('la Mappa si apre in un dialogo proprio, intitolato La Mappa del Borgo e chiuso da Chiudi', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  const map = document.querySelector('dialog.mappa__map');
  assert.ok(map, 'manca il dialogo della Mappa');
  assert.equal(
    document.querySelectorAll('dialog.mappa__map').length,
    1,
    'il dialogo della Mappa compare più di una volta',
  );
  assert.equal(
    map.classList.contains('mappa__dialog'),
    false,
    'il dialogo della Mappa usa la classe dei pannelli delle voci',
  );
  assert.equal(map.closest('section.mappa'), null, 'il dialogo della Mappa sta nel capitolo');
  assert.equal(
    map.hasAttribute('open'),
    false,
    'il dialogo della Mappa si apre da solo',
  );

  // The panels keep their count, ids, order and class.
  const panels = [...section.querySelectorAll('dialog.mappa__dialog')];
  assert.equal(panels.length, MAPPA_ENTRIES.length, 'i pannelli non sono più quelli del piano');
  assert.deepEqual(
    panels.map((panel) => panel.id),
    MAPPA_ENTRIES.map((entry) => `${entry.id}-dialog`),
    'i pannelli hanno cambiato id o ordine per fare posto al dialogo della Mappa',
  );

  // It names itself with a visible heading, and is named by it.
  const heading = map.querySelector('h3');
  assert.ok(heading, 'il dialogo della Mappa non ha un titolo visibile');
  assert.equal(
    normalize(heading.textContent),
    'La Mappa del Borgo',
    'il titolo del dialogo non è «La Mappa del Borgo»',
  );
  assert.equal(
    map.getAttribute('aria-labelledby'),
    heading.id,
    'il dialogo della Mappa non è intitolato dal suo titolo',
  );
  assert.equal(
    normalize(accessibleName(document, map)),
    'La Mappa del Borgo',
    'il dialogo della Mappa non è annunciato col suo nome',
  );

  const close = map.querySelector('button[data-close]');
  assert.ok(close, 'il dialogo della Mappa non ha il controllo Chiudi');
  assert.equal(close.getAttribute('type'), 'button', 'Chiudi non è un pulsante esplicito');
  assert.equal(normalize(close.textContent), 'Chiudi', 'il controllo di chiusura non dice Chiudi');

  // Empty of the drawing in the served markup.
  assert.equal(
    map.querySelector('.mappa__drawing'),
    null,
    'il dialogo della Mappa contiene già un disegno nel markup servito',
  );
  assert.equal(
    map.querySelectorAll(
      'img, .mappa__label, .mappa__dot, .mappa__north, .mappa__leader, .mappa__cassa',
    ).length,
    0,
    'il dialogo della Mappa copia pezzi del piano nel markup servito',
  );
});

test('la Mappa servita tiene un solo disegno, e lo script lo sposta invece di copiarlo', () => {
  const document = loadSite();
  const section = document.querySelector('section.mappa');
  assert.equal(
    document.querySelectorAll('.mappa__drawing').length,
    1,
    'la pagina ha più di un disegno della Mappa',
  );
  assert.equal(
    document.querySelectorAll('img.mappa__plan').length,
    1,
    'la pagina serve più di un piano',
  );
  assert.equal(
    document.querySelectorAll('.mappa__label').length,
    6,
    'la pagina serve più delle quattro etichette dei luoghi e delle due Casse',
  );
  assert.equal(
    document.querySelectorAll('.mappa__dot').length,
    MAPPA_ENTRIES.length,
    'la pagina serve più punti delle voci del piano',
  );
  assert.equal(
    (normalize(document.body.textContent).match(/Piazza Umberto I/g) ?? []).length,
    1,
    'la piazza compare più di una volta nel markup servito',
  );
  assert.equal(
    section.querySelectorAll('.mappa__drawing').length,
    1,
    'il capitolo non tiene il suo unico disegno',
  );

  // Opening moves the drawing; closing returns it. No clone, no copy.
  const code = executableScripts(document)[0].textContent;
  assert.match(code, /\.mappa__drawing\b/, 'lo script non conosce il disegno da spostare');
  assert.match(code, /\.mappa__map\b/, 'lo script non conosce il dialogo della Mappa');
  assert.match(code, /insertBefore\s*\(/, 'lo script non sposta il disegno nel dialogo');
  assert.doesNotMatch(code, /cloneNode/, 'lo script clona il disegno invece di spostarlo');
  // The chapter loads the plan lazily; opening the view must ask for it even
  // when the reader never scrolled the chapter's plan into sight.
  assert.match(
    code,
    /\.loading\s*=\s*['"]eager['"]/,
    'lo script non chiede il piano quando la Mappa si apre: il disegno può restare vuoto',
  );
  assert.match(code, /tabIndex/, 'lo script non rende il disegno raggiungibile con la tastiera');
  assert.match(
    code,
    /removeAttribute\(\s*['"]tabindex['"]\s*\)/,
    'lo script non toglie il tabindex quando il disegno torna nella figura',
  );
  assert.match(
    code,
    /addEventListener\(\s*['"]close['"]/,
    'lo script non riporta il disegno nella figura alla chiusura',
  );
});

test('dentro il dialogo il disegno è il riquadro che scorre, con barre sottili d’inchiostro', () => {
  const css = stripCssComments(servedStylesheet());

  // The surface: paper and ink, near-full-viewport from viewport units, gold
  // hairline, no shadow, no rounding, no motion.
  const map = ruleBodyFor(css, '.mappa__map');
  assert.ok(map, 'manca la regola del dialogo della Mappa');
  assert.match(map, /inline-size:[^;]*vw/, 'il dialogo non è largo quanto lo schermo');
  assert.match(map, /block-size:[^;]*dvh/, 'il dialogo non è alto quanto lo schermo');
  assert.match(map, /max-inline-size:\s*none/, 'il dialogo conserva un limite di larghezza');
  assert.match(map, /max-block-size:\s*none/, 'il dialogo conserva un limite di altezza');
  assert.match(map, /background:\s*var\(--surface\)/, 'il dialogo non è carta di crema');
  assert.match(map, /color:\s*var\(--ink\)/, 'il dialogo non scrive in inchiostro');
  assert.match(map, /border:[^;]*var\(--rule\)/, 'il dialogo non ha il filo d’oro');
  assert.match(map, /border-radius:\s*0/, 'il dialogo arrotonda gli angoli');
  assert.match(map, /box-shadow:\s*none/, 'il dialogo proietta un’ombra');
  assert.doesNotMatch(
    map,
    /\b(?:transition|animation)\s*:/,
    'il dialogo della Mappa aggiunge movimento',
  );

  // A pinch inside the open view pans and scrolls it; it never zooms the page,
  // which would magnify the dialog's chrome along with the plan.
  assert.match(
    map,
    /touch-action:\s*pan-x\s+pan-y/,
    'il pizzico dentro il dialogo allarga la pagina invece del piano',
  );

  // The open dialog is a grid whose middle row is the scroll frame.
  const open = ruleBodyFor(css, '.mappa__map[open]');
  assert.match(open, /display:\s*grid/, 'il dialogo aperto non impagina titolo, piano e Chiudi');
  assert.match(
    open,
    /grid-template-rows:\s*auto\s+minmax\(0,\s*1fr\)\s+auto/,
    'il dialogo aperto non dà al piano la riga che resta',
  );

  // Inside, the drawing itself is the viewport the browser scrolls.
  const viewport =
    css.match(/\.mappa__map\s+\.mappa__drawing\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(viewport, 'dentro il dialogo il disegno non ha una regola propria');
  assert.match(viewport, /overflow:\s*auto/, 'dentro il dialogo il disegno non scorre');
  assert.match(
    viewport,
    /overscroll-behavior:\s*contain/,
    'il trascinamento del piano fa rimbalzare la pagina',
  );
  assert.match(viewport, /scrollbar-width:\s*thin/, 'le barre del piano non sono sottili');
  assert.match(
    viewport,
    /scrollbar-color:\s*var\(--ink-muted\)\s+transparent/,
    'le barre del piano non sono d’inchiostro',
  );
  assert.match(
    viewport,
    /min-block-size:\s*0/,
    'il disegno non può restringersi nella riga che gli resta',
  );

  // A focused scroll frame keeps the page's visible focus indicator.
  assert.match(
    css,
    /\.mappa__map\s+\.mappa__drawing:focus-visible\s*\{[^}]*outline/s,
    'il disegno che scorre non prende l’indicatore di focus della pagina',
  );
});

test('la Mappa ingrandita è una sola figura: un layer porta lo zoom e tiene piano, etichette, nord e punti', () => {
  const document = loadSite();
  const drawings = document.querySelectorAll('.mappa__drawing');
  assert.equal(drawings.length, 1, 'la pagina non ha un solo disegno della Mappa');
  const drawing = drawings[0];

  const layers = document.querySelectorAll('.mappa__zoom');
  assert.equal(layers.length, 1, 'la Mappa non ha un solo layer che scala il piano');
  const layer = layers[0];
  assert.equal(
    layer.parentElement,
    drawing,
    'il layer che scala il piano non sta dentro il disegno',
  );
  assert.equal(
    drawing.children.length,
    1,
    'il disegno contiene altro oltre al layer che scala il piano',
  );
  assert.equal(
    drawing.firstElementChild,
    layer,
    'il layer non è l’unico figlio del disegno',
  );

  // One picture: the plan, the four place labels, the two Cassa labels, the
  // north mark and the dots of the entries.
  assert.equal(
    layer.querySelectorAll('img.mappa__plan').length,
    1,
    'il layer non tiene il piano',
  );
  assert.equal(
    layer.querySelectorAll('.mappa__label').length,
    6,
    'il layer non tiene le quattro etichette e le due Casse',
  );
  assert.equal(
    layer.querySelectorAll('.mappa__north').length,
    1,
    'il layer non tiene il segno del nord',
  );
  assert.equal(
    layer.querySelectorAll('.mappa__dot').length,
    MAPPA_ENTRIES.length,
    'il layer non tiene i punti delle voci',
  );
  assert.equal(
    layer.querySelectorAll('.mappa__cassa').length,
    2,
    'il layer non tiene le due Casse',
  );
  assert.equal(
    layer.querySelectorAll('.mappa__dot .mappa__leader').length,
    displacedDots().length,
    'il layer non tiene il filo di ogni anello scostato',
  );

  // The served page still has one plan, one piazza, six labels and a dot per entry.
  assert.equal(document.querySelectorAll('img.mappa__plan').length, 1);
  assert.equal(document.querySelectorAll('.mappa__label').length, 6);
  assert.equal(
    (normalize(document.body.textContent).match(/Piazza Umberto I/g) ?? []).length,
    1,
    'la piazza compare più di una volta nel markup servito',
  );
  assert.equal(document.querySelectorAll('.mappa__dot').length, MAPPA_ENTRIES.length);
  assert.equal(document.querySelectorAll('.mappa__cassa').length, 2);
  assert.equal(
    document.querySelectorAll('.mappa__dot .mappa__leader').length,
    displacedDots().length,
    'la pagina non serve il filo di ogni anello scostato',
  );

  // The layer is what carries the CSS zoom, at the plan's ratio.
  const css = stripCssComments(servedStylesheet());
  const body = ruleBodyFor(css, '.mappa__zoom');
  assert.ok(body, 'manca la regola del layer che scala il piano');
  assert.match(body, /zoom:\s*1\b/, 'il layer non porta la proprietà zoom');
  assert.match(
    body,
    /aspect-ratio:\s*273\s*\/\s*396/,
    'il layer non ha il rapporto del piano (273:396)',
  );
});

test('a 1× il piano intero entra nel riquadro: il layer si misura sul lato corto e il disegno resta il riquadro che scorre', () => {
  const css = stripCssComments(servedStylesheet());

  // The scroll viewport is the drawing, and it is also the query container
  // whose height tells the layer how wide it may be.
  const viewport = ruleBodyFor(css, '.mappa__map .mappa__drawing');
  assert.ok(viewport, 'dentro il dialogo il disegno non ha una regola propria');
  assert.match(
    viewport,
    /container-type:\s*size/,
    'il disegno non è il contenitore che misura il piano',
  );
  assert.match(viewport, /overflow:\s*auto/, 'dentro il dialogo il disegno non scorre');
  assert.match(viewport, /block-size:\s*100%/, 'il disegno non riempie la riga che gli resta');

  // At 1× the layer is the whole plan, fitted by the shorter axis.
  const layer = ruleBodyFor(css, '.mappa__map .mappa__zoom');
  assert.ok(layer, 'dentro il dialogo il layer non ha una regola propria');
  assert.match(
    layer,
    /inline-size:\s*min\(\s*100cqw\s*,\s*calc\(\s*100cqh\s*\*\s*273\s*\/\s*396\s*\)\s*\)/,
    'a 1× il layer non si misura sulla larghezza e sull’altezza del riquadro',
  );
  assert.match(
    layer,
    /aspect-ratio:\s*273\s*\/\s*396/,
    'il layer nel dialogo non conserva il rapporto del piano',
  );

  // The frame the controls float in gives the drawing its row.
  const stage = ruleBodyFor(css, '.mappa__map-stage');
  assert.ok(stage, 'manca la cornice del piano nel dialogo');
  assert.match(stage, /position:\s*relative/, 'la cornice non àncora i comandi');
  assert.match(stage, /min-block-size:\s*0/, 'la cornice non lascia restringere il piano');
});

test('tre quadrati di carta al piede del piano: Ingrandisci, Riduci e Vista intera', () => {
  const document = loadSite();
  const map = document.querySelector('dialog.mappa__map');
  const stage = map.querySelector('.mappa__map-stage');
  assert.ok(stage, 'manca la cornice del piano nel dialogo');
  const group = stage.querySelector('.mappa__zoom-controls');
  assert.ok(group, 'mancano i tre comandi dello zoom');
  assert.equal(
    group.parentElement,
    stage,
    'i comandi non stanno nella cornice del piano',
  );

  const controls = [...group.querySelectorAll('.mappa__zoom-button')];
  assert.equal(controls.length, 3, 'i comandi dello zoom non sono tre');
  assert.deepEqual(
    controls.map((control) => control.dataset.zoom),
    ['in', 'out', 'reset'],
    'i comandi non sono, nell’ordine, Ingrandisci, Riduci e Vista intera',
  );
  assert.deepEqual(
    controls.map((control) => normalize(accessibleName(document, control))),
    ['Ingrandisci', 'Riduci', 'Vista intera'],
    'i comandi non hanno i nomi accessibili Ingrandisci, Riduci e Vista intera',
  );
  assert.deepEqual(
    controls.map((control) => normalize(control.textContent)),
    ['+', '−', '⤢'],
    'i comandi non portano i segni +, − e il segno della vista intera',
  );
  for (const control of controls) {
    assert.equal(control.tagName.toLowerCase(), 'button', 'un comando non è un pulsante');
    assert.equal(control.getAttribute('type'), 'button', 'un comando non è un pulsante esplicito');
    assert.equal(control.childElementCount, 1, 'il comando non porta il segno da solo');
    assert.equal(
      control.firstElementChild.getAttribute('class'),
      'mappa__zoom-sign',
      'il segno non è avvolto dal proprio elemento',
    );
    assert.equal(
      normalize(control.firstElementChild.textContent),
      normalize(control.textContent),
      'il comando porta altro testo oltre al segno',
    );
  }
  assert.equal(controls[0].hasAttribute('disabled'), false, 'Ingrandisci parte spento');
  assert.equal(controls[1].hasAttribute('disabled'), true, 'Riduci parte acceso a 1×');
  assert.equal(controls[2].hasAttribute('disabled'), true, 'Vista intera parte accesa a 1×');

  const css = stripCssComments(servedStylesheet());
  const groupStyle = ruleBodyFor(css, '.mappa__zoom-controls');
  assert.ok(groupStyle, 'manca la regola dei tre comandi');
  assert.match(groupStyle, /position:\s*absolute/, 'i comandi non galleggiano sul piano');
  assert.match(groupStyle, /inset-block-end:/, 'i comandi non stanno al piede del piano');
  assert.match(groupStyle, /inset-inline-end:/, 'i comandi non stanno a destra del piano');
  assert.match(groupStyle, /gap:\s*8px/, 'i tre comandi non hanno la distanza del tocco');

  const button = ruleBodyFor(css, '.mappa__zoom-button');
  assert.ok(button, 'manca la regola dei quadrati di carta');
  assert.match(button, /inline-size:\s*44px/, 'un comando non è largo 44 px');
  assert.match(button, /block-size:\s*44px/, 'un comando non è alto 44 px');
  assert.match(button, /border:[^;]*var\(--rule\)/, 'un comando non ha il filo d’oro');
  assert.match(button, /background:\s*var\(--surface\)/, 'un comando non è carta di crema');
  assert.match(button, /border-radius:\s*0/, 'un comando arrotonda gli angoli');
  assert.doesNotMatch(button, /\bbox-shadow\s*:/, 'un comando proietta un’ombra');

  // The sign is text on its baseline, so its ink falls a little under the
  // square's centre: the sign lifts by an em measure of its own.
  const sign = ruleBodyFor(css, '.mappa__zoom-sign');
  assert.ok(sign, 'manca la correzione del segno al centro del quadrato');
  assert.match(
    sign,
    /transform:\s*translateY\(\s*-[0-9.]+em\s*\)/,
    'il segno non è sollevato al centro del quadrato, in em',
  );
  assert.doesNotMatch(
    css,
    /\.mappa__zoom-button:disabled\s*\{[^}]*\b(?:animation|transition)\s*:/s,
    'lo stato spento di un comando aggiunge movimento',
  );
  assert.match(
    css,
    /\.mappa__zoom-button:focus-visible\s*\{[^}]*outline/s,
    'un comando non prende l’indicatore di focus della pagina',
  );

  // The script steps through the four stops and switches the ends off.
  const code = executableScripts(document)[0].textContent;
  assert.match(
    code,
    /\[\s*1\s*,\s*1\.5\s*,\s*2\s*,\s*3\s*\]/,
    'gli stop dello zoom non sono 1, 1.5, 2 e 3×',
  );
  assert.match(code, /\.style\.zoom\s*=/, 'lo script non posa lo zoom sul layer');
  assert.match(code, /disabled\s*=\s*i\s*===\s*3/, 'lo script non spegne Ingrandisci a 3×');
  assert.match(code, /disabled\s*=\s*i\s*===\s*0/, 'lo script non spegne Riduci e Vista intera a 1×');
  assert.match(code, /addEventListener\(\s*['"]dblclick['"]/, 'il doppio clic non muove lo zoom');
  assert.match(code, /scrollLeft\s*\+=/, 'lo zoom non corregge il luogo orizzontale');
  assert.match(code, /scrollTop\s*\+=/, 'lo zoom non corregge il luogo verticale');

  /*
   * The wheel is the browser's, at both surfaces: over the open map it
   * scrolls the drawing's viewport, which is the plan's native pan, and over
   * the chapter it scrolls the page. A wheel handler — even one guarded on
   * `m.open` — would claim the gesture for the zoom and leave a trackpad
   * reader no way to move a zoomed plan. The double-click carries the
   * pointer-anchored zoom, and only inside the open map: while the map is
   * closed the drawing is the chapter's in-flow plan, where the gesture must
   * do nothing.
   */
  assert.doesNotMatch(
    code,
    /addEventListener\(\s*['"]wheel['"]/,
    'la rotella non è più del browser: la Mappa non si sposta',
  );
  assert.doesNotMatch(code, /preventDefault\s*\(/, 'lo script ferma un gesto del browser');
  const dblclick =
    code.match(/addEventListener\(\s*['"]dblclick['"][^\n]*/)?.[0] ?? '';
  assert.ok(dblclick, 'manca il doppio clic della Mappa');
  assert.match(
    dblclick,
    /m\.open\s*&&\s*go\s*\(/,
    'il doppio clic ingrandisce il piano anche a Mappa chiusa',
  );
});

test('chiudere la Mappa getta luogo e zoom: riaprendo si riparte dalla vista intera', () => {
  const document = loadSite();
  const code = executableScripts(document)[0].textContent;
  const close = code.match(/addEventListener\(\s*['"]close['"],[\s\S]*?\n\}\);/) ?? [];
  assert.equal(close.length, 1, 'manca il ritorno del disegno alla chiusura della Mappa');
  assert.match(
    close[0],
    /go\(\s*0\s*\)/,
    'alla chiusura lo zoom non torna a 1×',
  );
  assert.match(
    close[0],
    /scrollLeft\s*=\s*\w+\.scrollTop\s*=\s*0/,
    'alla chiusura il piano resta dove era',
  );
  // The first stop is 1, and go(0) re-reads the ends: at fit Ingrandisci is on,
  // Riduci and Vista intera are off.
  assert.match(code, /\[\s*1\s*,\s*1\.5\s*,\s*2\s*,\s*3\s*\]/, 'il primo stop non è 1×');
  assert.match(code, /disabled\s*=\s*i\s*===\s*3/, 'a 1× Ingrandisci non torna acceso');
  assert.match(
    code,
    /disabled\s*=\s*i\s*===\s*0/,
    'a 1× Riduci e Vista intera non tornano spenti',
  );
});

/*
 * #88: a dot inside the expanded map opens its existing Cantina panel as a
 * second native modal. The panels are not descendants of the map dialog, so
 * the browser stacks the panel over the map; Esc, the focus trap and the
 * focus return stay the browser's. Closing the panel leaves the map's place
 * and zoom alone; only the map's own close discards the view.
 */
test('un punto dentro la Mappa apre il suo pannello come secondo modale, senza gettare la vista', () => {
  const document = loadSite();
  const map = document.querySelector('dialog.mappa__map');
  const drawing = document.querySelector('.mappa__drawing');
  assert.ok(map && drawing, 'mancano la Mappa in grande o il suo disegno');

  const dots = [...drawing.querySelectorAll('button.mappa__dot')];
  assert.equal(dots.length, MAPPA_ENTRIES.length, 'la Mappa in grande non porta i punti delle voci');
  assert.deepEqual(
    dots.map((dot) => dot.dataset.dialog),
    MAPPA_ENTRIES.map((entry) => `${entry.id}-dialog`),
    'i punti della Mappa in grande non aprono i pannelli nell’ordine',
  );

  for (const dot of dots) {
    const panel = document.getElementById(dot.dataset.dialog);
    assert.ok(panel, `manca il pannello ${dot.dataset.dialog}`);
    assert.equal(panel.tagName.toLowerCase(), 'dialog', 'il pannello non è un dialogo nativo');
    assert.ok(
      panel.classList.contains('mappa__dialog'),
      'il pannello non è uno dei pannelli delle voci',
    );
    assert.equal(
      dot.getAttribute('aria-controls'),
      panel.id,
      'il punto non dichiara il pannello che apre',
    );
    // The panel stacks as a second surface; it is not nested in the map.
    assert.equal(
      map.contains(panel),
      false,
      'il pannello sta dentro la Mappa invece di impilarsi sopra',
    );
    assert.equal(panel.contains(drawing), false, 'il pannello contiene il disegno della Mappa');
  }

  const code = executableScripts(document)[0].textContent;
  // Both surfaces are native modals: the dots and the map use showModal().
  assert.match(code, /\.mappa__dot\b/, 'lo script non cerca i punti');
  assert.match(code, /dataset\.dialog/, 'lo script non legge il pannello del punto');
  assert.match(code, /d\.showModal\s*\(\s*\)/, 'il punto non apre il pannello come modale nativo');
  assert.match(code, /m\.showModal\s*\(\s*\)/, 'la Mappa non si apre come modale nativo');
  assert.doesNotMatch(code, /Escape|keydown|keyup|keypress/, 'lo script gestisce la tastiera');
  assert.doesNotMatch(code, /\.focus\s*\(/, 'lo script sposta il focus da sé');

  // The Cantina binding touches only its own panel: no reset of the map's
  // stop or scroll, so closing a panel gives the same view back.
  const binding =
    code.match(/for \(const p of document\.querySelectorAll\('\.mappa__dot'\)\)\s*\{[\s\S]*?\n\}/)?.[0] ??
    '';
  assert.ok(binding, 'lo script non lega i punti ai loro pannelli');
  assert.match(binding, /d\.close\s*\(\s*\)/, 'Chiudi non chiude il pannello');
  assert.doesNotMatch(
    binding,
    /\bgo\s*\(|scrollLeft|scrollTop|style\.zoom|\bm\.close\b/,
    'chiudere un pannello getta la vista della Mappa o chiude la Mappa',
  );

  // The map's own close still discards the view.
  const mapClose = code.match(/m\.addEventListener\(\s*['"]close['"],[\s\S]*?\n\}\);?/)?.[0] ?? '';
  assert.ok(mapClose, 'manca la chiusura della Mappa');
  assert.match(mapClose, /go\(\s*0\s*\)/, 'chiudere la Mappa non torna a 1×');
  assert.match(
    mapClose,
    /scrollLeft\s*=\s*\w+\.scrollTop\s*=\s*0/,
    'chiudere la Mappa non getta il luogo',
  );

  // A keyboard activation's click reports detail 0 and 0,0: the click-outside
  // guard must not mistake it for a click on the backdrop, or Enter on a dot
  // would open the panel and close the map in the same click, and focus could
  // not return to the dot inside the map.
  const outside = code.match(/const out = [\s\S]*?\n\}\);/)?.[0] ?? '';
  assert.ok(outside, 'manca la chiusura al clic fuori dal pannello');
  assert.match(
    outside,
    /e\.detail/,
    'il clic fuori dal pannello scambia un clic di tastiera per un clic sul fondo',
  );
});

test('la Mappa in grande non aggiunge movimento, ombre, angoli o soglie alla pagina', () => {
  const css = stripCssComments(servedStylesheet());
  assert.equal(
    (css.match(/@media\b/g) ?? []).length,
    5,
    'la Mappa in grande aggiunge una soglia di viewport',
  );
  for (const selector of [
    '.mappa__zoom',
    '.mappa__map-stage',
    '.mappa__zoom-controls',
    '.mappa__zoom-button',
  ]) {
    const body = ruleBodyFor(css, selector);
    assert.ok(body, `manca la regola di ${selector}`);
    assert.doesNotMatch(
      body,
      /\b(?:animation|transition)\s*:/,
      `la Mappa in grande aggiunge movimento a ${selector}`,
    );
    assert.doesNotMatch(
      body,
      /\bbox-shadow\s*:/,
      `la Mappa in grande aggiunge un’ombra a ${selector}`,
    );
  }
});

test('lo script della Mappa resta uno, corto e senza gestori di tasti o focus', () => {
  const document = loadSite();
  const scripts = executableScripts(document);
  assert.equal(scripts.length, 2, 'la pagina non ha esattamente i due script previsti');
  const code = scripts[0].textContent;
  assert.ok(
    code.length <= 2000,
    `lo script della mappa è cresciuto oltre il contratto: ${code.length} caratteri`,
  );
  assert.doesNotMatch(
    code,
    /Escape|keydown|keyup|keypress/,
    'lo script gestisce la tastiera: lo scorrimento è del browser',
  );
  assert.doesNotMatch(
    code,
    /\.focus\s*\(/,
    'lo script sposta il focus da sé: il ritorno è del browser',
  );

  // The Cantina binding survives the new map surface.
  assert.match(code, /\.mappa__dot\b/, 'lo script non cerca più i punti della mappa');
  assert.match(code, /dataset\.dialog/, 'lo script non legge il collegamento al dialogo');
  assert.match(code, /data-close/, 'lo script non lega il controllo Chiudi');
  assert.match(code, /clientX[\s\S]*clientY/, 'lo script non chiude al clic fuori dal pannello');
});

/*
 * La Mappa del Borgo, l'asset. Il piano e' un SVG separato, generato dalla
 * base catastale e cotto nella palette della pagina: e' un'immagine, non
 * codice. Il test lo legge come immagine e non come pagina, cosi' il disegno
 * resta un file che il browser non esegue. ADR-0022.
 */
test('il piano della Mappa è un’immagine sicura, cotta nella palette e senza testo', () => {
  const path = join(SITE, 'assets/img/mappa-del-borgo.svg');
  assert.ok(existsSync(path), 'manca l’asset del piano');
  const source = readFileSync(path, 'utf8');
  const document = new DOMParser().parseFromString(source, 'image/svg+xml');
  const root = document.documentElement;

  assert.equal(root.nodeName.toLowerCase(), 'svg', 'l’asset non è un SVG');
  assert.equal(
    root.getAttribute('viewBox'),
    '0 0 273 396',
    'il viewBox non è il riquadro OSP in metri (273 × 396)',
  );
  const width = Number(root.getAttribute('width'));
  const height = Number(root.getAttribute('height'));
  assert.ok(
    Math.abs(width / height - 273 / 396) < 0.001,
    `la dimensione intrinseca non ha il rapporto 273:396: ${width}×${height}`,
  );

  // Un'immagine che il browser non esegue e che non chiama nulla.
  for (const banned of ['text', 'script', 'image', 'foreignObject', 'use']) {
    assert.equal(
      root.querySelectorAll(banned).length,
      0,
      `l’asset contiene <${banned}>: un’immagine non porta codice né testo`,
    );
  }
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const attribute of element.getAttributeNames()) {
      assert.doesNotMatch(
        attribute,
        /^(?:href|xlink:href)$/i,
        `l’asset ha un riferimento: ${attribute}`,
      );
    }
  }
  // The SVG namespace is a declaration, not a request: strip it before
  // looking for a URL the asset would fetch.
  const withoutNamespaces = source.replace(/\sxmlns(?::[\w-]+)?="[^"]*"/g, '');
  assert.doesNotMatch(
    withoutNamespaces,
    /\bhttps?:\/\//i,
    'l’asset chiama una risorsa esterna',
  );
  assert.doesNotMatch(source, /url\((?!#)/i, 'l’asset richiede una risorsa fuori da sé');

  // Titolo e descrizione, perché l’asset si regga da solo se aperto.
  assert.ok(root.querySelector('title'), 'manca il titolo dell’asset');
  assert.ok(root.querySelector('desc'), 'manca la descrizione dell’asset');

  // I tre livelli del piano, e solo quelli.
  for (const id of ['strade', 'piazza', 'fabbricati']) {
    assert.ok(root.querySelector(`#${id}`), `manca il livello ${id}`);
  }
  for (const id of ['particelle', 'griglia', 'cornice', 'curve', 'acqua', 'simboli', 'confini']) {
    assert.equal(
      root.querySelector(`#${id}`),
      null,
      `l’asset porta un livello fuori dal piano: ${id}`,
    );
  }

  // Il fondo è trasparente: nessun rettangolo che riempia il riquadro, e
  // nessun colore bordeaux, che resta ai punti HTML.
  assert.equal(
    root.querySelectorAll('rect').length,
    0,
    'l’asset posa un fondo o una cornice: il piano sta sulla carta della pagina',
  );
  const fills = [...root.querySelectorAll('[fill]')].map((node) =>
    node.getAttribute('fill').toLowerCase(),
  );
  assert.ok(
    fills.every((fill) => ['#f2e8d5', '#c0a579', '#e5d6b8', '#a9854f'].includes(fill)),
    `l’asset usa colori fuori dalla palette cotta: ${[...new Set(fills)].join(', ')}`,
  );
  assert.ok(
    !fills.includes('#5c1a24'),
    'l’asset riempie di bordeaux: i punti sono HTML, non disegno',
  );

  // Generato, non scritto a mano.
  assert.match(
    source,
    /generat[oa][\s\S]*catastale/i,
    'l’asset non dice di essere generato dalla base catastale',
  );
  assert.match(
    source,
    /non modificare a mano|non.*hand-edit/i,
    'l’asset non avverte di non modificarlo a mano',
  );
});
