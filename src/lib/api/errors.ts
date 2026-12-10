export type ErrorCode =
  | "bad_request" | "unauthorized" | "forbidden" | "not_found" | "rate_limited"
  | "upstream_unavailable" | "not_configured" | "internal_error";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;
  readonly headers?: Record<string, string>;
  constructor(status: number, code: ErrorCode, message: string, opts: { details?: unknown; headers?: Record<string, string> } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = opts.details;
    this.headers = opts.headers;
  }
}

export const err = {
  badRequest: (message: string, details?: unknown) => new ApiError(400, "bad_request", message, { details }),
  unauthorized: (message = "Authentication required") => new ApiError(401, "unauthorized", message, { headers: { "www-authenticate": "Bearer" } }),
  forbidden: (message = "Forbidden") => new ApiError(403, "forbidden", message),
  notFound: (message = "Not found") => new ApiError(404, "not_found", message),
  rateLimited: (retryAfterSec: number) => new ApiError(429, "rate_limited", "Too many requests", { headers: { "retry-after": String(retryAfterSec) } }),
  upstream: (message: string) => new ApiError(502, "upstream_unavailable", message),
  notConfigured: (message: string) => new ApiError(503, "not_configured", message),
};
