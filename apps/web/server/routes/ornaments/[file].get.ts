import { ornamentColors, ornamentSvg, parseOrnamentColors, DEFAULT_THEME } from '@wedding/design-schema';

/**
 * GET /ornaments/<id>.svg?v=<version>&c=<leaf>-<flower>-<petal>-<ink>-<light>-<dark>
 * A built-in ornament in the given colours (see ornamentUrl). The URL carries everything that
 * shapes the drawing, so browsers may cache it for good.
 */
export default defineEventHandler((event) => {
  const file = getRouterParam(event, 'file') ?? '';
  const id = file.endsWith('.svg') ? file.slice(0, -4) : '';
  const param = getQuery(event).c;
  const colors = (typeof param === 'string' && parseOrnamentColors(param)) || ornamentColors(DEFAULT_THEME);
  const svg = id ? ornamentSvg(id, colors) : null;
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
