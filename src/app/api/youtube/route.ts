import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import yt from 'youtube-ext'; // Import para que Vercel lo incluya en el bundle

// Ejecutar youtube-ext en un proceso Node.js separado pasándole el script por STDIN.
// Esto evade los bloqueos del global fetch parcheado por Next.js que causan que YouTube omita los formatos.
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

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'Falta la URL del video de YouTube.' }, { status: 400 });
    }

    const cleanUrl = url.trim();

    if (!cleanUrl.includes('youtube.com') && !cleanUrl.includes('youtu.be')) {
      return NextResponse.json(
        { error: 'URL de YouTube no válida.' },
        { status: 400 }
      );
    }

    // Obtener información en proceso aislado
    const info = await getVideoInfoIsolated(cleanUrl);

    if (!info || !info.stream) {
      return NextResponse.json({ error: 'No se pudo obtener el stream del video.' }, { status: 400 });
    }

    // Buscar los formatos combinados de audio y video
    const formats = info.stream.formats || [];
    // Priorizar formatos mp4 con video
    const mp4Formats = formats.filter((f: any) => f.mimeType?.includes('video/mp4') || f.mimeType?.includes('video/'));

    if (mp4Formats.length === 0 && formats.length === 0) {
      return NextResponse.json({ error: 'Video no disponible para streaming directo.' }, { status: 400 });
    }

    const availableFormats = mp4Formats.length > 0 ? mp4Formats : formats;

    // Crear la ruta interna hacia el proxy de Vercel
    const streamUrl = (url: string) => `/api/proxy?url=${Buffer.from(url).toString('base64')}`;

    const qualityOptions = availableFormats
      .filter((f: any) => f.url)
      .map((f: any) => ({
        label: f.qualityLabel || f.quality || 'Auto',
        url: streamUrl(f.url),
        height: parseInt(f.height || '0', 10),
        itag: f.itag,
      }))
      .filter((v: any, i: number, arr: any[]) => arr.findIndex(x => x.label === v.label) === i) // Únicos por nombre
      .sort((a: any, b: any) => b.height - a.height)
      .slice(0, 5);

    const bestFormat = availableFormats.sort((a: any, b: any) => parseInt(b.height || '0') - parseInt(a.height || '0'))[0];

    return NextResponse.json({
      videoId: info.id,
      title: info.title || 'Video',
      channelName: info.channel?.name || '',
      thumbnail: info.thumbnails?.at(-1)?.url || '',
      duration: parseInt((info.duration as any)?.lengthSec || '0', 10),
      videoUrl: streamUrl(bestFormat.url), // apuntamos a nuestra propia ruta /api/proxy
      qualityLabel: bestFormat.qualityLabel || bestFormat.quality || 'Auto',
      qualityOptions,
    });

  } catch (error: unknown) {
    console.error('YouTube API Error:', error);
    const msg = (error as Error).message || '';
    let userMsg = 'No se pudo obtener el video de YouTube.';
    
    if (msg.includes('status code 410')) {
      userMsg = 'El video está restringido por edad o no permite streaming anónimo.';
    }

    return NextResponse.json({ error: userMsg }, { status: 500 });
  }
}
