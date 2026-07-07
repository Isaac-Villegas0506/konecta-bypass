'use client';

import { useState, useEffect } from 'react';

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

interface Agenda {
  title: string;
  events: Event[];
}

export default function Home() {
  const [url, setUrl] = useState('');
  const [loadingExtract, setLoadingExtract] = useState(false);
  const [error, setError] = useState('');
  const [videoSrc, setVideoSrc] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeChannelName, setActiveChannelName] = useState('');

  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [loadingAgenda, setLoadingAgenda] = useState(true);
  const [agendaError, setAgendaError] = useState('');
  const [activeChannelUrl, setActiveChannelUrl] = useState('');
  const [expandedEvent, setExpandedEvent] = useState<number | null>(null);

  const fetchAgenda = async () => {
    setLoadingAgenda(true);
    setAgendaError('');
    try {
      const res = await fetch('/api/agenda');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al cargar la agenda');
      setAgenda(data);
    } catch (err: unknown) {
      setAgendaError((err as Error).message);
    } finally {
      setLoadingAgenda(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAgenda();
  }, []);

  const handleToggleEvent = (idx: number) => {
    setExpandedEvent(prev => (prev === idx ? null : idx));
  };

  const handleExtractFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) { setError('Por favor ingresa una URL.'); return; }
    await extractVideo(url, '');
  };

  const handleChannelClick = async (channel: Channel) => {
    setActiveChannelUrl(channel.url);
    setActiveChannelName(channel.name);
    await extractVideo(channel.url, channel.name);
  };

  const extractVideo = async (targetUrl: string, channelName: string) => {
    setLoadingExtract(true);
    setError('');
    setVideoSrc('');
    setCopied(false);
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al extraer el video');
      if (data.videoSrc) {
        setVideoSrc(data.videoSrc);
        setActiveChannelName(channelName);
        setTimeout(() => {
          document.getElementById('player-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoadingExtract(false);
    }
  };

  const copyToClipboard = () => {
    if (videoSrc) {
      navigator.clipboard.writeText(videoSrc);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <main>
      {/* Hero */}
      <div className="hero">
        <h1>📺 Fútbol en Vivo</h1>
        <p className="subtitle">
          Selecciona un partido de la agenda, elige un canal y mira sin anuncios ni bloqueos.
        </p>
      </div>

      {/* Reproductor — aparece cuando hay video */}
      {(videoSrc || error || loadingExtract) && (
        <div id="player-section" style={{ width: '100%' }}>
          {error && (
            <div className="error-message">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </div>
          )}

          {loadingExtract && !videoSrc && (
            <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
              <div className="loader" style={{ width: 32, height: 32, borderTopColor: 'var(--primary)' }}></div>
              <p>Cargando <strong style={{ color: 'var(--text-1)' }}>{activeChannelName || 'señal'}</strong>...</p>
            </div>
          )}

          {videoSrc && (
            <div className="glass-card player-card">
              <div className="video-url-display">
                <code>{activeChannelName || videoSrc}</code>
                <button type="button" className="copy-btn" onClick={copyToClipboard}>
                  {copied ? '✓ Copiado' : 'Copiar URL'}
                </button>
              </div>
              <div className="video-container">
                <iframe src={videoSrc} allowFullScreen scrolling="no" allow="encrypted-media; autoplay"></iframe>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Agenda */}
      <div className="agenda-section">
        <div className="agenda-header">
          <h2>
            {loadingAgenda
              ? 'Cargando agenda...'
              : agenda?.title || 'Agenda de Hoy'}
          </h2>
          <button className="refresh-btn" onClick={fetchAgenda} disabled={loadingAgenda}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
            </svg>
            {loadingAgenda ? 'Cargando...' : 'Actualizar'}
          </button>
        </div>

        {agendaError && (
          <div className="error-message">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {agendaError}
          </div>
        )}

        {loadingAgenda ? (
          <div className="agenda-loading">
            <div className="loader" style={{ width: 28, height: 28, borderTopColor: 'var(--primary)' }}></div>
            <p>Obteniendo partidos de hoy...</p>
          </div>
        ) : (
          <div className="accordion">
            {!agenda?.events.length ? (
              <div className="no-events">
                <p>🏟️ No hay partidos programados para hoy.</p>
              </div>
            ) : (
              agenda.events.map((event, idx) => {
                const isOpen = expandedEvent === idx;
                return (
                  <div key={idx} className={`accordion-item${isOpen ? ' open' : ''}`}>
                    <button
                      className="accordion-trigger"
                      onClick={() => handleToggleEvent(idx)}
                      aria-expanded={isOpen}
                    >
                      <div className="accordion-left">
                        <span className="event-time">{event.time}</span>
                        <span className="event-title-inline">{event.title}</span>
                      </div>
                      <div className="accordion-right">
                        <span className="event-league">{event.league}</span>
                        <span className="channel-count">{event.channels.length} canales</span>
                        <svg
                          className={`chevron${isOpen ? ' rotated' : ''}`}
                          width="16" height="16" viewBox="0 0 24 24"
                          fill="none" stroke="currentColor" strokeWidth="2.5"
                          strokeLinecap="round" strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </button>

                    <div className="accordion-body">
                      <div className="event-channels">
                        {event.channels.map((channel, cIdx) => {
                          const isExtracting = activeChannelUrl === channel.url && loadingExtract;
                          return (
                            <button
                              key={cIdx}
                              className={`channel-btn${isExtracting ? ' extracting' : ''}`}
                              onClick={() => handleChannelClick(channel)}
                              disabled={loadingExtract}
                            >
                              <span className="channel-name">
                                {isExtracting && <span className="loader small-loader" style={{ borderTopColor: 'var(--primary)' }}></span>}
                                {!isExtracting && (
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
                                    <polygon points="5 3 19 12 5 21 5 3" />
                                  </svg>
                                )}
                                {channel.name}
                              </span>
                              <span className="channel-quality">{channel.quality}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Separador + Input Manual */}
      <span className="section-label">enlace manual</span>

      <div className="glass-card manual-extractor">
        <form onSubmit={handleExtractFromUrl}>
          <div className="form-group">
            <div className="input-wrapper">
              <input
                type="url"
                placeholder="Pega el enlace directo aquí (eventos.html?r=...)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={loadingExtract}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={loadingExtract || !url}>
              {loadingExtract && !activeChannelUrl
                ? <><span className="loader"></span>Extrayendo...</>
                : <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    Extraer
                  </>
              }
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
