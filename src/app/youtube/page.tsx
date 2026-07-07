'use client';

import { useState, useRef } from 'react';

interface YoutubeVideo {
  id: string;
  videoId: string;
  videoUrl: string;
  title: string;
  channelName: string;
  thumbnail: string;
  duration: number;
  qualityLabel: string;
  qualityOptions: { label: string; url: string; height: number }[];
  currentUrl: string;
}

function formatDuration(seconds: number): string {
  if (!seconds) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function YoutubePage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [videos, setVideos] = useState<YoutubeVideo[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Error al procesar el video de YouTube');

      if (videos.some(v => v.videoId === data.videoId)) {
        setError('Este video ya está en tu lista.');
        setLoading(false);
        return;
      }

      const newVideo: YoutubeVideo = {
        id: crypto.randomUUID(),
        videoId: data.videoId,
        videoUrl: data.videoUrl,
        title: data.title,
        channelName: data.channelName,
        thumbnail: data.thumbnail,
        duration: data.duration,
        qualityLabel: data.qualityLabel,
        qualityOptions: data.qualityOptions || [],
        currentUrl: data.videoUrl,
      };

      setVideos(prev => [newVideo, ...prev]);
      setUrl('');
      inputRef.current?.focus();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = (id: string) => {
    setVideos(prev => prev.filter(v => v.id !== id));
  };

  const handleQualityChange = (videoId: string, qualityUrl: string) => {
    setVideos(prev => prev.map(v =>
      v.id === videoId ? { ...v, currentUrl: qualityUrl } : v
    ));
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.includes('youtube.com') || text.includes('youtu.be')) {
        setUrl(text.trim());
        setError('');
      }
    } catch {
      // clipboard not available
    }
  };

  return (
    <div className="yt-page">
      {/* Sticky input bar */}
      <div className="yt-input-bar">
        <form onSubmit={handleAdd} className="tt-form">
          <div className="tt-input-wrapper">
            <span className="tt-input-icon">▶</span>
            <input
              ref={inputRef}
              type="url"
              className="tt-input yt-input"
              placeholder="Enlace de YouTube (youtube.com/watch?v=... o youtu.be/...)..."
              value={url}
              onChange={(e) => { setUrl(e.target.value); setError(''); }}
              disabled={loading}
              aria-label="URL del video de YouTube"
            />
            {!url && (
              <button type="button" className="tt-paste-btn" onClick={handlePaste}>
                Pegar
              </button>
            )}
          </div>
          <button type="submit" className="yt-add-btn" disabled={loading || !url.trim()}>
            {loading
              ? <><span className="loader" style={{ borderTopColor: '#fff', width: 16, height: 16 }}></span>Cargando...</>
              : <>+ Agregar</>
            }
          </button>
        </form>

        {error && <p className="tt-error" role="alert">{error}</p>}

        <p className="tt-proxy-notice">
          🔒 Los videos se cargan a través de nuestros servidores — tu red del trabajo nunca ve que accedes a YouTube.
        </p>
      </div>

      {/* Feed */}
      {videos.length === 0 ? (
        <div className="tt-empty">
          <div className="tt-empty-icon">▶️</div>
          <h3>Tu lista está vacía</h3>
          <p>Pega el enlace de cualquier video de YouTube. Se reproducirá a través de nuestros servidores sin que tu red de trabajo lo detecte.</p>
          <div className="tt-tip">
            <strong>URLs compatibles:</strong><br />
            youtube.com/watch?v=... &nbsp;·&nbsp; youtu.be/...
          </div>
        </div>
      ) : (
        <div className="yt-feed">
          {videos.map((video) => (
            <div key={video.id} className="yt-card">
              <div className="tt-card-header">
                <div className="tt-card-meta">
                  <span className="yt-channel">{video.channelName}</span>
                  <p className="tt-title">{video.title}</p>
                  {video.duration > 0 && (
                    <span className="yt-duration">{formatDuration(video.duration)}</span>
                  )}
                </div>
                <button className="tt-remove-btn" onClick={() => handleRemove(video.id)} aria-label="Eliminar">✕</button>
              </div>

              {/* Quality selector */}
              {video.qualityOptions.length > 1 && (
                <div className="yt-quality-bar">
                  <span className="yt-quality-label">Calidad:</span>
                  <div className="yt-quality-options">
                    {video.qualityOptions.map((q, i) => (
                      <button
                        key={i}
                        className={`yt-quality-btn${video.currentUrl === q.url ? ' active' : ''}`}
                        onClick={() => handleQualityChange(video.id, q.url)}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Video player — no youtube.com request from browser */}
              <div className="yt-video-wrapper">
                <video
                  key={video.currentUrl}
                  className="yt-video"
                  controls
                  autoPlay
                  playsInline
                  poster={video.thumbnail}
                  preload="metadata"
                  // @ts-expect-error referrerPolicy no está en los tipos de React para video
                  referrerPolicy="no-referrer"
                >
                  <source src={video.currentUrl} type="video/mp4" />
                  Tu navegador no soporta la reproducción de video.
                </video>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
