import { NextRequest, NextResponse } from 'next/server';

// Helper: encode URL for our proxy
function proxyUrl(url: string): string {
  const encoded = Buffer.from(url).toString('base64');
  return `/api/proxy?url=${encoded}`;
}

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'Falta la URL del TikTok.' }, { status: 400 });
    }

    const cleanUrl = url.trim();

    // ─── Use tikwm.com API to get direct video URL ───────────────
    // This runs server-side so the work network never sees tiktok.com
    const tikwmRes = await fetch(
      `https://www.tikwm.com/api/?url=${encodeURIComponent(cleanUrl)}&hd=1`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.tikwm.com/',
        },
        next: { revalidate: 3600 } // cache 1 hour
      }
    );

    if (!tikwmRes.ok) {
      throw new Error(`No se pudo obtener la información del video (${tikwmRes.status})`);
    }

    const tikwmData = await tikwmRes.json();

    if (tikwmData.code !== 0 || !tikwmData.data) {
      throw new Error('No se encontró el video. Verifica que el enlace sea de un TikTok público.');
    }

    const data = tikwmData.data;

    // Prefer HD, fallback to standard
    const rawVideoUrl: string = data.hdplay || data.play;
    const rawAudioUrl: string | undefined = data.music_info?.play;

    if (!rawVideoUrl) {
      throw new Error('No se pudo obtener la URL del video.');
    }

    // Proxy the video URL through our server so the browser never touches tiktok CDN
    const videoProxyUrl = proxyUrl(rawVideoUrl);
    const audioProxyUrl = rawAudioUrl ? proxyUrl(rawAudioUrl) : undefined;

    return NextResponse.json({
      videoId: data.id,
      videoUrl: videoProxyUrl,       // proxied through /api/proxy
      audioUrl: audioProxyUrl,
      title: data.title || '',
      authorName: data.author?.nickname || data.author?.unique_id || '',
      authorHandle: data.author?.unique_id || '',
      thumbnail: data.cover || data.origin_cover || '',
      duration: data.duration || 0,
      // Raw CDN URLs (for fallback)
      rawVideoUrl,
    });

  } catch (error: unknown) {
    const msg = (error as Error).message;
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
