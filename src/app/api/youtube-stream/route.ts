import { NextRequest } from 'next/server';
import { exec } from 'child_process';
import yt from 'youtube-ext';

export const runtime = 'nodejs';
export const maxDuration = 300;

async function getVideoInfoIsolated(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const script = `
      const yt = require('youtube-ext');
      yt.videoInfo('${url}', { requestOptions: { maxRedirections: undefined } })
        .then(info => console.log(JSON.stringify(info)))
        .catch(err => { console.error(err.message); process.exit(1); });
    `;
    
    const child = exec('node', { cwd: process.cwd(), maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || error.message));
        return;
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch (e) {
        reject(new Error('Invalid JSON output: ' + stdout));
      }
    });
    
    child.stdin?.write(script);
    child.stdin?.end();
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const videoId = searchParams.get('v');
  const itag = searchParams.get('itag');

  if (!videoId) {
    return new Response('Missing video id', { status: 400 });
  }

  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;

  try {
    // Obtener información del video usando proceso aislado
    const info = await getVideoInfoIsolated(videoUrl);
    
    if (!info || !info.stream) {
      return new Response('Could not get video formats', { status: 400 });
    }

    const formats: any[] = info.stream.formats || [];
    let format = null;

    if (itag) {
      format = formats.find(f => String(f.itag) === itag);
    }
    
    if (!format && formats.length > 0) {
      format = formats.sort((a, b) => parseInt(b.height || '0') - parseInt(a.height || '0'))[0];
    }

    if (!format || !format.url) {
      return new Response('Could not extract direct stream URL for this format', { status: 400 });
    }

    const directUrl = format.url;

    const forwardHeaders: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
    };

    const rangeHeader = request.headers.get('range');
    if (rangeHeader) {
      forwardHeaders['Range'] = rangeHeader;
    }

    const upstream = await fetch(directUrl, {
      headers: forwardHeaders,
    });

    if (!upstream.ok && upstream.status !== 206) {
      return new Response('Upstream Google Video Server returned error: ' + upstream.status, { status: upstream.status });
    }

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

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });

  } catch (err: unknown) {
    const msg = (err as Error).message || 'Stream error';
    console.error('[youtube-stream error]', msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
