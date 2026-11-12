import { isIP } from "node:net";
import type { RequestHandler, Response } from "express";

export function limited(res: Response, seconds: number, message: string): void {
  const retryAfter = Math.max(1, Math.ceil(seconds));
  res.setHeader("Retry-After", String(retryAfter));
  res.setHeader("Cache-Control", "no-store");
  res.status(429).json({ error: message, retryAfterSeconds: retryAfter });
}

// Group IPv6 privacy addresses by /64; normalise IPv4-mapped IPv6 too.
export function clientKey(ip: string): string {
  if (isIP(ip) !== 6) return ip;
  const canonical = new URL(`http://[${ip.split("%")[0]}]/`).hostname.slice(1, -1);
  const [left, right = ""] = canonical.split("::");
  const head = left ? left.split(":") : [];
  const tail = right ? right.split(":") : [];
  const parts = canonical.includes("::")
    ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail]
    : head;
  const words = parts.map((part) => Number.parseInt(part, 16));
  if (words.slice(0, 5).every((part) => part === 0) && words[5] === 0xffff) {
    return `${words[6] >> 8}.${words[6] & 255}.${words[7] >> 8}.${words[7] & 255}`;
  }
  return `${words.slice(0, 4).map((part) => part.toString(16)).join(":")}::/64`;
}

/** Fixed windows, bounded memory, no eviction of live clients to bypass a quota. */
export class RequestBudget {
  private entries = new Map<string, { count: number; expires: number }>();
  private nextPrune = 0;
  private maximum: number;
  private windowMs: number;
  private maximumClients: number;
  constructor(
    maximum: number,
    windowMs = 60_000,
    maximumClients = 10_000,
  ) {
    this.maximum = maximum;
    this.windowMs = windowMs;
    this.maximumClients = maximumClients;
  }

  take(key: string, now = Date.now()): number {
    if (now >= this.nextPrune) {
      for (const [client, entry] of this.entries) {
        if (entry.expires <= now) this.entries.delete(client);
      }
      this.nextPrune = now + Math.min(this.windowMs, 60_000);
    }
    let entry = this.entries.get(key);
    if (entry && entry.expires <= now) {
      this.entries.delete(key);
      entry = undefined;
    }
    if (!entry) {
      if (this.entries.size >= this.maximumClients) return Math.ceil(this.windowMs / 1000);
      entry = { count: 0, expires: now + this.windowMs };
      this.entries.set(key, entry);
    }
    if (entry.count >= this.maximum) return Math.max(1, Math.ceil((entry.expires - now) / 1000));
    entry.count++;
    return 0;
  }
}

export class WorkCapacity {
  private active = 0;
  private maximum: number;
  constructor(maximum: number) { this.maximum = maximum; }
  acquire(): (() => void) | undefined {
    if (this.active >= this.maximum) return undefined;
    this.active++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active--;
    };
  }
}

export function createAiUsageLimits(): RequestHandler {
  const homework = new RequestBudget(6);
  const pronunciation = new RequestBudget(30);
  const words = new RequestBudget(60);
  return (req, res, next) => {
    if (req.method !== "POST") { next(); return; }
    // Match Express's case-insensitive and optional trailing slash routing.
    const path = req.path.toLowerCase().replace(/\/+$/, "");
    const budget = path === "/homework/analyse" ? homework
      : ["/pronunciation/lesson", "/pronunciation/audio", "/pronunciation/phrase"].includes(path) ? pronunciation
      : path === "/irish/word" ? words : undefined;
    if (budget) {
      const seconds = budget.take(clientKey(req.ip ?? req.socket.remoteAddress ?? "unknown"));
      if (seconds) {
        limited(res, seconds, "Please pause for a moment before trying again. Your homework has not been changed.");
        return;
      }
    }
    next();
  };
}
