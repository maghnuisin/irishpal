import { useCallback, useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Camera, ExternalLink, ImagePlus, Loader2, RotateCcw, Check, X } from 'lucide-react';
import { Dialog, DialogPortal, DialogOverlay, DialogTitle, DialogDescription } from '@/components/ui/dialog';

type Phase = 'loading' | 'ready' | 'captured' | 'error';
type ErrorKind = 'denied' | 'nodevice' | 'unsupported' | 'busy' | 'capture' | 'unknown';

const MAX_EDGE = 2400;
const MAX_BYTES = 8 * 1024 * 1024;

const ERROR_COPY: Record<ErrorKind, { title: string; body: string }> = {
  denied: {
    title: 'Camera permission was not given',
    body: 'Your browser blocked the camera. Allow camera access in the address bar or settings, then tap Retry. Or use your phone camera instead.',
  },
  nodevice: {
    title: 'No camera found',
    body: 'We could not find a camera on this device. You can choose a photo you already took instead.',
  },
  unsupported: {
    title: 'In-app camera not available here',
    body: 'This browser or page does not allow live camera access. Try your phone camera, or open the app in its own tab.',
  },
  busy: {
    title: 'Camera is busy or blocked',
    body: 'Another app may be using the camera, or this page is not allowed to use it. Close other camera apps and Retry, or open in a new tab.',
  },
  unknown: {
    title: 'Camera could not start',
    body: 'Something went wrong starting the camera. Tap Retry, or use your phone camera instead.',
  },
  capture: {
    title: 'We could not capture that photo',
    body: 'Try again, holding the page steady in good light. You can also use your phone camera instead.',
  },
};

function classifyError(err: unknown): ErrorKind {
  const name = (err as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'denied';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'nodevice';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError' || name === 'SecurityError') return 'busy';
  if (name === 'TypeError') return 'unsupported';
  return 'unknown';
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', quality));
}

async function captureFrame(video: HTMLVideoElement): Promise<File> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const scale = Math.min(1, MAX_EDGE / Math.max(vw, vh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  let blob: Blob | null = null;
  for (const q of [0.88, 0.78, 0.66, 0.5]) {
    blob = await canvasToBlob(canvas, q);
    if (blob && blob.size < MAX_BYTES) break;
  }
  if (!blob || blob.size === 0 || blob.size >= MAX_BYTES) throw new Error('Photo could not be captured');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return new File([blob], `homework-${stamp}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
}

export function CameraCapture({
  onPhoto,
  onClose,
  onNativeCamera,
}: {
  onPhoto: (file: File) => void;
  onClose: () => void;
  onNativeCamera: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const [phase, setPhase] = useState<Phase>('loading');
  const [errorKind, setErrorKind] = useState<ErrorKind>('unknown');
  const [videoReady, setVideoReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captured, setCaptured] = useState<{ file: File; url: string } | null>(null);

  const stop = useCallback(() => {
    requestIdRef.current += 1; // invalidate any in-flight request
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setVideoReady(false);
  }, []);

  const start = useCallback(async () => {
    stop();
    const id = requestIdRef.current;
    setPhase('loading');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setErrorKind('unsupported');
      setPhase('error');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorKind('unsupported');
      setPhase('error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
      });
      if (!mountedRef.current || id !== requestIdRef.current || document.hidden) {
        stopStream(stream);
        return;
      }
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) {
        stopStream(stream);
        throw new Error('Preview unavailable');
      }
      v.srcObject = stream;
      await v.play();
      if (!mountedRef.current || id !== requestIdRef.current || document.hidden) {
        stopStream(stream);
        return;
      }
      setPhase('ready');
    } catch (err) {
      if (!mountedRef.current || id !== requestIdRef.current) return;
      stop();
      setErrorKind(classifyError(err));
      setPhase('error');
    }
  }, [stop]);

  // Mount: start; unmount: stop everything.
  useEffect(() => {
    mountedRef.current = true;
    void start();
    return () => {
      mountedRef.current = false;
      stop();
    };
  }, [start, stop]);

  // Stop when page hidden; restart on return if still live.
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (phaseRef.current === 'loading' || phaseRef.current === 'ready') {
          stop();
          setPhase('loading');
        }
      } else if (phaseRef.current === 'loading' && !streamRef.current) {
        void start();
      }
    };
    const onHide = () => stop();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, [start, stop]);

  // Revoke preview URLs.
  useEffect(() => () => { if (captured) URL.revokeObjectURL(captured.url); }, [captured]);

  const checkDims = () => {
    const v = videoRef.current;
    setVideoReady(!!v && v.videoWidth > 0 && v.videoHeight > 0);
  };

  const shoot = async () => {
    const v = videoRef.current;
    if (!v || !videoReady || capturing) return;
    setCapturing(true);
    const id = requestIdRef.current;
    try {
      const file = await captureFrame(v);
      if (!mountedRef.current || id !== requestIdRef.current) return;
      stop();
      setCaptured({ file, url: URL.createObjectURL(file) });
      setPhase('captured');
    } catch {
      if (!mountedRef.current || id !== requestIdRef.current) return;
      setErrorKind('capture');
      stop();
      setPhase('error');
    } finally {
      if (mountedRef.current) setCapturing(false);
    }
  };

  const retake = () => {
    setCaptured(null);
    void start();
  };

  const usePhoto = () => {
    if (!captured) return;
    stop();
    onPhoto(captured.file);
  };

  const close = () => {
    stop();
    onClose();
  };

  const native = () => {
    stop();
    onNativeCamera();
  };

  const isEmbedded = (() => {
    try { return window.self !== window.top; } catch { return true; }
  })();

  const btnBase =
    'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e9b94f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f2c2f] disabled:opacity-50';

  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogPortal>
        <DialogOverlay className="bg-[#0b2023]/85 backdrop-blur-sm" />
        <DialogPrimitive.Content
          data-testid="dialog-camera"
          className="fixed inset-0 z-50 flex flex-col bg-[#0f2c2f] text-[#fbf5ea] outline-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[92vh] sm:w-[min(640px,94vw)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:border-[#28474a] sm:shadow-2xl"
        >
          <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#e9b94f]">Grianghraf / photo</p>
              <DialogTitle className="font-display mt-1 text-xl font-semibold text-[#fbf5ea]">
                {phase === 'captured' ? 'Can you read it clearly?' : 'Photograph the page'}
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-relaxed text-[#b9c7c2]">
                The live preview stays on this device. The photo is only sent when you submit the homework.
              </DialogDescription>
            </div>
            <DialogPrimitive.Close
              onClick={(e) => { e.preventDefault(); close(); }}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#1d3f42] text-[#fbf5ea] transition hover:bg-[#28525a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e9b94f]"
              data-testid="button-camera-close"
            >
              <X size={20} />
              <span className="sr-only">Close camera</span>
            </DialogPrimitive.Close>
          </header>

          <div className="relative mx-3 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#081a1c] sm:mx-5 sm:aspect-[4/3] sm:flex-none">
            <video
              ref={videoRef}
              data-testid="video-camera-preview"
              playsInline
              muted
              autoPlay
              onLoadedMetadata={checkDims}
              onLoadedData={checkDims}
              onResize={checkDims}
              onPlaying={checkDims}
              aria-label="Live camera preview"
              className={`h-full w-full object-contain ${phase === 'ready' ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
            />

            {phase === 'ready' && videoReady && (
              <div aria-hidden className="pointer-events-none absolute inset-6 sm:inset-10">
                {['left-0 top-0 border-l-2 border-t-2 rounded-tl-lg', 'right-0 top-0 border-r-2 border-t-2 rounded-tr-lg', 'left-0 bottom-0 border-l-2 border-b-2 rounded-bl-lg', 'right-0 bottom-0 border-r-2 border-b-2 rounded-br-lg'].map((c) => (
                  <span key={c} className={`absolute h-8 w-8 border-[#e9b94f] ${c}`} />
                ))}
                <p className="absolute inset-x-0 bottom-3 text-center text-xs font-semibold text-[#fbf5ea]/90 drop-shadow">
                  Fit the whole page inside the corners
                </p>
              </div>
            )}

            {(phase === 'loading' || (phase === 'ready' && !videoReady)) && (
              <div role="status" className="absolute inset-0 grid place-items-center">
                <div className="flex flex-col items-center gap-3 text-sm text-[#b9c7c2]">
                  <Loader2 className="animate-spin text-[#e9b94f]" size={28} />
                  Starting the camera…
                </div>
              </div>
            )}

            {phase === 'captured' && captured && (
              <img
                src={captured.url}
                alt="Captured homework page"
                data-testid="image-camera-captured"
                className="absolute inset-0 h-full w-full object-contain rise-in"
              />
            )}

            {phase === 'error' && (
              <div
                role="alert"
                data-testid="status-camera-error"
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-y-auto p-6 text-center"
              >
                <Camera size={28} className="text-[#e9a089]" />
                <p className="font-display text-lg font-semibold">{ERROR_COPY[errorKind].title}</p>
                <p className="max-w-sm text-sm leading-relaxed text-[#b9c7c2]">{ERROR_COPY[errorKind].body}</p>
              </div>
            )}
          </div>

          <footer className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            {(phase === 'loading' || phase === 'ready') && (
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={native} aria-label="Use phone camera instead" data-testid="button-camera-native" className={`${btnBase} px-3 text-[#b9c7c2] hover:text-[#fbf5ea]`}>
                  <ImagePlus size={18} /> <span className="hidden min-[400px]:inline">Phone camera</span>
                </button>
                <button
                  type="button"
                  onClick={shoot}
                  disabled={phase !== 'ready' || !videoReady || capturing}
                  data-testid="button-camera-shutter"
                  aria-label="Take photo"
                  className="grid h-[72px] w-[72px] place-items-center rounded-full border-4 border-[#fbf5ea] transition active:scale-95 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e9b94f] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0f2c2f]"
                >
                  <span className="h-[54px] w-[54px] rounded-full bg-[#e9b94f]" />
                </button>
                <span className="w-[48px] min-[400px]:w-[132px]" aria-hidden />
              </div>
            )}

            {phase === 'captured' && (
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={retake} data-testid="button-camera-retake" className={`${btnBase} bg-[#1d3f42] hover:bg-[#28525a]`}>
                  <RotateCcw size={18} /> Retake
                </button>
                <button type="button" onClick={usePhoto} data-testid="button-camera-use-photo" className={`${btnBase} bg-[#e9b94f] text-[#173f43] shadow-[0_4px_0_#b88a2a] hover:-translate-y-0.5`}>
                  <Check size={18} /> Use this photo
                </button>
              </div>
            )}

            {phase === 'error' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => void start()} data-testid="button-camera-retry" className={`${btnBase} bg-[#1d3f42] hover:bg-[#28525a]`}>
                    <RotateCcw size={18} /> Retry
                  </button>
                  <button type="button" onClick={native} data-testid="button-camera-native" className={`${btnBase} bg-[#e9b94f] text-[#173f43] hover:-translate-y-0.5`}>
                    <ImagePlus size={18} /> Phone camera
                  </button>
                </div>
                {(isEmbedded || errorKind === 'busy' || errorKind === 'unsupported' || errorKind === 'denied') && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="link-camera-new-tab"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 text-sm font-semibold text-[#b9c7c2] underline-offset-4 hover:text-[#fbf5ea] hover:underline"
                  >
                    <ExternalLink size={16} /> Open in a new tab
                  </a>
                )}
              </div>
            )}
          </footer>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

export default CameraCapture;
