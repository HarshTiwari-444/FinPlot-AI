// Small typed HTTP error used throughout the API. The error handler turns these
// into clean JSON responses. Anything else becomes a 500.
export class HttpError extends Error {
  statusCode: number;
  details?: unknown;
  code?: string;

  constructor(statusCode: number, message: string, opts?: { details?: unknown; code?: string }) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.details = opts?.details;
    this.code = opts?.code;
  }
}

export const badRequest = (msg = "Bad request", code = "BAD_REQUEST", details?: unknown) =>
  new HttpError(400, msg, { details, code });
export const unauthorized = (msg = "Not authenticated", code = "UNAUTHORIZED") =>
  new HttpError(401, msg, { code });
export const forbidden = (msg = "Not authorized", code = "FORBIDDEN") =>
  new HttpError(403, msg, { code });
export const notFound = (msg = "Not found", code = "NOT_FOUND") =>
  new HttpError(404, msg, { code });
export const conflict = (msg = "Already exists", code = "CONFLICT") =>
  new HttpError(409, msg, { code });
export const tooMany = (msg = "Too many requests", code = "RATE_LIMITED") =>
  new HttpError(429, msg, { code });
