import { useEffect, useRef, useState } from 'react';
import { Camera, FileImage, Loader2, X } from 'lucide-react';
import { CameraCapture } from './camera-capture';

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
  const generation = useRef(0);

  useEffect(() => () => {
    generation.current++;
    readerRef.current?.abort();
  }, []);

  const selectFile = (file?: File) => {
    if (!file) return; // Cancelling the picker preserves any existing page.
    const current = ++generation.current;
    readerRef.current?.abort();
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
    reader.readAsDataURL(file);
  };

  const clear = () => {
    generation.current++;
    readerRef.current?.abort();
    readerRef.current = null;
    setReading(false); onBusyChange(false); setError('');
    onClear();
  };

  return (
    <div data-testid="homework-photo-input">
      {imageDataUrl ? (
        <div className="mb-3 overflow-hidden rounded-xl border border-[#c4d8c9] bg-[#eef5e9]">
          <img src={imageDataUrl} alt="Selected homework page" className="max-h-56 w-full bg-[#f3efe6] object-contain sm:max-h-72" data-testid="image-homework-preview" />
          <div className="flex items-center gap-3 px-3 py-1.5">
            <FileImage size={18} className="shrink-0 text-[#598d72]" />
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#315e5d]">{imageName}</span>
            <button type="button" onClick={clear} aria-label="Remove selected page photo" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#a66049] hover:bg-[#fbeee8]" data-testid="button-remove-image"><X size={18} /></button>
          </div>
        </div>
      ) : (
        <p className="mb-3 text-sm leading-relaxed text-[#647872]">A worksheet, a lesson page or a page from their book all work.</p>
      )}
      <div className="grid grid-cols-[1.4fr_1fr] gap-2.5">
        <button type="button" disabled={reading} onClick={() => { setError(''); setCameraOpen(true); }} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#e9b94f] px-3 py-3 text-sm font-bold text-[#173f43] shadow-[0_4px_0_#c8902d] transition active:translate-y-0.5 disabled:opacity-60" data-testid="button-take-photo">
          <Camera size={19} />{imageDataUrl ? 'Retake photo' : 'Take a photo'}
        </button>
        <button type="button" disabled={reading} onClick={() => galleryRef.current?.click()} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-dashed border-[#c4d8c9] bg-[#fbf8f1] px-3 py-3 text-sm font-bold text-[#47776c] hover:border-[#8ab599] hover:bg-[#edf5e9] disabled:opacity-60" data-testid="button-upload-photo">
          <FileImage size={18} />{imageDataUrl ? 'Change' : 'Upload'}
        </button>
      </div>
      <input type="file" ref={galleryRef} accept="image/jpeg,image/png,image/webp" className="hidden" data-testid="input-worksheet-upload" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; selectFile(file); }} />
      <input type="file" ref={nativeRef} accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" data-testid="input-worksheet-camera" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; selectFile(file); }} />
      {reading && <p role="status" className="mt-3 flex items-center gap-2 text-xs text-[#47776c]"><Loader2 size={14} className="animate-spin" />Preparing your photo…</p>}
      {error && <p role="alert" className="mt-3 text-xs font-semibold text-[#a66049]" data-testid="status-photo-error">{error}</p>}
      {cameraOpen && <CameraCapture
        onClose={() => setCameraOpen(false)}
        onPhoto={(file) => { setCameraOpen(false); selectFile(file); }}
        onNativeCamera={() => { setCameraOpen(false); nativeRef.current?.click(); }}
      />}
    </div>
  );
}

export const PHOTO_PRIVACY_NOTE = 'JPEG, PNG or WebP, up to 8 MB. The camera preview stays on your device. Your page is only sent for AI analysis when you press “Untangle homework”.';
