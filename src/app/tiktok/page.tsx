'use client';

import { useState, useRef } from 'react';

interface TikTokVideo {
  id: string;
  videoId: string;
  videoUrl: string;   // already proxied through /api/proxy
  title: string;
  authorName: string;
  authorHandle: string;
  thumbnail: string;
  duration: number;
}

export default function TikTokPage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [videos, setVideos] = useState<TikTokVideo[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/tiktok', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Error al procesar el TikTok');

      if (videos.some(v => v.videoId === data.videoId)) {
        setError('Este video ya está en tu feed.');
        setLoading(false);
        return;
      }

      const newVideo: TikTokVideo = {
        id: crypto.randomUUID(),
        videoId: data.videoId,
        videoUrl: data.videoUrl,
        title: data.title,
        authorName: data.authorName,
        authorHandle: data.authorHandle,
        thumbnail: data.thumbnail,
        duration: data.duration,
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

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.includes('tiktok.com') || text.includes('vm.tiktok') || text.includes('vt.tiktok')) {
        setUrl(text.trim());
        setError('');
      }
    } catch {
      // clipboard not available
    }
  };

  return (
    <div className="tt-page">
      {/* Sticky input bar */}
      <div className="tt-input-bar">
        <form onSubmit={handleAdd} className="tt-form">
          <div className="tt-input-wrapper">
            <span className="tt-input-icon">🔗</span>
            <input
              ref={inputRef}
              type="url"
              className="tt-input"
              placeholder="Enlace de TikTok (tiktok.com o vm.tiktok.com)..."
              value={url}
              onChange={(e) => { setUrl(e.target.value); setError(''); }}
              disabled={loading}
              aria-label="URL del TikTok"
            />
            {!url && (
              <button type="button" className="tt-paste-btn" onClick={handlePaste}>
                Pegar
              </button>
            )}
          </div>
          <button type="submit" className="tt-add-btn" disabled={loading || !url.trim()}>
            {loading
              ? <><span className="loader" style={{ borderTopColor: '#fff', width: 16, height: 16 }}></span>Cargando...</>
              : <>+ Agregar</>
            }
          </button>
        </form>

        {error && (
          <p className="tt-error" role="alert">{error}</p>
        )}

        {/* Proxy notice */}
        <p className="tt-proxy-notice">
          🔒 Los videos se cargan a través de nuestros servidores — tu red de trabajo nunca ve que accedes a TikTok.
        </p>
      </div>

      {/* Feed */}
      {videos.length === 0 ? (
        <div className="tt-empty">
          <div className="tt-empty-icon">🎵</div>
          <h3>Tu feed está vacío</h3>
          <p>Pega el enlace de cualquier TikTok público. El video se descargará a través de nuestros servidores para que puedas verlo incluso con la red del trabajo.</p>
          <div className="tt-tip">
            <strong>URLs compatibles:</strong><br />
            tiktok.com/@usuario/video/... &nbsp;·&nbsp; vm.tiktok.com/... &nbsp;·&nbsp; vt.tiktok.com/...
          </div>
        </div>
      ) : (
        <div className="tt-feed">
          {videos.map((video) => (
            <div key={video.id} className="tt-card">
              <div className="tt-card-header">
                <div className="tt-card-meta">
                  {video.authorHandle && <span className="tt-author">@{video.authorHandle}</span>}
                  {video.title && <p className="tt-title">{video.title}</p>}
                </div>
                <button className="tt-remove-btn" onClick={() => handleRemove(video.id)} aria-label="Eliminar del feed">✕</button>
              </div>

              {/* Native video player — no tiktok.com request from browser */}
              <div className="tt-video-wrapper">
                <video
                  className="tt-video"
                  controls
                  autoPlay
                  loop
                  playsInline
                  poster={video.thumbnail}
                  preload="metadata"
                >
                  <source src={video.videoUrl} type="video/mp4" />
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
