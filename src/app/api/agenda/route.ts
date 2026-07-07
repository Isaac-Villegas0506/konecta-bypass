import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

// Revalidar cada 5 horas (18000 segundos)
export const revalidate = 18000;

interface Channel {
  name: string;
  quality: string;
  url: string;
}

interface Event {
  league: string;
  title: string;
  time: string;
  channels: Channel[];
}

export async function GET() {
  try {
    const response = await fetch('https://futbol-libres.su/agenda/', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      },
      next: { revalidate: 18000 }
    });

    if (!response.ok) {
      throw new Error(`Error al obtener la página: ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const agendaContainer = $('#wraper ul.menu');
    if (agendaContainer.length === 0) {
       return NextResponse.json({ error: 'No se encontró la agenda en la página' }, { status: 404 });
    }

    // Extraer título de la agenda
    let agendaTitle = '';
    const titleElement = agendaContainer.find('center font b');
    if (titleElement.length > 0) {
      agendaTitle = titleElement.text().trim();
    }

    const events: Event[] = [];

    // Buscar cada elemento li que sea un evento (directo hijo de ul.menu)
    agendaContainer.children('li').each((_, element) => {
      const $el = $(element);
      const leagueClass = $el.attr('class') || '';
      
      const linkElement = $el.children('a').first();
      if (linkElement.length === 0) return;

      const timeElement = linkElement.children('span.t');
      const time = timeElement.text().trim();
      
      // El texto del título está en el enlace pero hay que quitarle el span del tiempo
      const title = linkElement.clone().children().remove().end().text().trim();

      const channels: Channel[] = [];
      
      // Buscar canales en la sublista
      const sublist = $el.children('ul');
      if (sublist.length > 0) {
        sublist.find('li.subitem1 a').each((_, channelEl) => {
          const $channelLink = $(channelEl);
          const url = $channelLink.attr('href') || '';
          
          const qualityElement = $channelLink.children('span');
          const quality = qualityElement.text().trim();
          
          const name = $channelLink.clone().children().remove().end().text().trim();

          channels.push({
            name,
            quality,
            url
          });
        });
      }

      events.push({
        league: leagueClass,
        title,
        time,
        channels
      });
    });

    return NextResponse.json({
      title: agendaTitle,
      events
    });

  } catch (error: unknown) {
    console.error('Error al obtener la agenda:', error);
    return NextResponse.json({ error: 'Error interno del servidor: ' + (error as Error).message }, { status: 500 });
  }
}
