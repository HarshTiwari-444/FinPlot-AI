import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { HttpError } from "../utils/httpError";
import { config } from "../config/env";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: { message: `Route not found: ${req.method} ${req.originalUrl}`, code: "NOT_FOUND" },
  });
}

// Centralized error handler. Turns Zod, Prisma, and HttpError instances into
// consistent JSON. Everything else becomes a safe 500.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // Validation errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        message: "Validation failed",
        code: "VALIDATION_ERROR",
        details: err.flatten().fieldErrors,
      },
    });
  }

  // Known Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return res.status(409).json({
        error: { message: "A record with these details already exists.", code: "CONFLICT" },
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ error: { message: "Record not found.", code: "NOT_FOUND" } });
    }
    return res.status(400).json({ error: { message: "Database request error.", code: "DB_ERROR" } });
  }

  // Our typed errors
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({
      error: { message: err.message, code: err.code, details: err.details },
    });
  }

  // Unknown -> 500
  // eslint-disable-next-line no-console
  console.error("Unhandled error:", err);
  return res.status(500).json({
    error: {
      message: "Something went wrong on our end.",
      code: "INTERNAL_ERROR",
      ...(config.isProd ? {} : { detail: err instanceof Error ? err.message : String(err) }),
    },
  });
}
