import { ArrowDownToLine, ArrowLeftRight, FileImage, FolderOpen, Image, LockKeyhole, MonitorDown, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Downloads } from './components/downloads';
import { QueueRow } from './components/queue-row';
import type { QueueItem } from './components/queue-row';
import { MAX_QUEUE_BYTES } from './conversion/image-formats';
import { analyzeFile, formatGroups, getTargets } from './conversion/registry';
import { desktop } from './platform';

const MAX_QUEUE_COUNT = 40;
const MAX_RETAINED_OUTPUT_BYTES = 128 * 1024 * 1024;

function isReady(item: QueueItem): boolean {
  return item.state.status === 'ready' || item.state.status === 'failed';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'İşlem tamamlanamadı. Dosyayı yeniden seçin.';
}

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes('Files');
}

export function App() {
  const [showDownloads, setShowDownloads] = useState(!desktop && window.location.hash === '#indir');
  const [items, setItems] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState<'inspecting' | 'converting' | null>(null);
  const [message, setMessage] = useState('');
  const [isDragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const dragDepth = useRef(0);
  const nextId = useRef(0);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    function handleRoute() {
      setShowDownloads(window.location.hash === '#indir');
      main.current?.focus();
      window.scrollTo(0, 0);
    }
    function preventFileNavigation(event: globalThis.DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    }
    if (!desktop) window.addEventListener('hashchange', handleRoute);
    window.addEventListener('dragover', preventFileNavigation);
    window.addEventListener('drop', preventFileNavigation);
    return () => {
      window.removeEventListener('hashchange', handleRoute);
      window.removeEventListener('dragover', preventFileNavigation);
      window.removeEventListener('drop', preventFileNavigation);
    };
  }, []);

  function patchItem(id: string, patch: Partial<QueueItem>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  async function addFiles(files: File[]) {
    if (locked.current || !files.length) return;
    locked.current = true;
    setBusy('inspecting');
    const added: QueueItem[] = [];
    let bytes = items.reduce((total, item) => total + (item.state.status === 'unsupported' ? 0 : item.file.size), 0);
    for (const file of files) {
      if (items.length + added.length >= MAX_QUEUE_COUNT) break;
      if (bytes + file.size > MAX_QUEUE_BYTES) continue;
      bytes += file.size;
      added.push({
        id: String(++nextId.current), file, targets: [], removeBackground: false,
        options: { scale: 100, quality: 85 }, state: { status: 'inspecting' },
      });
    }
    setMessage(added.length < files.length ? 'Bazı dosyalar eklenemedi. Liste sınırı 40 dosya ve 256 MiB.' : '');
    setItems((current) => [...current, ...added]);
    try {
      for (const item of added) {
        try {
          const source = await analyzeFile(item.file);
          const targets = await getTargets(source.format);
          const [target] = targets;
          patchItem(item.id, {
            source, targets, target,
            state: target ? { status: 'ready' } : { status: 'unsupported', message: 'Bu ortam bu görsel için desteklenen bir hedef sunmuyor.' },
          });
        } catch (error) {
          patchItem(item.id, { state: { status: 'unsupported', message: errorMessage(error) } });
        }
      }
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function convertItems(requested: QueueItem[]) {
    if (locked.current || !requested.some(isReady)) return;
    locked.current = true;
    setBusy('converting');
    setMessage('');
    let retained = items.reduce((total, item) => total + (item.state.status === 'complete' ? item.state.output.size : 0), 0);
    try {
      for (const item of requested.filter(isReady)) {
        const { source, target } = item;
        if (!source || !target) continue;
        patchItem(item.id, { state: { status: 'running' } });
        try {
          const output = item.removeBackground
            ? await (await import('./conversion/background')).removeBackground(item.file, source.format, item.options)
            : await target.run(item.file, source.dimensions, item.options);
          if (retained + output.size > MAX_RETAINED_OUTPUT_BYTES) {
            throw new Error('Çıktılar için ayrılan bellek dolu. Tamamlanan dosyaları kaydedip listeden kaldırın.');
          }
          retained += output.size;
          patchItem(item.id, { state: { status: 'complete', output } });
        } catch (error) {
          patchItem(item.id, { state: { status: 'failed', message: errorMessage(error) } });
        }
      }
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  function handleDrop(event: DragEvent) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  }

  const readyCount = items.filter(isReady).length;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#icerik" onClick={(event) => { event.preventDefault(); main.current?.focus(); }}>İçeriğe geç</a>
      <header className="site-header">
        <div className="header-inner">
          {desktop ? <span className="brand"><Brand /></span> : <a className="brand" href="#donustur"><Brand /></a>}
          {!desktop && <nav aria-label="Ana menü">
            <a href="#indir" className="button secondary nav-download" aria-current={showDownloads ? 'page' : undefined}>
              <MonitorDown size={17} aria-hidden="true" /> <span>Masaüstü uygulaması</span>
            </a>
          </nav>}
        </div>
      </header>
      <main id="icerik" tabIndex={-1} ref={main} className="content">
        {showDownloads ? <Downloads /> : (
          <>
            <section className="hero" aria-labelledby="title">
              <h1 id="title">Görsellerinizi dönüştürün</h1>
              <p>PNG, JPEG, WebP ve HEIC görsellerini dönüştürün veya arka planı kaldırıp saydam PNG olarak kaydedin.</p>
            </section>
            <section aria-label="Dosya ekleme" className="upload-card">
              <div className={`drop-zone ${isDragging ? 'dragging' : ''}`}
                onDragEnter={(event) => {
                  if (hasFiles(event)) { event.preventDefault(); dragDepth.current++; setDragging(true); }
                }}
                onDragOver={(event) => {
                  if (hasFiles(event)) { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy'; }
                }}
                onDragLeave={() => {
                  dragDepth.current = Math.max(0, dragDepth.current - 1);
                  if (!dragDepth.current) setDragging(false);
                }}
                onDrop={handleDrop}>
                <div className="upload-icon"><Upload size={27} strokeWidth={1.8} aria-hidden="true" /></div>
                <h2>Dosyaları buraya bırakın</h2>
                <p>Birden fazla görseli aynı anda ekleyebilirsiniz.</p>
                <input ref={fileInput} type="file" multiple hidden onChange={(event) => {
                  const selected = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = '';
                  void addFiles(selected);
                }} />
                <button className="button primary pick" type="button" disabled={busy !== null}
                  onClick={() => fileInput.current?.click()} aria-describedby="upload-limit">
                  <FolderOpen size={18} aria-hidden="true" /> Dosya seç
                </button>
                <p id="upload-limit" className="small">Dosya başına en fazla 32 MiB</p>
              </div>
              <div className="formats">
                <div className="format-label"><Image size={17} aria-hidden="true" /> {formatGroups[0].label}</div>
                <div className="format-list" aria-label="Desteklenen kaynak biçimleri">
                  {formatGroups[0].formats.map((format) => <span className="format-pill" key={format.id}>{format.label}</span>)}
                </div>
              </div>
            </section>
            {message && <p className="queue-message" role="status">{message}</p>}
            <section className="queue" aria-labelledby="queue-title">
              <div className="queue-heading">
                <div><h2 id="queue-title">Dosyalar</h2><span className="count" aria-label={`${items.length} dosya`}>{items.length}</span></div>
                {items.length > 0 && (
                  <div className="queue-actions">
                    <button className="button quiet compact" type="button" disabled={busy !== null} onClick={() => { setItems([]); setMessage(''); }}>
                      <Trash2 size={16} aria-hidden="true" /> Tümünü temizle
                    </button>
                    <button className="button primary compact" type="button" disabled={busy !== null || !readyCount} onClick={() => void convertItems(items)}>
                      <RefreshCw size={16} aria-hidden="true" /> Tümünü dönüştür
                    </button>
                  </div>
                )}
              </div>
              <div className="sr-only" role="status">{busy === 'inspecting' ? 'Dosyalar inceleniyor.' : busy === 'converting' ? 'Dönüştürme başladı.' : ''}</div>
              {items.length ? (
                <ul className="queue-list">
                  {items.map((item) => <QueueRow key={item.id} item={item} busy={busy !== null}
                    onChange={(patch) => patchItem(item.id, { ...patch, state: { status: 'ready' } })}
                    onConvert={() => void convertItems([item])}
                    onRemove={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} />)}
                </ul>
              ) : (
                <div className="empty">
                  <FileImage size={28} strokeWidth={1.5} aria-hidden="true" />
                  <p>Henüz dosya eklenmedi</p>
                  <span>Başlamak için bir görsel seçin veya sürükleyip bırakın.</span>
                </div>
              )}
            </section>
            <aside className="privacy" aria-label="Dosya gizliliği">
              <span className="tile"><ShieldCheck size={20} aria-hidden="true" /></span>
              <div><strong>Dosyalarınız cihazınızda kalır</strong><p>Dönüştürme cihazınızda yapılır. Dosyalarınız ve işlem geçmişiniz gönderilmez.</p></div>
            </aside>
          </>
        )}
      </main>
      <footer className="site-footer">
        <div><LockKeyhole size={15} aria-hidden="true" /> Cihazda işleme</div>
        {!desktop && <a href="#indir"><ArrowDownToLine size={15} aria-hidden="true" /> Masaüstü sürümleri</a>}
      </footer>
    </div>
  );
}

function Brand() {
  return <><span className="brand-icon"><ArrowLeftRight size={19} strokeWidth={2.4} aria-hidden="true" /></span> Yerel Dönüştürücü</>;
}
