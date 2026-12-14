export function createSite(pages) {
  const assets = new Map(Object.entries(pages));
  return {
    fetch(request) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', {
          status: 405, headers: { Allow: 'GET, HEAD' },
        });
      }

      const path = new URL(request.url).pathname;
      const asset = assets.get(path === '/privacy.html' ? '/privacy' : path);
      if (!asset) {
        return new Response(request.method === 'HEAD' ? null : 'Not found', { status: 404 });
      }

      const [type, content] = asset;
      return new Response(request.method === 'HEAD' ? null : content, {
        headers: {
          'Content-Type': type,
          'Cache-Control': 'public, no-transform',
          'Content-Security-Policy': "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
  };
}
