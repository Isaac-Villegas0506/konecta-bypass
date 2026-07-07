import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const urlParam = request.nextUrl.searchParams.get('url');
  if (!urlParam) {
    return new Response('Missing url parameter', { status: 400 });
  }

  let targetUrl: string;
  try {
    targetUrl = Buffer.from(urlParam, 'base64').toString('utf-8');
  } catch {
    targetUrl = decodeURIComponent(urlParam);
  }

  if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
    return new Response('Invalid URL scheme', { status: 400 });
  }

  // Forward all safe headers from the client to impersonate the browser perfectly
  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    // Strip headers that reveal cross-origin request or mess up the connection
    if (k === 'host' || k === 'referer' || k === 'origin' || k === 'cookie' || k === 'connection' || k === 'sec-fetch-site' || k === 'sec-fetch-mode') {
      return;
    }
    forwardHeaders.set(key, value);
  });

  // Always use TikTok referer for TikTok links
  if (targetUrl.includes('tiktok.com')) {
    forwardHeaders.set('Referer', 'https://www.tiktok.com/');
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers: forwardHeaders,
      redirect: 'follow',
    });

    const responseHeaders = new Headers();
    const ct = upstream.headers.get('content-type');
    const cl = upstream.headers.get('content-length');
    const cr = upstream.headers.get('content-range');
    const ac = upstream.headers.get('accept-ranges');

    if (ct) responseHeaders.set('Content-Type', ct);
    if (cl) responseHeaders.set('Content-Length', cl);
    if (cr) responseHeaders.set('Content-Range', cr);
    responseHeaders.set('Accept-Ranges', ac || 'bytes');
    responseHeaders.set('Access-Control-Allow-Origin', '*');
    responseHeaders.set('Cache-Control', 'public, max-age=3600');

    return new Response(upstream.body as any, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err: unknown) {
    return new Response('Proxy error: ' + (err as Error).message, { status: 502 });
  }
}
