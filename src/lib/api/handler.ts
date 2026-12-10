import { z } from "zod";
import { ApiError, err } from "./errors.ts";
import { RateLimiter } from "./ratelimit.ts";

export interface RouteContext {
  requestId: string;
  ip: string;
  params: Record<string, string>;
  url: URL;
}
export interface RouteResult<T> {
  status?: number;
  body: T;
}
export interface RouteOptions<T> {
  name: string;
  /** every response body is validated against this before it is sent */
  output: z.ZodType<T>;
  rateLimit?: { limit: number; windowMs: number };
  /** browser/CDN cache policy for successful responses */
  cache?: "no-store" | { sMaxAge: number; staleWhileRevalidate: number };
  handler: (req: Request, ctx: RouteContext) => Promise<RouteResult<unknown>>;
}

const shared = new RateLimiter();
type NextCtx = { params?: Promise<Record<string, string>> | Record<string, string> };

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

function json(status: number, body: unknown, requestId: string, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "x-request-id": requestId, "x-content-type-options": "nosniff", ...extra },
  });
}

/** One consistent request lifecycle: request id, rate limit, error mapping, output validation. */
export function defineRoute<T>(opts: RouteOptions<T>, limiter: RateLimiter = shared) {
  return async function route(req: Request, nextCtx: NextCtx = {}): Promise<Response> {
    const requestId = req.headers.get("x-request-id")?.slice(0, 64) || crypto.randomUUID();
    try {
      const ip = clientIp(req);
      if (opts.rateLimit) {
        const r = limiter.check(`${opts.name}:${ip}`, opts.rateLimit.limit, opts.rateLimit.windowMs);
        if (!r.ok) throw err.rateLimited(r.retryAfterSec);
      }
      const params = (await nextCtx.params) ?? {};
      const result = await opts.handler(req, { requestId, ip, params, url: new URL(req.url) });
      const parsed = opts.output.safeParse(result.body);
      if (!parsed.success) {
        console.error(JSON.stringify({ level: "error", route: opts.name, requestId, msg: "response failed output validation", issues: parsed.error.issues.slice(0, 5) }));
        throw new ApiError(500, "internal_error", "Internal error");
      }
      const cache = opts.cache === undefined || opts.cache === "no-store" ? "no-store" : `public, s-maxage=${opts.cache.sMaxAge}, stale-while-revalidate=${opts.cache.staleWhileRevalidate}`;
      return json(result.status ?? 200, parsed.data, requestId, { "cache-control": cache });
    } catch (e) {
      if (e instanceof ApiError) {
        return json(e.status, { error: { code: e.code, message: e.message, requestId, ...(e.details !== undefined ? { details: e.details } : {}) } }, requestId, { "cache-control": "no-store", ...e.headers });
      }
      // Never leak internals or secrets to the client; log with the request id for correlation.
      console.error(JSON.stringify({ level: "error", route: opts.name, requestId, msg: e instanceof Error ? e.message : "unknown" }));
      return json(500, { error: { code: "internal_error", message: "Internal error", requestId } }, requestId, { "cache-control": "no-store" });
    }
  };
}

/** Parse + validate untrusted input; failures become a 400 with field-level detail. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const r = schema.safeParse(input);
  if (!r.success) throw err.badRequest("Invalid request", r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  return r.data;
}
