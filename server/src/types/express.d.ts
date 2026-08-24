import "express";

declare global {
  namespace Express {
    interface Request {
      /** Authenticated user id, set by requireAuth. */
      userId: string;
      /** Minimal authenticated user, set by requireAuth. */
      user?: { id: string; email: string };
    }
  }
}

export {};
