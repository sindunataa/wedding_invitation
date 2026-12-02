import {
  DEFAULT_THEME,
  fillOrnamentTemplate,
  findOrnament,
  ornamentColors,
  ornamentSvg,
  parseOrnamentColors,
} from '@wedding/design-schema';

/**
 * GET /ornaments/<id>.svg?v=<version>&c=<leaf>-<flower>-<petal>-<ink>-<light>-<dark>
 * A built-in ornament in the given colours (see ornamentUrl). The URL carries everything that
 * shapes the drawing, so browsers may cache it for good. Traced ornaments come from
 * server/assets/ornaments/<id>.svg with colour slots filled in.
 */
export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file') ?? '';
  const id = file.endsWith('.svg') ? file.slice(0, -4) : '';
  const info = id ? findOrnament(id) : undefined;
  const param = getQuery(event).c;
  const colors = (typeof param === 'string' && parseOrnamentColors(param)) || ornamentColors(DEFAULT_THEME);

  let svg: string | null = null;
  if (info?.file) {
    const raw = await useStorage('assets:server').getItemRaw(`ornaments:${info.id}.svg`);
    if (raw) svg = fillOrnamentTemplate(typeof raw === 'string' ? raw : Buffer.from(raw as Uint8Array).toString('utf8'), colors);
  } else if (info) {
    svg = ornamentSvg(info.id, colors);
  }
  if (!svg) {
    throw createError({ statusCode: 404, statusMessage: 'Ornamen tidak ditemukan' });
  }
  setResponseHeaders(event, {
    'content-type': 'image/svg+xml; charset=utf-8',
    'cache-control': 'public, max-age=31536000, immutable',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
    'x-content-type-options': 'nosniff',
  });
  return svg;
});
