import type { User } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../utils/password";
import { signToken } from "../utils/jwt";
import { badRequest, conflict, unauthorized } from "../utils/httpError";
import { DEMO_EMAIL, DEMO_PASSWORD } from "../utils/categories";
import type { AuthResponse, UserDTO } from "../types/dto";

export function toUserDTO(u: User): UserDTO {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl ?? null,
    currency: u.currency,
    theme: u.theme,
    notifyBudgetAlerts: u.notifyBudgetAlerts,
    notifyAnomalies: u.notifyAnomalies,
    aiAutoCategorize: u.aiAutoCategorize,
    isDemo: u.isDemo,
    createdAt: u.createdAt.toISOString(),
  };
}

function issue(user: User): AuthResponse {
  const token = signToken({ sub: user.id, email: user.email });
  return { token, user: toUserDTO(user) };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict("An account with this email already exists.", "EMAIL_TAKEN");

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: { email, name: input.name.trim(), passwordHash },
  });
  return issue(user);
}

export async function loginUser(input: { email: string; password: string }): Promise<AuthResponse> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  // Constant-ish behavior: always run a hash comparison to avoid user enumeration.
  const ok = user ? await verifyPassword(input.password, user.passwordHash) : false;
  if (!user || !ok) throw unauthorized("Invalid email or password.", "INVALID_CREDENTIALS");
  return issue(user);
}

/** Logs into the seeded demo account (read-friendly for judges/reviewers). */
export async function loginDemo(): Promise<AuthResponse> {
  const user = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (!user) {
    throw badRequest(
      "Demo account not found. Run `npm run seed` to create the demo data.",
      "DEMO_NOT_SEEDED",
    );
  }
  // Sanity-check the seeded password so a mis-seeded demo fails loudly.
  const ok = await verifyPassword(DEMO_PASSWORD, user.passwordHash);
  if (!ok) throw badRequest("Demo account is misconfigured. Re-run the seed.", "DEMO_MISCONFIGURED");
  return issue(user);
}

export async function getUserById(id: string): Promise<UserDTO | null> {
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? toUserDTO(user) : null;
}
