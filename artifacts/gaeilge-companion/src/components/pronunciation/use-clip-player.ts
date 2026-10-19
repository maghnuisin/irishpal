import { useCallback, useEffect, useRef, useState } from 'react';
import { generatePronunciationAudio, type PronunciationAudio, type PronunciationAudioInput } from '@workspace/api-client-react';
import { describeApiError } from './lesson-store';

export type ClipStatus = 'idle' | 'loading' | 'playing' | 'blocked' | 'error';

function toUrl(base64: string, mime: string) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

export function clipKey(kind: string, index?: number) {
  return index === undefined ? kind : `${kind}-${index}`;
}

/** One-clip-at-a-time HTMLAudioElement player with an in-memory clip cache. */
export function useClipPlayer(onExpired: () => void) {
  return useAudioClips<PronunciationAudioInput>((req, signal) => generatePronunciationAudio(req, { signal }), onExpired);
}

/** Shared player for lessons and complete phrases, with the same cancellation and media lifecycle. */
export function useAudioClips<T>(load: (request: T, signal: AbortSignal) => Promise<PronunciationAudio>, onExpired?: () => void) {
  const loaderRef = useRef(load);
  loaderRef.current = load;
  const expiredRef = useRef(onExpired);
  expiredRef.current = onExpired;

  const cache = useRef(new Map<string, string>());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const token = useRef(0);
  const [active, setActive] = useState<{ key: string; status: ClipStatus } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [played, setPlayed] = useState<Record<string, true>>({});
  const [blockedUrl, setBlockedUrl] = useState<string | null>(null);

  const teardown = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.onplaying = null; a.onended = null; a.onerror = null; a.onpause = null;
      a.pause();
      a.removeAttribute('src');
      a.load();
    }
    requestRef.current?.abort();
    requestRef.current = null;
  }, []);

  const attachAudio = useCallback((element: HTMLAudioElement | null) => {
    if (audioRef.current && audioRef.current !== element) {
      token.current++;
      teardown();
    }
    audioRef.current = element;
  }, [teardown]);

  useEffect(() => {
    const urls = cache.current;
    return () => {
      token.current++;
      teardown();
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, [teardown]);

  const fail = (key: string, message: string) => {
    setActive(null);
    setErrors((e) => ({ ...e, [key]: message }));
  };

  const stop = useCallback(() => {
    token.current++;
    teardown();
    setBlockedUrl(null);
    setActive(null);
  }, [teardown]);

  const play = useCallback(async (key: string, req: T) => {
    const my = ++token.current;
    teardown();
    setBlockedUrl(null);
    setErrors((e) => { const n = { ...e }; delete n[key]; return n; });
    let url = cache.current.get(key);
    if (!url) {
      setActive({ key, status: 'loading' });
      try {
        const controller = new AbortController();
        requestRef.current = controller;
        const res = await loaderRef.current(req, controller.signal);
        if (my !== token.current) return;
        requestRef.current = null;
        url = toUrl(res.audioBase64, res.mimeType);
        if (cache.current.size >= 24) {
          const first = cache.current.keys().next().value!;
          URL.revokeObjectURL(cache.current.get(first)!);
          cache.current.delete(first);
        }
        cache.current.set(key, url);
      } catch (err) {
        if (my !== token.current) return;
        const info = describeApiError(err, 'We could not make that clip just now. Please try again.');
        if (info.status === 404 && expiredRef.current) { setActive(null); expiredRef.current(); return; }
        fail(key, info.message);
        return;
      }
    }
    if (my !== token.current) return;
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = url;
    audio.onplaying = () => {
      if (token.current !== my) return;
      setActive({ key, status: 'playing' });
      setPlayed((p) => ({ ...p, [key]: true }));
    };
    audio.onended = () => {
      if (token.current !== my) return;
      setBlockedUrl(null);
      setActive(null);
    };
    audio.onpause = () => {
      if (token.current !== my || audio.ended) return;
      setActive({ key, status: 'blocked' });
      setBlockedUrl(url!);
    };
    audio.onerror = () => {
      if (token.current !== my) return;
      fail(key, 'Your browser could not play that clip. Try again.');
    };
    setActive({ key, status: 'loading' });
    try {
      await audio.play();
    } catch (err) {
      if (my !== token.current) return;
      const name = (err as { name?: string })?.name;
      if (name === 'AbortError') return;
      if (name === 'NotAllowedError') { setActive({ key, status: 'blocked' }); setBlockedUrl(url); return; }
      fail(key, 'Your browser could not play that clip. Try again.');
    }
  }, [teardown]);

  const statusOf = (key: string): ClipStatus =>
    errors[key] ? 'error' : active?.key === key ? active.status : 'idle';

  return { play, stop, statusOf, errors, played, attachAudio, blockedUrl, blockedKey: active?.status === 'blocked' ? active.key : null };
}

export type ClipPlayer = ReturnType<typeof useClipPlayer>;
