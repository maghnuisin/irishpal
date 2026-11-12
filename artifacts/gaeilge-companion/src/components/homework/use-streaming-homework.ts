import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { HomeworkAnalysisInput } from '@workspace/api-client-react';
import { streamHomework, type EarlyGuidance } from '@/lib/homework-stream';

export function useStreamingHomework(onError: (error: Error) => void) {
  const controller = useRef<AbortController | null>(null);
  const [guidance, setGuidance] = useState<EarlyGuidance | null>(null);
  useEffect(() => () => { controller.current?.abort(); }, []);
  const mutation = useMutation({
    retry: false,
    mutationFn: async ({ data }: { data: HomeworkAnalysisInput }) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setGuidance(null);
      // API is a separate artifact mounted at /api on the shared origin.
      return streamHomework('/api/homework/analyse', data, current.signal, (next) => {
        if (!current.signal.aborted) setGuidance(next);
      });
    },
    onError,
  });
  return { ...mutation, guidance, cancel: () => controller.current?.abort() };
}
