import { DEFAULT_THEME } from './factory';
import type { Theme } from './theme';

/**
 * Built-in ornaments: original vector illustrations (leaves, flowers, butterflies, Javanese
 * motifs) drawn in code, so they take the design's theme colours and every colour variant of a
 * template recolours them too. An image element uses one with `src: "ornament:<id>"`; the web app
 * serves the SVG at `ornamentUrl(id, theme)`.
 *
 * Ornaments meant for one side of the page come in two mirrored versions, "<id>-kiri" (drawn for
 * the left side) and "<id>-kanan".
 */

/** Bump when the drawings change, so browsers drop their cached copies. */
export const ORNAMENT_VERSION = 1;

export interface OrnamentColors {
  /** Leaves and stems (theme secondary). */
  leaf: string;
  /** Flowers, gold (theme accent). */
  flower: string;
  /** Second flower tone, butterflies (theme primary). */
  petal: string;
  /** Silhouettes: houses, gunungan, trunks (theme muted). */
  ink: string;
  /** Highlights, jasmine petals: the lighter of theme surface and text. */
  light: string;
  /** Shadows: the darker of the two (so dark themes keep white jasmine). */
  dark: string;
}

const COLOR_KEYS = ['leaf', 'flower', 'petal', 'ink', 'light', 'dark'] as const;

/** "#abc", "#abcd", "#aabbcc" or "#aabbccdd" -> "#aabbcc" (alpha dropped). */
function hex6(color: string): string {
  const h = color.replace('#', '');
  const full = h.length <= 4 ? [...h.slice(0, 3)].map((c) => c + c).join('') : h.slice(0, 6);
  return `#${full.toLowerCase()}`;
}

/** Relative brightness 0..1 of "#rrggbb". */
function luminance(color: string): number {
  const n = Number.parseInt(color.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export function ornamentColors(theme: Theme): OrnamentColors {
  const c = theme.colors;
  const surface = hex6(c.surface);
  const text = hex6(c.text);
  const surfaceIsLight = luminance(surface) >= luminance(text);
  return {
    leaf: hex6(c.secondary),
    flower: hex6(c.accent),
    petal: hex6(c.primary),
    ink: hex6(c.muted),
    light: surfaceIsLight ? surface : text,
    dark: surfaceIsLight ? text : surface,
  };
}

/** "8c9a6c-e8c55a-..." (the `c` query parameter) -> colours, or null when malformed. */
export function parseOrnamentColors(param: string): OrnamentColors | null {
  const parts = param.split('-');
  if (parts.length !== COLOR_KEYS.length || !parts.every((p) => /^[0-9a-f]{6}$/i.test(p))) return null;
  return Object.fromEntries(COLOR_KEYS.map((k, i) => [k, `#${parts[i]!.toLowerCase()}`])) as unknown as OrnamentColors;
}

// ------------------------------------------------------------------ drawing kit

type P = readonly [number, number];
const f = (n: number) => String(Math.round(n * 10) / 10);

function mix(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/** Point on a cubic Bézier curve. */
function bez(p: readonly [P, P, P, P], t: number): P {
  const u = 1 - t;
  const [a, b, c, d] = p;
  return [
    u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
  ];
}

/** Direction (degrees) of a cubic Bézier curve. */
function bezAngle(p: readonly [P, P, P, P], t: number): number {
  const u = 1 - t;
  const [a, b, c, d] = p;
  const dx = 3 * u * u * (b[0] - a[0]) + 6 * u * t * (c[0] - b[0]) + 3 * t * t * (d[0] - c[0]);
  const dy = 3 * u * u * (b[1] - a[1]) + 6 * u * t * (c[1] - b[1]) + 3 * t * t * (d[1] - c[1]);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/** Point on a quadratic Bézier curve. */
function quad(a: P, b: P, c: P, t: number): P {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
}

/** Small deterministic random generator (mulberry32), so drawings never change between requests. */
function random(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (min: number, max: number) => min + (max - min) * next() };
}

const cubicPath = (p: readonly [P, P, P, P]) =>
  `M${f(p[0][0])} ${f(p[0][1])}C${f(p[1][0])} ${f(p[1][1])} ${f(p[2][0])} ${f(p[2][1])} ${f(p[3][0])} ${f(p[3][1])}`;

function kit(c: OrnamentColors) {
  const leafVein = mix(c.leaf, c.light, 0.55);
  const flowerCore = mix(c.flower, c.dark, 0.45);

  const defs = `<defs>
<linearGradient id="lf"><stop offset="0" stop-color="${mix(c.leaf, c.dark, 0.35)}"/><stop offset="1" stop-color="${mix(c.leaf, c.light, 0.12)}"/></linearGradient>
<linearGradient id="lf2"><stop offset="0" stop-color="${c.leaf}"/><stop offset="1" stop-color="${mix(c.leaf, c.light, 0.45)}"/></linearGradient>
<linearGradient id="flp"><stop offset="0" stop-color="${mix(c.flower, c.light, 0.6)}"/><stop offset="1" stop-color="${c.flower}"/></linearGradient>
<linearGradient id="ptp"><stop offset="0" stop-color="${mix(c.petal, c.light, 0.7)}"/><stop offset="1" stop-color="${mix(c.petal, c.light, 0.15)}"/></linearGradient>
<linearGradient id="wing"><stop offset="0" stop-color="${c.petal}"/><stop offset="1" stop-color="${mix(c.petal, c.light, 0.6)}"/></linearGradient>
<linearGradient id="gold" x2="1" y2="1"><stop offset="0" stop-color="${mix(c.flower, c.light, 0.55)}"/><stop offset=".5" stop-color="${c.flower}"/><stop offset="1" stop-color="${mix(c.flower, c.dark, 0.3)}"/></linearGradient>
<linearGradient id="ink" x2="0" y2="1"><stop offset="0" stop-color="${mix(c.ink, c.light, 0.2)}"/><stop offset="1" stop-color="${mix(c.ink, c.dark, 0.25)}"/></linearGradient>
<linearGradient id="trunk" x2="1"><stop offset="0" stop-color="${mix(c.ink, c.dark, 0.35)}"/><stop offset="1" stop-color="${mix(c.ink, c.light, 0.15)}"/></linearGradient>
<linearGradient id="janur"><stop offset="0" stop-color="${mix(c.flower, c.leaf, 0.35)}"/><stop offset="1" stop-color="${mix(c.flower, c.light, 0.35)}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${c.light}" stop-opacity=".95"/><stop offset=".55" stop-color="${c.light}" stop-opacity=".6"/><stop offset="1" stop-color="${c.light}" stop-opacity="0"/></radialGradient>
<filter id="wc" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs>`;

  /** A leaf from (x, y) pointing at `angle` degrees (0 = right, 90 = down). */
  function leaf(x: number, y: number, angle: number, len: number, w: number, fill = 'url(#lf)', vein = true): string {
    const d = `M0 0C${f(len * 0.25)} ${f(-w)} ${f(len * 0.7)} ${f(-w * 0.8)} ${f(len)} 0C${f(len * 0.7)} ${f(w * 0.8)} ${f(len * 0.25)} ${f(w)} 0 0Z`;
    const v = vein
      ? `<path d="M${f(len * 0.06)} 0Q${f(len * 0.5)} ${f(-w * 0.1)} ${f(len * 0.9)} 0" fill="none" stroke="${leafVein}" stroke-opacity=".55" stroke-width="${f(Math.max(0.8, w * 0.07))}"/>`
      : '';
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)})"><path d="${d}" fill="${fill}"/>${v}</g>`;
  }

  /** A five-petal flower. `tone` picks the flower (accent) or petal (primary) colour. */
  function flower(x: number, y: number, r: number, rot = 0, tone: 'flower' | 'petal' = 'flower', petals = 5): string {
    const fill = tone === 'flower' ? 'url(#flp)' : 'url(#ptp)';
    const edge = tone === 'flower' ? mix(c.flower, c.dark, 0.2) : mix(c.petal, c.dark, 0.1);
    const d = `M0 0C${f(r * 0.3)} ${f(-r * 0.55)} ${f(r * 0.95)} ${f(-r * 0.5)} ${f(r)} 0C${f(r * 0.95)} ${f(r * 0.5)} ${f(r * 0.3)} ${f(r * 0.55)} 0 0Z`;
    let s = '';
    for (let i = 0; i < petals; i++) {
      s += `<path d="${d}" transform="rotate(${f(rot + (i * 360) / petals)})" fill="${fill}" stroke="${edge}" stroke-opacity=".35" stroke-width="${f(Math.max(0.6, r * 0.03))}"/>`;
    }
    const core = tone === 'flower' ? flowerCore : mix(c.flower, c.dark, 0.1);
    return `<g transform="translate(${f(x)} ${f(y)})">${s}<circle r="${f(r * 0.2)}" fill="${core}"/><circle cx="${f(-r * 0.05)}" cy="${f(-r * 0.05)}" r="${f(r * 0.07)}" fill="${c.light}" fill-opacity=".7"/></g>`;
  }

  /** Jasmine (melati): narrow white petals with a soft outline. */
  function jasmine(x: number, y: number, r: number, rot = 0): string {
    const d = `M0 0C${f(r * 0.25)} ${f(-r * 0.4)} ${f(r * 0.9)} ${f(-r * 0.32)} ${f(r)} 0C${f(r * 0.9)} ${f(r * 0.32)} ${f(r * 0.25)} ${f(r * 0.4)} 0 0Z`;
    let s = '';
    for (let i = 0; i < 6; i++) {
      s += `<path d="${d}" transform="rotate(${f(rot + i * 60)})" fill="${c.light}" stroke="${mix(c.light, c.ink, 0.45)}" stroke-width="${f(Math.max(0.7, r * 0.05))}"/>`;
    }
    return `<g transform="translate(${f(x)} ${f(y)})">${s}<circle r="${f(r * 0.17)}" fill="${mix(c.flower, c.light, 0.3)}"/></g>`;
  }

  /** A closed bud. */
  function bud(x: number, y: number, r: number, angle: number, fill: string): string {
    return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.62)}" transform="rotate(${f(angle)} ${f(x)} ${f(y)})" fill="${fill}" stroke="${mix(fill.startsWith('#') ? fill : c.light, c.ink, 0.4)}" stroke-width="${f(Math.max(0.6, r * 0.06))}"/>`;
  }

  function stem(d: string, width: number, color = mix(c.leaf, c.dark, 0.3)): string {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(width)}" stroke-linecap="round"/>`;
  }

  /** A stem along a cubic curve with leaves alternating on both sides and one at the tip. */
  function branch(
    p: readonly [P, P, P, P],
    o: { width: number; leaves: number; len: number; w: number; start?: number; spread?: number; decay?: number; tip?: boolean },
  ): string {
    const { start = 0.1, spread = 55, decay = 0.45, tip = true } = o;
    let s = stem(cubicPath(p), o.width);
    for (let i = 0; i < o.leaves; i++) {
      const t = start + (i * (1 - start)) / o.leaves;
      const [x, y] = bez(p, t);
      const k = 1 - decay * t;
      s += leaf(x, y, bezAngle(p, t) + (i % 2 ? spread : -spread), o.len * k, o.w * k, i % 3 === 2 ? 'url(#lf2)' : 'url(#lf)');
    }
    if (tip) {
      const [x, y] = bez(p, 1);
      s += leaf(x, y, bezAngle(p, 0.98), o.len * (1 - decay) * 1.1, o.w * (1 - decay), 'url(#lf2)');
    }
    return s;
  }

  /** A hanging chain of small flowers (like the golden shower tree). */
  function raceme(x: number, y: number, len: number, sway: number, r: number): string {
    const a: P = [x, y];
    const b: P = [x + sway * 0.2, y + len * 0.55];
    const e: P = [x + sway, y + len];
    let s = stem(`M${f(a[0])} ${f(a[1])}Q${f(b[0])} ${f(b[1])} ${f(e[0])} ${f(e[1])}`, Math.max(1.2, r * 0.12));
    const count = Math.max(4, Math.round(len / (r * 1.25)));
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const [px, py] = quad(a, b, e, t);
      const rr = r * (1 - 0.55 * t);
      const side = i % 2 ? 1 : -1;
      s +=
        t > 0.82
          ? bud(px + side * rr * 0.3, py, rr * 0.75, 90 + side * 20, mix(c.flower, c.leaf, 0.25))
          : flower(px + side * rr * 0.45, py, rr, i * 37, 'flower');
    }
    return s;
  }

  /**
   * A long blade (banana leaf, grass, janur strip) along a quadratic curve. Its half-width swells
   * to `width / 2` in the middle ("both") or narrows from the base to the tip ("tip"); `veins`
   * draws the side ribs.
   */
  function blade(a: P, b: P, e: P, width: number, fill: string, veins = false, rib = true, taper: 'both' | 'tip' = 'both'): string {
    const n = 22;
    const left: string[] = [];
    const right: string[] = [];
    const pts: { p: P; nx: number; ny: number; h: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = quad(a, b, e, t);
      const q = quad(a, b, e, Math.min(1, t + 0.01));
      const q0 = quad(a, b, e, Math.max(0, t - 0.01));
      const dx = q[0] - q0[0];
      const dy = q[1] - q0[1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l;
      const ny = dx / l;
      const h = (width / 2) * (taper === 'tip' ? Math.pow(1 - t, 0.8) : Math.pow(Math.sin(Math.PI * t), 0.7));
      pts.push({ p, nx, ny, h });
      left.push(`${f(p[0] + nx * h)} ${f(p[1] + ny * h)}`);
      right.unshift(`${f(p[0] - nx * h)} ${f(p[1] - ny * h)}`);
    }
    let s = `<path d="M${left.join('L')}L${right.join('L')}Z" fill="${fill}"/>`;
    if (rib) s += `<path d="M${f(a[0])} ${f(a[1])}Q${f(b[0])} ${f(b[1])} ${f(e[0])} ${f(e[1])}" fill="none" stroke="${leafVein}" stroke-opacity=".6" stroke-width="${f(Math.max(1, width * 0.035))}"/>`;
    if (veins) {
      let v = '';
      for (let i = 2; i < n - 1; i += 1) {
        const { p, nx, ny, h } = pts[i]!;
        const ahead = pts[Math.min(n, i + 2)]!.p;
        for (const side of [1, -1]) {
          v += `M${f(p[0])} ${f(p[1])}L${f(ahead[0] + side * nx * h * 0.95)} ${f(ahead[1] + side * ny * h * 0.95)}`;
        }
      }
      s += `<path d="${v}" fill="none" stroke="${leafVein}" stroke-opacity=".28" stroke-width="${f(Math.max(0.8, width * 0.012))}"/>`;
    }
    return s;
  }

  /** A four-point sparkle. */
  function sparkle(x: number, y: number, r: number, color = c.flower): string {
    const q = r * 0.22;
    return `<path d="M${f(x)} ${f(y - r)}Q${f(x + q)} ${f(y - q)} ${f(x + r)} ${f(y)}Q${f(x + q)} ${f(y + q)} ${f(x)} ${f(y + r)}Q${f(x - q)} ${f(y + q)} ${f(x - r)} ${f(y)}Q${f(x - q)} ${f(y - q)} ${f(x)} ${f(y - r)}Z" fill="${color}"/>`;
  }

  return { c, defs, leaf, flower, jasmine, bud, stem, branch, raceme, blade, sparkle };
}

type Kit = ReturnType<typeof kit>;

// ------------------------------------------------------------------ the drawings

interface OrnamentDefinition {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Also offer a mirrored copy: "<id>-kiri" (as drawn) and "<id>-kanan". */
  mirror?: boolean;
  draw: (k: Kit) => string;
}

const DEFINITIONS: OrnamentDefinition[] = [
  {
    id: 'ranting-bunga',
    name: 'Ranting bunga menjuntai',
    width: 600,
    height: 900,
    mirror: true,
    draw: (k) => {
      const main: [P, P, P, P] = [[-20, 40], [200, 0], [420, 90], [585, 300]];
      const twig: [P, P, P, P] = [[250, 50], [300, 130], [290, 210], [240, 300]];
      let s = k.branch(twig, { width: 4, leaves: 6, len: 60, w: 18 });
      s += k.branch(main, { width: 7, leaves: 14, len: 82, w: 25, start: 0.05 });
      const drops: [number, number, number][] = [
        [0.22, 300, -10], [0.36, 520, 25], [0.48, 420, -20], [0.6, 600, 30], [0.72, 470, 10], [0.84, 360, -25],
      ];
      for (const [t, len, sway] of drops) {
        const [x, y] = bez(main, t);
        s += k.raceme(x, y + 6, len, sway, 19);
      }
      const [tx, ty] = bez(twig, 1);
      s += k.raceme(tx, ty, 330, 15, 17);
      s += k.flower(110, 52, 26, 10) + k.flower(160, 28, 18, 40, 'petal') + k.bud(70, 30, 12, -20, k.c.flower);
      return `<g filter="url(#wc)">${s}</g>`;
    },
  },
  {
    id: 'sudut-bunga',
    name: 'Sudut bunga',
    width: 520,
    height: 520,
    mirror: true,
    draw: (k) => {
      let s = k.branch([[30, 40], [180, 0], [340, 60], [500, 30]], { width: 5, leaves: 9, len: 62, w: 20 });
      s += k.branch([[40, 30], [0, 180], [60, 340], [30, 500]], { width: 5, leaves: 9, len: 62, w: 20 });
      s += k.branch([[60, 60], [150, 120], [190, 170], [250, 240]], { width: 3, leaves: 4, len: 46, w: 15 });
      s += k.flower(150, 48, 30, 15) + k.flower(48, 150, 30, 50) + k.flower(250, 40, 18, 5) + k.flower(36, 255, 18, 30);
      s += k.jasmine(205, 95, 18) + k.jasmine(95, 205, 18, 20) + k.jasmine(250, 240, 14, 10);
      s += k.flower(68, 68, 52, 20, 'petal', 6) + k.flower(68, 68, 28, 50, 'flower');
      s += k.bud(320, 70, 12, 10, k.c.flower) + k.bud(70, 320, 12, 80, k.c.flower);
      return `<g filter="url(#wc)">${s}</g>`;
    },
  },
  {
    id: 'sulur-daun',
    name: 'Sulur daun',
    width: 1000,
    height: 220,
    draw: (k) => {
      let s = k.branch([[470, 110], [340, 40], [190, 180], [20, 100]], { width: 5, leaves: 10, len: 64, w: 20, start: 0.06 });
      s += k.branch([[530, 110], [660, 40], [810, 180], [980, 100]], { width: 5, leaves: 10, len: 64, w: 20, start: 0.06 });
      s += k.jasmine(400, 78, 18, 10) + k.jasmine(600, 78, 18, 30) + k.flower(300, 125, 18, 0) + k.flower(700, 125, 18, 20);
      s += k.flower(500, 110, 42, 15, 'petal', 6) + k.flower(500, 110, 22, 0) + k.bud(440, 140, 11, 160, k.c.flower) + k.bud(560, 140, 11, 20, k.c.flower);
      return `<g filter="url(#wc)">${s}</g>`;
    },
  },
  {
    id: 'kupu-kupu',
    name: 'Kupu-kupu',
    width: 400,
    height: 300,
    mirror: true,
    draw: (k) => {
      const edge = mix(k.c.petal, k.c.dark, 0.35);
      const wings = `<path d="M200 150C235 70 320 10 378 38C412 66 372 128 304 150C262 160 222 160 200 150Z" fill="url(#wing)" stroke="${edge}" stroke-width="3"/>
<path d="M200 156C252 160 318 178 322 230C318 282 250 272 226 228C212 202 204 178 200 156Z" fill="url(#wing)" stroke="${edge}" stroke-width="3"/>
<circle cx="335" cy="62" r="12" fill="${k.c.flower}" fill-opacity=".85"/><circle cx="300" cy="96" r="8" fill="${k.c.light}" fill-opacity=".8"/>
<circle cx="285" cy="222" r="10" fill="${k.c.flower}" fill-opacity=".85"/><path d="M215 145C260 120 310 80 350 52" fill="none" stroke="${edge}" stroke-opacity=".35" stroke-width="2"/>`;
      return `<g transform="rotate(-8 200 150)">${wings}<g transform="translate(400 0) scale(-1 1)">${wings}</g>
<ellipse cx="200" cy="168" rx="8" ry="52" fill="${k.c.dark}"/><circle cx="200" cy="112" r="10" fill="${k.c.dark}"/>
<path d="M196 106C188 80 176 62 160 52M204 106C212 80 224 62 240 52" fill="none" stroke="${k.c.dark}" stroke-width="3" stroke-linecap="round"/>
<circle cx="160" cy="52" r="5" fill="${k.c.dark}"/><circle cx="240" cy="52" r="5" fill="${k.c.dark}"/></g>`;
    },
  },
  {
    id: 'ronce-melati',
    name: 'Ronce melati',
    width: 120,
    height: 720,
    draw: (k) => {
      let s = k.stem('M60 0L60 610', 2, mix(k.c.leaf, k.c.dark, 0.2));
      for (let y = 14, i = 0; y < 590; y += 25, i++) {
        s += i % 6 === 5 ? k.jasmine(60, y, 20, i * 13) : k.bud(60 + (i % 2 ? 7 : -7), y, 15, i % 2 ? 70 : 110, k.c.light);
      }
      s += k.leaf(60, 615, 140, 70, 18) + k.leaf(60, 615, 40, 70, 18);
      s += k.jasmine(38, 632, 24, 10) + k.jasmine(82, 632, 24, 40) + k.jasmine(60, 664, 24, 25);
      s += k.bud(60, 702, 16, 90, k.c.flower);
      return s;
    },
  },
  {
    id: 'janur',
    name: 'Janur kuning',
    width: 380,
    height: 720,
    mirror: true,
    draw: (k) => {
      const pole: [P, P, P, P] = [[60, 720], [80, 470], [120, 260], [112, 150]];
      let s = '';
      // Leaf strips along the pole, hanging towards the inside.
      for (let i = 0; i < 12; i++) {
        const t = 0.1 + i * 0.07;
        const [x, y] = bez(pole, t);
        const len = 90 + (i % 3) * 25;
        s += k.blade([x, y], [x + 34, y + len * 0.35], [x + 44 + (i % 2) * 14, y + len], 15, 'url(#janur)', false, false);
      }
      s += k.stem(`${cubicPath(pole)}C106 70 170 26 228 44C282 62 296 120 262 146`, 11, mix(k.c.flower, k.c.dark, 0.35));
      // Sampian: a tassel of strips hanging from the end of the curl.
      for (let i = 0; i < 9; i++) {
        const dx = (i - 4) * 9;
        s += k.blade([262 + dx * 0.3, 150], [262 + dx, 230], [262 + dx * 1.6, 330 + (i % 3) * 30], 16, 'url(#janur)', false, false);
      }
      s += k.flower(262, 152, 24, 10) + k.jasmine(236, 170, 15, 20) + k.jasmine(290, 172, 15) + k.flower(150, 44, 16, 30, 'petal');
      return s;
    },
  },
  {
    id: 'gunungan',
    name: 'Gunungan',
    width: 400,
    height: 620,
    draw: (k) => {
      const outline = 'M200 6C262 120 384 262 392 430C396 508 362 566 338 590L62 590C38 566 4 508 8 430C16 262 138 120 200 6Z';
      const light = k.c.light;
      let tree = `<path d="M200 560L200 120" stroke="${light}" stroke-opacity=".75" stroke-width="9" stroke-linecap="round"/>`;
      for (const [y, w] of [[470, 140], [400, 125], [330, 105], [260, 80], [195, 55]] as const) {
        for (const side of [1, -1]) {
          tree += `<path d="M200 ${y}C${200 + side * w * 0.5} ${y - 40} ${200 + side * w} ${y - 20} ${200 + side * w * 0.9} ${y - 70}" fill="none" stroke="${light}" stroke-opacity=".6" stroke-width="5" stroke-linecap="round"/>`;
          tree += k.leaf(200 + side * w * 0.9, y - 70, side > 0 ? -60 : -120, 34, 12, light, false).replace('<path', '<path fill-opacity=".6"');
        }
      }
      return `<path d="${outline}" fill="url(#ink)" stroke="url(#gold)" stroke-width="7"/>
<path d="${outline}" transform="translate(200 300) scale(.9) translate(-200 -300)" fill="none" stroke="${light}" stroke-opacity=".45" stroke-width="3"/>
${tree}
<path d="M140 590L140 500L200 462L260 500L260 590Z" fill="${mix(k.c.ink, k.c.dark, 0.4)}" stroke="url(#gold)" stroke-width="4"/>
<path d="M200 590L200 510" stroke="url(#gold)" stroke-width="3"/>
<rect x="110" y="590" width="180" height="22" rx="4" fill="url(#gold)"/>
${k.flower(200, 70, 16, 0)}`;
    },
  },
  {
    id: 'joglo',
    name: 'Rumah joglo',
    width: 720,
    height: 440,
    draw: (k) => {
      const tiles = (y1: number, y2: number, l1: number, r1: number, l2: number, r2: number, step: number) => {
        let d = '';
        for (let y = y1 + step; y < y2; y += step) {
          const t = (y - y1) / (y2 - y1);
          d += `M${f(l1 + (l2 - l1) * t)} ${y}L${f(r1 + (r2 - r1) * t)} ${y}`;
        }
        return `<path d="${d}" stroke="${k.c.light}" stroke-opacity=".25" stroke-width="2"/>`;
      };
      let pillars = '';
      for (const x of [92, 196, 300, 406, 510, 614]) pillars += `<rect x="${x}" y="300" width="14" height="100" fill="${mix(k.c.ink, k.c.dark, 0.35)}"/>`;
      return `<path d="M290 44L430 44L482 172L238 172Z" fill="url(#ink)"/>${tiles(44, 172, 290, 430, 238, 482, 16)}
<path d="M276 44C262 38 258 22 270 16M444 44C458 38 462 22 450 16" fill="none" stroke="url(#gold)" stroke-width="6" stroke-linecap="round"/>
<path d="M238 172L482 172L604 252L116 252Z" fill="url(#ink)"/>${tiles(172, 252, 238, 482, 116, 604, 16)}
<path d="M116 252L604 252L702 302L18 302Z" fill="url(#ink)"/>${tiles(252, 302, 116, 604, 18, 702, 14)}
<rect x="200" y="302" width="320" height="98" fill="${mix(k.c.ink, k.c.light, 0.45)}"/>
<path d="M330 400L330 320Q360 300 390 320L390 400Z" fill="${mix(k.c.ink, k.c.dark, 0.3)}"/>
<rect x="236" y="326" width="56" height="44" rx="4" fill="${mix(k.c.ink, k.c.dark, 0.2)}"/><rect x="428" y="326" width="56" height="44" rx="4" fill="${mix(k.c.ink, k.c.dark, 0.2)}"/>
${pillars}
<rect x="40" y="400" width="640" height="14" fill="${mix(k.c.ink, k.c.light, 0.2)}"/><rect x="20" y="414" width="680" height="12" fill="${mix(k.c.ink, k.c.light, 0.35)}"/><rect x="0" y="426" width="720" height="12" fill="${mix(k.c.ink, k.c.light, 0.5)}"/>
<path d="M238 172L482 172M116 252L604 252" stroke="url(#gold)" stroke-width="4"/>`;
    },
  },
  {
    id: 'semak',
    name: 'Semak & rumput',
    width: 1080,
    height: 320,
    draw: (k) => {
      const r = random(11);
      let back = '';
      for (let x = -20; x < 1100; x += r.range(70, 110)) {
        const n = Math.round(r.range(6, 9));
        for (let i = 0; i < n; i++) {
          back += k.leaf(x, 316, -90 + r.range(-70, 70), r.range(70, 130), r.range(20, 30), i % 2 ? 'url(#lf2)' : 'url(#lf)', false);
        }
      }
      let grass = '';
      for (let i = 0; i < 110; i++) {
        const x = r.range(-10, 1090);
        const h = r.range(60, 190);
        const lean = r.range(-45, 45);
        grass += k.blade([x, 322], [x + lean * 0.3, 322 - h * 0.6], [x + lean, 322 - h], r.range(6, 10), i % 3 ? 'url(#lf)' : 'url(#lf2)', false, false, 'tip');
      }
      let flowers = '';
      for (let i = 0; i < 16; i++) {
        const x = 30 + i * 66 + r.range(-20, 20);
        const y = r.range(170, 250);
        flowers += k.stem(`M${f(x)} 320Q${f(x + r.range(-15, 15))} ${f((y + 320) / 2)} ${f(x)} ${f(y)}`, 2.5);
        flowers += i % 3 === 0 ? k.jasmine(x, y, r.range(12, 16), r.range(0, 60)) : k.flower(x, y, r.range(11, 17), r.range(0, 72), i % 3 === 1 ? 'flower' : 'petal');
      }
      return `<g opacity=".85">${back}</g>${grass}${flowers}`;
    },
  },
  {
    id: 'pohon-bunga',
    name: 'Pohon berbunga',
    width: 520,
    height: 760,
    mirror: true,
    draw: (k) => {
      const r = random(5);
      let canopy = '';
      for (let i = 0; i < 14; i++) {
        const a = r.range(0, Math.PI * 2);
        const d = Math.sqrt(r.next()) * 0.8;
        canopy += `<circle cx="${f(260 + Math.cos(a) * 190 * d)}" cy="${f(250 + Math.sin(a) * 165 * d)}" r="${f(r.range(50, 80))}" fill="url(#lf2)" fill-opacity=".35"/>`;
      }
      for (let i = 0; i < 150; i++) {
        const a = r.range(0, Math.PI * 2);
        const d = Math.sqrt(r.next());
        canopy += k.leaf(260 + Math.cos(a) * 205 * d, 250 + Math.sin(a) * 180 * d, r.range(0, 360), r.range(34, 52), r.range(11, 16), i % 3 ? 'url(#lf)' : 'url(#lf2)', false);
      }
      let blossoms = '';
      for (let i = 0; i < 42; i++) {
        const a = r.range(0, Math.PI * 2);
        const d = Math.sqrt(r.next());
        blossoms += k.flower(260 + Math.cos(a) * 215 * d, 245 + Math.sin(a) * 185 * d, r.range(9, 17), r.range(0, 72), i % 3 ? 'flower' : 'petal');
      }
      let fall = '';
      for (let i = 0; i < 8; i++) fall += k.flower(r.range(60, 470), r.range(470, 700), r.range(6, 9), r.range(0, 72), i % 2 ? 'flower' : 'petal');
      return `<path d="M222 760C238 650 228 520 246 404L278 404C272 520 286 650 304 760Z" fill="url(#trunk)"/>
${k.stem('M255 440C220 390 180 350 150 300M268 430C300 380 340 340 380 300M262 410C262 360 258 300 262 240', 10, mix(k.c.ink, k.c.dark, 0.3))}
<g filter="url(#wc)">${canopy}</g>${blossoms}${fall}`;
    },
  },
  {
    id: 'pisang',
    name: 'Pohon pisang',
    width: 560,
    height: 900,
    mirror: true,
    draw: (k) => {
      const top: P = [292, 430];
      let s = `<path d="M262 900C270 760 274 600 280 430L304 430C312 600 318 760 330 900Z" fill="url(#lf)"/>`;
      s += k.blade(top, [120, 360], [10, 540], 84, 'url(#lf)', true);
      s += k.blade(top, [470, 350], [556, 570], 84, 'url(#lf)', true);
      s += k.blade(top, [170, 180], [70, 40], 96, 'url(#lf2)', true);
      s += k.blade(top, [430, 160], [520, 70], 96, 'url(#lf2)', true);
      s += k.blade(top, [300, 220], [330, 4], 80, 'url(#lf)', true);
      s += k.stem('M298 440C340 470 370 520 378 590', 6, mix(k.c.leaf, k.c.dark, 0.35));
      s += `<path d="M378 590C398 612 400 660 378 690C356 660 358 612 378 590Z" fill="${mix(k.c.petal, k.c.dark, 0.35)}"/>`;
      return s;
    },
  },
  {
    id: 'bingkai-kapsul',
    name: 'Bingkai foto kapsul',
    width: 480,
    height: 640,
    draw: (k) => {
      // The photo goes at x 40, y 40, 400 × 560 with corner radius 200 (a capsule).
      let s = `<rect x="22" y="22" width="436" height="596" rx="218" fill="none" stroke="url(#gold)" stroke-width="6"/>
<rect x="10" y="10" width="460" height="620" rx="230" fill="none" stroke="${k.c.leaf}" stroke-opacity=".6" stroke-width="2"/>`;
      s += k.branch([[100, 610], [10, 590], [-10, 470], [18, 300]], { width: 5, leaves: 9, len: 66, w: 21 });
      s += k.branch([[100, 610], [200, 650], [290, 630], [380, 620]], { width: 5, leaves: 8, len: 58, w: 19 });
      s += k.flower(100, 590, 46, 10, 'petal', 6) + k.flower(100, 590, 24, 40) + k.jasmine(180, 610, 20) + k.flower(36, 500, 24, 20) + k.jasmine(30, 410, 16);
      s += k.branch([[380, 30], [450, 40], [480, 120], [470, 240]], { width: 4, leaves: 7, len: 52, w: 17 });
      s += k.flower(392, 40, 30, 5) + k.jasmine(450, 92, 17) + k.flower(474, 170, 18, 30, 'petal');
      return s;
    },
  },
  {
    id: 'karangan',
    name: 'Karangan bunga',
    width: 600,
    height: 600,
    draw: (k) => {
      let s = `<circle cx="300" cy="300" r="240" fill="none" stroke="${mix(k.c.leaf, k.c.dark, 0.3)}" stroke-width="4"/>`;
      for (let i = 0; i < 40; i++) {
        const a = (i * 9 * Math.PI) / 180;
        const x = 300 + Math.cos(a) * 240;
        const y = 300 + Math.sin(a) * 240;
        const tangent = (a * 180) / Math.PI + 90;
        s += k.leaf(x, y, tangent + (i % 2 ? 30 : -30) + 180, 58, 18, i % 3 ? 'url(#lf)' : 'url(#lf2)');
      }
      for (const [deg, tone, size] of [[20, 'flower', 28], [75, 'petal', 34], [135, 'flower', 24], [200, 'petal', 30], [250, 'flower', 26], [310, 'petal', 36]] as const) {
        const a = (deg * Math.PI) / 180;
        s += k.flower(300 + Math.cos(a) * 240, 300 + Math.sin(a) * 240, size, deg, tone, tone === 'petal' ? 6 : 5);
      }
      for (const deg of [50, 170, 280]) {
        const a = (deg * Math.PI) / 180;
        s += k.jasmine(300 + Math.cos(a) * 240, 300 + Math.sin(a) * 240, 16, deg);
      }
      return `<g filter="url(#wc)">${s}</g>`;
    },
  },
  {
    id: 'cincin',
    name: 'Cincin',
    width: 420,
    height: 300,
    draw: (k) =>
      `<circle cx="165" cy="165" r="88" fill="none" stroke="url(#gold)" stroke-width="16"/>
<circle cx="255" cy="148" r="88" fill="none" stroke="url(#gold)" stroke-width="16"/>
<path d="M200 90C230 70 262 64 292 72" fill="none" stroke="${k.c.light}" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>
<path d="M240 52L255 34L270 52L255 70Z" fill="${k.c.light}" stroke="url(#gold)" stroke-width="4"/>
${k.sparkle(352, 56, 20)}${k.sparkle(70, 70, 14, k.c.petal)}${k.sparkle(372, 120, 10, k.c.light)}
${k.leaf(210, 272, 200, 60, 18)}${k.leaf(210, 272, -20, 60, 18)}${k.flower(210, 272, 20, 10)}`,
  },
  {
    id: 'bunga',
    name: 'Bunga kamboja',
    width: 320,
    height: 320,
    draw: (k) => {
      const r = 130;
      const d = `M0 0C${r * 0.1} ${-r * 0.55} ${r * 0.75} ${-r * 0.62} ${r * 0.95} ${-r * 0.18}C${r} ${r * 0.14} ${r * 0.62} ${r * 0.36} 0 0Z`;
      let petals = '';
      for (let i = 0; i < 5; i++) {
        petals += `<path d="${d}" transform="rotate(${i * 72 - 10})" fill="url(#flp)" stroke="${mix(k.c.flower, k.c.dark, 0.2)}" stroke-opacity=".3" stroke-width="2"/>`;
      }
      return `${k.leaf(160, 160, 30, 150, 40)}${k.leaf(160, 160, 160, 140, 38, 'url(#lf2)')}
<g transform="translate(160 160)">${petals}<circle r="16" fill="${mix(k.c.flower, k.c.dark, 0.35)}"/></g>`;
    },
  },
  {
    id: 'pendar',
    name: 'Pendar cahaya',
    width: 800,
    height: 800,
    draw: () => `<circle cx="400" cy="400" r="400" fill="url(#glow)"/>`,
  },
  {
    id: 'foto',
    name: 'Tempat foto',
    width: 400,
    height: 560,
    draw: (k) =>
      `<linearGradient id="ph" x2="0" y2="1"><stop offset="0" stop-color="${mix(k.c.light, k.c.petal, 0.08)}"/><stop offset="1" stop-color="${mix(k.c.light, k.c.petal, 0.28)}"/></linearGradient>
<rect width="400" height="560" fill="url(#ph)"/>
<circle cx="250" cy="230" r="30" fill="${mix(k.c.flower, k.c.light, 0.3)}"/>
<path d="M100 380L180 280L240 350L280 310L320 380Z" fill="${mix(k.c.ink, k.c.light, 0.4)}"/>
${k.flower(200, 450, 16, 10, 'petal')}`,
  },
];

// ------------------------------------------------------------------ registry

export interface OrnamentInfo {
  id: string;
  name: string;
  width: number;
  height: number;
}

interface OrnamentEntry extends OrnamentInfo {
  definition: OrnamentDefinition;
  mirrored: boolean;
}

const ENTRIES: OrnamentEntry[] = DEFINITIONS.flatMap((d) => {
  const base = { width: d.width, height: d.height, definition: d };
  return d.mirror
    ? [
        { ...base, id: `${d.id}-kiri`, name: `${d.name} (kiri)`, mirrored: false },
        { ...base, id: `${d.id}-kanan`, name: `${d.name} (kanan)`, mirrored: true },
      ]
    : [{ ...base, id: d.id, name: d.name, mirrored: false }];
});
const BY_ID = new Map(ENTRIES.map((e) => [e.id, e]));

/** Every ornament, in the order the editor lists them. */
export const ORNAMENTS: readonly OrnamentInfo[] = ENTRIES.map(({ id, name, width, height }) => ({ id, name, width, height }));

export function findOrnament(id: string): OrnamentInfo | undefined {
  const e = BY_ID.get(id);
  return e && { id: e.id, name: e.name, width: e.width, height: e.height };
}

/** The ornament as a standalone SVG document, or null for an unknown id. */
export function ornamentSvg(id: string, colors: OrnamentColors = ornamentColors(DEFAULT_THEME)): string | null {
  const e = BY_ID.get(id);
  if (!e) return null;
  const k = kit(colors);
  const body = e.definition.draw(k);
  const content = e.mirrored ? `<g transform="translate(${e.width} 0) scale(-1 1)">${body}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${e.width} ${e.height}" width="${e.width}" height="${e.height}">${k.defs}${content}</svg>`;
}

/** Where the web app serves an ornament in the theme's colours. */
export function ornamentUrl(id: string, theme: Theme): string {
  const c = ornamentColors(theme);
  const param = COLOR_KEYS.map((key) => c[key].slice(1)).join('-');
  return `/ornaments/${encodeURIComponent(id)}.svg?v=${ORNAMENT_VERSION}&c=${param}`;
}

export const ORNAMENT_PREFIX = 'ornament:';

/** "ornament:janur-kiri" -> "janur-kiri"; null for other sources. */
export function ornamentIdOf(src: string | undefined): string | null {
  return src?.startsWith(ORNAMENT_PREFIX) ? src.slice(ORNAMENT_PREFIX.length) : null;
}
