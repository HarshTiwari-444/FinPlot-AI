import { asyncHandler } from "../utils/asyncHandler";
import { verifyToken } from "../utils/jwt";
import { unauthorized } from "../utils/httpError";
import { prisma } from "../lib/prisma";

/**
 * Protects a route: requires a valid Bearer JWT and confirms the user still
 * exists. Attaches req.userId / req.user for downstream, user-scoped queries.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw unauthorized("Authentication required");
  }
  const token = header.slice("Bearer ".length).trim();

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw unauthorized("Invalid or expired session");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true },
  });
  if (!user) {
    throw unauthorized("Session no longer valid");
  }

  req.userId = user.id;
  req.user = user;
  next();
});
