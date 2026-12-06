import { Check, Download, FileImage, LoaderCircle, RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Conversion, ConversionOptions, SourceInfo } from '../conversion/types';
import { png } from '../conversion/image-formats';
import { outputName } from '../conversion/registry';
import { desktop, saveOutput } from '../platform';

type JobState =
  | { status: 'inspecting' | 'ready' | 'running' }
  | { status: 'unsupported' | 'failed'; message: string }
  | { status: 'complete'; output: Blob };

export interface QueueItem {
  id: string;
  file: File;
  source?: SourceInfo;
  targets: readonly Conversion[];
  target?: Conversion;
  removeBackground: boolean;
  options: ConversionOptions;
  state: JobState;
}

interface Props {
  item: QueueItem;
  busy: boolean;
  onChange: (patch: Partial<Pick<QueueItem, 'target' | 'options' | 'removeBackground'>>) => void;
  onConvert: () => void;
  onRemove: () => void;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const unit = bytes < 1024 ** 2 ? 'KiB' : 'MiB';
  return `${new Intl.NumberFormat('tr', { maximumFractionDigits: 1 }).format(bytes / (unit === 'KiB' ? 1024 : 1024 ** 2))} ${unit}`;
}

export function QueueRow({ item, busy, onChange, onConvert, onRemove }: Props) {
  const [exportState, setExportState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [saveError, setSaveError] = useState('');
  const { id, file, source, targets, target, options, state, removeBackground } = item;
  const settingsDisabled = busy || exportState === 'saving';
  const preview = removeBackground && state.status === 'complete' ? state.output : undefined;
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    if (!preview) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(preview);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);

  async function exportFile() {
    if (state.status !== 'complete' || !target) return;
    setExportState('saving');
    setSaveError('');
    try {
      const format = removeBackground ? png : target.target;
      setExportState(await saveOutput(state.output, outputName(file.name, format, removeBackground), format) && desktop ? 'saved' : 'idle');
    } catch (error) {
      setExportState('idle');
      setSaveError(error instanceof Error ? error.message : 'Farklı bir konum seçerek yeniden deneyin.');
    }
  }

  return (
    <li className="queue-row">
      <div className="file-header">
        <span className="file-icon"><FileImage size={20} aria-hidden="true" /></span>
        <div className="file-title">
          <strong>{file.name}</strong>
          <span>{source ? `${source.format.label} · ${source.dimensions.width} × ${source.dimensions.height} px · ` : ''}{formatSize(file.size)}</span>
        </div>
        <button type="button" className="icon-button" disabled={settingsDisabled} aria-label={`${file.name} dosyasını kaldır`} onClick={onRemove}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {target && (
        <fieldset className="settings" disabled={settingsDisabled} aria-label={`${file.name} dönüşüm ayarları`}>
          <label htmlFor={`format-${id}`}>Hedef biçim
            {removeBackground ? (
              <select id={`format-${id}`} disabled value="png"><option value="png">Saydam PNG</option></select>
            ) : <select id={`format-${id}`} value={target.target.id} onChange={(event) => {
              setExportState('idle');
              onChange({ target: targets.find((candidate) => candidate.target.id === event.target.value) });
            }}>
              {targets.map((candidate) => <option key={candidate.target.id} value={candidate.target.id}>{candidate.target.label}</option>)}
            </select>}
          </label>
          <label htmlFor={`size-${id}`}>Boyut
            <select id={`size-${id}`} value={options.scale} onChange={(event) => {
              setExportState('idle');
              onChange({ options: { ...options, scale: Number(event.target.value) } });
            }}>
              {target.settings.scales.map((scale) => <option key={scale} value={scale}>{scale === 100 ? 'Orijinal (%100)' : `%${scale}`}</option>)}
            </select>
          </label>
          {!removeBackground && target.settings.quality && (
            <label htmlFor={`quality-${id}`}>Kalite · %{options.quality}
              <input id={`quality-${id}`} type="range" min="10" max="100" step="5" value={options.quality} onChange={(event) => {
                setExportState('idle');
                onChange({ options: { ...options, quality: Number(event.target.value) } });
              }} />
            </label>
          )}
          {!removeBackground && target.note && <p className="small settings-note">{target.note}</p>}
          <label className="background-option">
            <input type="checkbox" checked={removeBackground} onChange={(event) => {
              setExportState('idle');
              onChange({ removeBackground: event.currentTarget.checked });
            }} />
            Arka planı kaldır
          </label>
        </fieldset>
      )}
      {preview && previewUrl && (
        <figure className="cutout-preview">
          <img src={previewUrl} alt={`${file.name} arka planı kaldırılmış önizleme`} />
        </figure>
      )}
      <div className="row-footer">
        <p className={`job-status ${state.status}`} role="status">
          {state.status === 'inspecting' && 'Dosya inceleniyor…'}
          {state.status === 'ready' && 'Dönüştürmeye hazır'}
          {state.status === 'running' && <><LoaderCircle className="spin" size={16} aria-hidden="true" /> {removeBackground ? 'Arka plan kaldırılıyor…' : 'Dönüştürülüyor…'}</>}
          {state.status === 'complete' && <><Check size={16} aria-hidden="true" /> Tamamlandı · {formatSize(state.output.size)}</>}
          {state.status === 'unsupported' && state.message}
          {state.status === 'failed' && `Dönüşüm başarısız. ${state.message}`}
        </p>
        {state.status === 'complete' && (
          <button className="button secondary compact" type="button" disabled={exportState === 'saving'}
            onClick={() => void exportFile()} aria-label={`${file.name} çıktısını ${desktop ? 'kaydet' : 'indir'}`}>
            <Download size={16} aria-hidden="true" /> {exportState === 'saving' ? 'Kaydediliyor…' : desktop ? 'Kaydet' : 'İndir'}
          </button>
        )}
        {(state.status === 'ready' || state.status === 'failed') && (
          <button className="button quiet compact" type="button" disabled={busy}
            onClick={onConvert} aria-label={`${file.name} dosyasını ${state.status === 'failed' ? 'yeniden dene' : 'dönüştür'}`}>
            <RefreshCw size={15} aria-hidden="true" /> {state.status === 'failed' ? 'Yeniden dene' : 'Dönüştür'}
          </button>
        )}
      </div>
      {state.status === 'complete' && exportState === 'saved' && <p className="job-status complete" role="status">Dosya kaydedildi.</p>}
      {state.status === 'complete' && saveError && <p className="job-status failed" role="alert">Dosya kaydedilemedi. {saveError}</p>}
    </li>
  );
}
