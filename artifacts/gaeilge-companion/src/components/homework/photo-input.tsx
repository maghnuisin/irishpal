import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, FileImage, Loader2, X } from 'lucide-react';
import { CameraCapture } from './camera-capture';
import { preparePhoto } from './prepare-photo';

type Props = {
  imageDataUrl: string;
  imageName: string;
  onSelect: (image: { dataUrl: string; name: string }) => void;
  onClear: () => void;
  onBusyChange: (busy: boolean) => void;
};

export function HomeworkPhotoInput({ imageDataUrl, imageName, onSelect, onClear, onBusyChange }: Props) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const galleryRef = useRef<HTMLInputElement>(null);
  const nativeRef = useRef<HTMLInputElement>(null);
  const readerRef = useRef<FileReader | null>(null);
  const preparationRef = useRef<AbortController | null>(null);
  const generation = useRef(0);

  useEffect(() => () => {
    generation.current++;
    readerRef.current?.abort();
    preparationRef.current?.abort();
  }, []);

  const selectFile = async (file?: File) => {
    if (!file) return; // Cancelling the picker preserves any existing page.
    const current = ++generation.current;
    readerRef.current?.abort();
    preparationRef.current?.abort();
    setReading(false); onBusyChange(false);
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024 || file.size === 0) {
      setError('Choose a non-empty image no larger than 8 MB.');
      return;
    }
    const reader = new FileReader();
    readerRef.current = reader;
    setReading(true); onBusyChange(true);
    const preparation = new AbortController();
    preparationRef.current = preparation;
    reader.onload = () => {
      if (generation.current !== current) return;
      if (typeof reader.result === 'string') onSelect({ dataUrl: reader.result, name: file.name });
      else setError('We could not read that photo. Please take or choose it again.');
    };
    reader.onerror = () => {
      if (generation.current === current) setError('We could not read that photo. Please take or choose it again.');
    };
    reader.onloadend = () => {
      if (generation.current !== current) return;
      readerRef.current = null;
      setReading(false); onBusyChange(false);
    };
    try {
      const prepared = await preparePhoto(file, preparation.signal);
      if (generation.current !== current) return;
      preparationRef.current = null;
      reader.readAsDataURL(prepared);
    } catch {
      if (generation.current !== current) return;
      readerRef.current = null;
      preparationRef.current = null;
      setError('We could not read that photo. Please take or choose it again.');
      setReading(false); onBusyChange(false);
    }
  };

  const clear = () => {
    generation.current++;
    readerRef.current?.abort();
    preparationRef.current?.abort();
    readerRef.current = null;
    setReading(false); onBusyChange(false); setError('');
    onClear();
  };

  return (
    <div data-testid="homework-photo-input">
      {imageDataUrl ? (
        <div className="ip-fade overflow-hidden rounded-2xl bg-[var(--ip-surface-2)]">
          <div className="relative">
            <img src={imageDataUrl} alt="Selected homework page" className="max-h-72 w-full object-contain sm:max-h-80" data-testid="image-homework-preview" />
            <button type="button" onClick={clear} aria-label="Remove selected page photo" className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ip-ink)]/70 text-white backdrop-blur transition hover:bg-[var(--ip-ink)] active:scale-95" data-testid="button-remove-image"><X size={18} /></button>
          </div>
          <div className="flex items-center gap-2 px-4 py-3">
            <CheckCircle2 size={17} className="shrink-0 text-[var(--ip-green)]" />
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--ip-ink)]">{imageName || 'Homework page'}</span>
            <button type="button" disabled={reading} onClick={() => { setError(''); setCameraOpen(true); }} className="ip-ghost-btn !px-2 !text-[13px]" data-testid="button-take-photo"><Camera size={15} />Retake</button>
            <button type="button" disabled={reading} onClick={() => galleryRef.current?.click()} className="ip-ghost-btn !px-2 !text-[13px]" data-testid="button-upload-photo"><FileImage size={15} />Change</button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <button type="button" disabled={reading} onClick={() => { setError(''); setCameraOpen(true); }} className="ip-dropzone" data-testid="button-take-photo">
            <span className="ip-dropzone-icon">{reading ? <Loader2 size={26} className="animate-spin" /> : <Camera size={26} />}</span>
            <span className="text-[17px] font-bold text-[var(--ip-ink)]">Take a photo of the page</span>
            <span className="text-[13px] text-[var(--ip-muted)]">Worksheet, lesson page or textbook</span>
          </button>
          <button type="button" disabled={reading} onClick={() => galleryRef.current?.click()} className="ip-ghost-btn mx-auto" data-testid="button-upload-photo"><FileImage size={16} />Upload from your photos</button>
        </div>
      )}
      <input type="file" ref={galleryRef} accept="image/jpeg,image/png,image/webp" className="hidden" data-testid="input-worksheet-upload" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; selectFile(file); }} />
      <input type="file" ref={nativeRef} accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" data-testid="input-worksheet-camera" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; selectFile(file); }} />
      {reading && <p role="status" className="mt-3 flex items-center justify-center gap-2 text-[13px] text-[var(--ip-green-deep)]"><Loader2 size={14} className="animate-spin" />Preparing your photo…</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-[var(--ip-error-soft)] px-3 py-2 text-[13px] font-semibold text-[var(--ip-error)]" data-testid="status-photo-error">{error}</p>}
      {cameraOpen && <CameraCapture
        onClose={() => setCameraOpen(false)}
        onPhoto={(file) => { setCameraOpen(false); selectFile(file); }}
        onNativeCamera={() => { setCameraOpen(false); nativeRef.current?.click(); }}
      />}
    </div>
  );
}

export const PHOTO_PRIVACY_NOTE = 'JPEG, PNG or WebP, up to 8 MB. The camera preview stays on your device. Your page is only sent for AI analysis when you press “Untangle homework”.';
