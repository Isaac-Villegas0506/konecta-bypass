import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'Falta proporcionar la URL.' }, { status: 400 });
    }

    const targetUrl = url;

    // Primer intento: extraer el parámetro 'r' si existe (está codificado en base64)
    try {
      const urlObj = new URL(url);
      const rParam = urlObj.searchParams.get('r');
      if (rParam) {
        const decodedUrl = Buffer.from(rParam, 'base64').toString('utf-8');
        if (decodedUrl.startsWith('http')) {
          return NextResponse.json({ videoSrc: decodedUrl });
        }
      }
    } catch (e) {
      // Ignorar error y proceder al segundo intento
      console.log("No se pudo decodificar el parámetro r", e);
    }

    // Segundo intento: extraer el src del iframe a través del HTML
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Error al obtener la página: ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Buscar iframes, intentando primero por el id que provee el usuario, o el primer iframe
    let iframeSrc = $('#embedIframe').attr('src');

    if (!iframeSrc) {
       iframeSrc = $('iframe').first().attr('src');
    }

    if (iframeSrc) {
       return NextResponse.json({ videoSrc: iframeSrc });
    } else {
       return NextResponse.json({ error: 'No se encontró ningún reproductor de video en la página.' }, { status: 404 });
    }

  } catch (error: unknown) {
    return NextResponse.json({ error: 'Error interno del servidor: ' + (error as Error).message }, { status: 500 });
  }
}
