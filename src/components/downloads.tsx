import { ChevronLeft, Download, Laptop, Monitor } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ReleaseInfo {
  version: string;
  windows: string;
  macos: string;
}

function readRelease(value: unknown): ReleaseInfo {
  if (typeof value !== 'object' || value === null || !('version' in value)
    || !('windows' in value) || !('macos' in value)
    || typeof value.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(value.version)
    || typeof value.windows !== 'string' || typeof value.macos !== 'string') throw new Error();
  const links = [new URL(value.windows), new URL(value.macos)];
  if (links.some((link) => link.origin !== 'https://github.com')) throw new Error();
  return { version: value.version, windows: value.windows, macos: value.macos };
}

type ReleaseState = { status: 'loading' | 'unavailable' } | { status: 'ready'; release: ReleaseInfo };

export function Downloads() {
  const [state, setState] = useState<ReleaseState>({ status: 'loading' });
  const platform = navigator.userAgent;
  const preferred = /Windows/i.test(platform) ? 'windows'
    : /Macintosh/i.test(platform) && navigator.maxTouchPoints < 2 ? 'macos' : null;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        // GitHub Pages caches unchanged URLs across deployments.
        const minute = Math.floor(Date.now() / 60_000);
        const response = await fetch(`${import.meta.env.BASE_URL}release.json?minute=${minute}`, { signal: controller.signal, cache: 'no-cache' });
        if (!response.ok) throw new Error();
        setState({ status: 'ready', release: readRelease(await response.json()) });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'unavailable' });
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  const platforms = [
    { id: 'windows', name: 'Windows', system: 'Windows 10 veya 11 · x64', extension: 'EXE', icon: Monitor,
      install: 'Kurulum dosyasını açın ve ekrandaki adımları izleyin. Uygulamayı Başlat menüsünden açabilirsiniz.' },
    { id: 'macos', name: 'macOS', system: 'macOS 13.3 veya üzeri · Apple Silicon ve Intel', extension: 'DMG', icon: Laptop,
      install: 'DMG dosyasını açın, Yerel Dönüştürücü’yü Uygulamalar klasörüne sürükleyin ve oradan başlatın.' },
  ] as const;
  const sorted = preferred === 'macos' ? [...platforms].reverse() : platforms;

  return (
    <>
      <a className="back-link" href="#donustur"><ChevronLeft size={17} aria-hidden="true" /> Dönüştürücü</a>
      <section className="hero download-hero" aria-labelledby="download-title">
        <h1 id="download-title">Masaüstü uygulaması</h1>
        <p>Görsellerinizi Windows ve macOS’ta cihazınızda dönüştürün.</p>
      </section>
      <div className="release-status" role="status">
        {state.status === 'loading' && 'Sürüm bilgisi alınıyor…'}
        {state.status === 'unavailable' && 'Yayımlanmış kurulum dosyası şu anda erişilebilir değil.'}
        {state.status === 'ready' && `Güncel sürüm · ${state.release.version}`}
      </div>
      <div className="platform-grid">
        {sorted.map(({ id, name, system, extension, icon: Icon, install }) => (
          <section key={id} className={`platform-card ${preferred === id ? 'preferred' : ''}`}>
            <div className="platform-heading">
              <span className="tile"><Icon size={23} aria-hidden="true" /></span>
              {preferred === id && <span className="format-pill">Bu cihaz için</span>}
            </div>
            <h2>{name}</h2><p>{system}</p>
            {state.status === 'ready' && (
              <a className={`button ${preferred === id ? 'primary' : 'secondary'}`} href={state.release[id]}>
                <Download size={17} aria-hidden="true" /> {name} için indir ({extension})
              </a>
            )}
            <h3>Kurulum</h3><p>{install}</p>
            {id === 'macos' && <p className="small">Sertifikasız paketlerde macOS ilk açılışta güvenlik uyarısı gösterebilir.</p>}
            {id === 'windows' && <p className="small">Kurulum, gerekiyorsa Microsoft WebView2’yi yükler.</p>}
          </section>
        ))}
      </div>
    </>
  );
}
