type Gsap = typeof import('gsap').gsap;
type Tween = ReturnType<Gsap['to']>;

/** Built-in ornaments that stay put: frames around text, photo placeholders, background patterns. */
const STILL = new Set(['foto', 'cincin', 'joglo', 'damask-latar', 'garis-miring', 'masjid', 'siluet-masjid', 'mihrab', 'pola-bintang', 'pita-bintang', 'barcode', 'grain', 'kilau-garis']);

export function isStillOrnament(id: string | undefined): boolean {
  return !id || STILL.has(id) || id.startsWith('bingkai-');
}

/** Where an element sits relative to a box centre (-1..1) and how much of the box it covers. */
export function placeIn(el: Element, box: DOMRect) {
  const r = el.getBoundingClientRect();
  return {
    dx: (r.left + r.width / 2 - (box.left + box.width / 2)) / (box.width / 2),
    dy: (r.top + r.height / 2 - (box.top + box.height / 2)) / (box.height / 2),
    share: Math.min(1, (r.width * r.height) / (box.width * box.height)),
    wide: Math.min(1, r.width / box.width),
  };
}

/**
 * Endless gentle motion for one ornament: a slow sway (smaller for big pieces, almost none for
 * full-width ones), wings beating on butterflies, a breathing glow. Pieces near an edge sway around
 * that edge, like a branch fixed to the frame. `unit` is 1% of the invitation width in pixels.
 */
export function idleOrnament(g: Gsap, el: HTMLElement, target: Element, box: DOMRect, unit: number): Tween[] {
  const p = placeIn(el, box);
  const id = el.dataset.ornament ?? '';
  const amp = Math.max(0.1, 1 - p.share * 1.5);
  // Butterflies flap around their own centre.
  const pinned = !id.startsWith('kupu');
  const ox = !pinned ? '50%' : p.dx < -0.35 ? '0%' : p.dx > 0.35 ? '100%' : '50%';
  const oy = !pinned ? '50%' : p.dy < -0.35 ? '0%' : p.dy > 0.35 ? '100%' : '50%';
  g.set(target, { transformOrigin: `${ox} ${oy}` });
  const tweens = [
    g.to(target, {
      y: g.utils.random(-1, 1) * unit * 1.4 * amp,
      x: g.utils.random(-1, 1) * unit * 0.8 * amp,
      rotation: g.utils.random(-3, 3) * amp * (1 - p.wide * 0.9),
      duration: g.utils.random(2.6, 4.4),
      delay: g.utils.random(0, 1.2),
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    }),
  ];
  if (id.startsWith('kupu')) {
    tweens.push(g.to(target, { scaleX: 0.55, duration: 0.18, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: g.utils.random(0, 0.3) }));
  }
  if (id === 'pendar') {
    tweens.push(g.to(target, { scale: 1.08, opacity: 0.8, duration: 3, repeat: -1, yoyo: true, ease: 'sine.inOut' }));
  }
  return tweens;
}
