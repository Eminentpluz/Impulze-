import { HealthTracker } from "./health.ts";

export interface Meta {
  source: string;
  fetchedAt: number;
  cached: boolean;
  /** true when the live request failed and an older cached value is being served */
  stale: boolean;
  latencyMs: number;
}
export interface Result<T> {
  data: T;
  meta: Meta;
}

export class ProviderError extends Error {
  readonly source: string;
  readonly status: number | null;
  readonly retryable: boolean;
  constructor(source: string, message: string, status: number | null, retryable: boolean) {
    super(`[${source}] ${message}`);
    this.name = "ProviderError";
    this.source = source;
    this.status = status;
    this.retryable = retryable;
  }
}

export interface HttpClientOptions {
  source: string;
  baseUrl: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
  backoffMs?: number;
  /** minimum spacing between outbound requests (client-side rate limit) */
  minIntervalMs?: number;
  cacheTtlMs?: number;
  /** how long an expired entry may still be served when the provider is failing */
  staleTtlMs?: number;
  /** Next.js shared Data Cache TTL for server-side provider GET requests. */
  nextRevalidateSeconds?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  health?: HealthTracker;
}

export interface RequestOptions<T> {
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  ttlMs?: number;
  /** must throw if the payload is not the expected shape */
  validate: (json: unknown) => T;
}

export function createHttpClient(opts: HttpClientOptions) {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const retries = opts.retries ?? 2;
  const backoffMs = opts.backoffMs ?? 300;
  const minIntervalMs = opts.minIntervalMs ?? 0;
  const defaultTtl = opts.cacheTtlMs ?? 15_000;
  const staleTtl = opts.staleTtlMs ?? 5 * 60_000;
  const doFetch = opts.fetchImpl ?? fetch;
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const health = opts.health ?? new HealthTracker(opts.source, now);

  const cache = new Map<string, { value: unknown; at: number }>();
  const inflight = new Map<string, Promise<Result<unknown>>>();
  let lastSlot = Number.NEGATIVE_INFINITY;

  async function throttle(): Promise<void> {
    if (!minIntervalMs) return;
    const slot = Math.max(now(), lastSlot + minIntervalMs);
    lastSlot = slot;
    const wait = slot - now();
    if (wait > 0) await sleep(wait);
  }

  function buildUrl(path: string, query?: RequestOptions<unknown>["query"]): string {
    const url = new URL(opts.baseUrl.replace(/\/$/, "") + path);
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
    return url.toString();
  }

  async function attemptLoop(url: string, method: "GET" | "POST", body: unknown): Promise<unknown> {
    let lastErr: ProviderError | null = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      await throttle();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const init: RequestInit & { next?: { revalidate?: number } } = {
          method,
          headers: { accept: "application/json", ...(body !== undefined ? { "content-type": "application/json" } : {}), ...opts.headers },
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: ctrl.signal,
          ...(method === "GET" && opts.nextRevalidateSeconds
            ? { next: { revalidate: opts.nextRevalidateSeconds } }
            : {}),
        };
        const res = await doFetch(url, init);
        if (res.status === 429 || res.status >= 500) {
          const ra = Number(res.headers.get("retry-after"));
          lastErr = new ProviderError(opts.source, `HTTP ${res.status}`, res.status, true);
          if (attempt < retries) {
            await sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : backoffMs * 2 ** attempt);
            continue;
          }
          throw lastErr;
        }
        if (!res.ok) {
          let detail = `HTTP ${res.status}`;
          const raw = await res.text().catch(() => "");
          if (raw) {
            try {
              const payload: unknown = JSON.parse(raw);
              if (payload && typeof payload === "object") {
                const root = payload as Record<string, unknown>;
                const status = root.status && typeof root.status === "object" ? root.status as Record<string, unknown> : null;
                const error = root.error && typeof root.error === "object" ? root.error as Record<string, unknown> : null;
                const message =
                  (typeof error?.message === "string" ? error.message : null) ??
                  (typeof root.error_message === "string" ? root.error_message : null) ??
                  (typeof status?.error_message === "string" ? status.error_message : null) ??
                  (typeof status?.message === "string" ? status.message : null);
                if (message) detail += `: ${message.slice(0, 500)}`;
                const requestId = typeof root.request_id === "string" ? root.request_id : null;
                if (requestId) detail += ` (request ${requestId})`;
              }
            } catch {
              // Keep non-JSON provider responses out of user-facing errors.
            }
          }
          throw new ProviderError(opts.source, detail, res.status, false);
        }
        return await res.json();
      } catch (e) {
        if (e instanceof ProviderError) {
          if (!e.retryable) throw e;
          lastErr = e;
          if (attempt >= retries) throw e;
          continue;
        }
        const aborted = e instanceof Error && e.name === "AbortError";
        lastErr = new ProviderError(opts.source, aborted ? `timeout after ${timeoutMs}ms` : (e as Error).message, null, true);
        if (attempt < retries) {
          await sleep(backoffMs * 2 ** attempt);
          continue;
        }
        throw lastErr;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr ?? new ProviderError(opts.source, "request failed", null, false);
  }

  async function request<T>(method: "GET" | "POST", path: string, o: RequestOptions<T>): Promise<Result<T>> {
    const url = buildUrl(path, o.query);
    const key = `${method} ${url} ${o.body !== undefined ? JSON.stringify(o.body) : ""}`;
    const ttl = o.ttlMs ?? defaultTtl;
    const hit = cache.get(key);
    if (hit && now() - hit.at <= ttl) {
      return { data: hit.value as T, meta: { source: opts.source, fetchedAt: hit.at, cached: true, stale: false, latencyMs: 0 } };
    }
    const pending = inflight.get(key);
    if (pending) return pending as Promise<Result<T>>;

    const run = (async (): Promise<Result<T>> => {
      const t0 = now();
      try {
        const json = await attemptLoop(url, method, o.body);
        let data: T;
        try {
          data = o.validate(json);
        } catch (e) {
          throw new ProviderError(opts.source, `unexpected response shape: ${(e as Error).message}`, null, false);
        }
        const latencyMs = now() - t0;
        health.record(true, latencyMs);
        cache.set(key, { value: data, at: now() });
        return { data, meta: { source: opts.source, fetchedAt: now(), cached: false, stale: false, latencyMs } };
      } catch (e) {
        health.record(false, now() - t0, (e as Error).message);
        if (hit && now() - hit.at <= staleTtl) {
          return { data: hit.value as T, meta: { source: opts.source, fetchedAt: hit.at, cached: true, stale: true, latencyMs: 0 } };
        }
        throw e;
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, run as Promise<Result<unknown>>);
    return run;
  }

  return {
    source: opts.source,
    health,
    get: <T>(path: string, o: RequestOptions<T>) => request<T>("GET", path, o),
    post: <T>(path: string, o: RequestOptions<T>) => request<T>("POST", path, o),
  };
}
export type HttpClient = ReturnType<typeof createHttpClient>;
