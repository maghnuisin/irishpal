import type { Request, Response } from "express";

/** Keep provider work cancellable without treating normal request-body completion as disconnect. */
export function requestCancellation(req: Request, res: Response, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Request timed out")), timeoutMs);
  timer.unref();
  const disconnect = () => { if (!res.writableEnded) controller.abort(); };
  res.once("close", disconnect);
  req.once("aborted", disconnect);
  if (req.aborted || res.destroyed) controller.abort();
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer);
      res.removeListener("close", disconnect);
      req.removeListener("aborted", disconnect);
    },
  };
}
