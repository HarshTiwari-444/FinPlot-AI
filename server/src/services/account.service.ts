import { prisma } from "../lib/prisma";
import { toUserDTO } from "./auth.service";
import { normalizeLayout, parseLayout, type WidgetLayout } from "../utils/dashboard";
import type { UserDTO } from "../types/dto";

export async function updateProfile(
  userId: string,
  input: { name?: string; avatarUrl?: string | null },
): Promise<UserDTO> {
  const data: { name?: string; avatarUrl?: string | null } = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl;
  const user = await prisma.user.update({ where: { id: userId }, data });
  return toUserDTO(user);
}

export async function updateSettings(
  userId: string,
  input: {
    currency?: string;
    theme?: string;
    notifyBudgetAlerts?: boolean;
    notifyAnomalies?: boolean;
    aiAutoCategorize?: boolean;
  },
): Promise<UserDTO> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.theme !== undefined ? { theme: input.theme } : {}),
      ...(input.notifyBudgetAlerts !== undefined ? { notifyBudgetAlerts: input.notifyBudgetAlerts } : {}),
      ...(input.notifyAnomalies !== undefined ? { notifyAnomalies: input.notifyAnomalies } : {}),
      ...(input.aiAutoCategorize !== undefined ? { aiAutoCategorize: input.aiAutoCategorize } : {}),
    },
  });
  return toUserDTO(user);
}

/** Reads the user's saved dashboard layout (falls back to the canonical default). */
export async function getLayout(userId: string): Promise<WidgetLayout[]> {
  const pref = await prisma.dashboardPreference.findUnique({ where: { userId } });
  return parseLayout(pref?.layout);
}

/** Persists a dashboard layout after sanitizing it against the canonical widget set. */
export async function saveLayout(userId: string, input: unknown): Promise<WidgetLayout[]> {
  const layout = normalizeLayout(input);
  const json = JSON.stringify(layout);
  await prisma.dashboardPreference.upsert({
    where: { userId },
    update: { layout: json },
    create: { userId, layout: json },
  });
  return layout;
}

/** Resets the dashboard to the default layout. */
export async function resetLayout(userId: string): Promise<WidgetLayout[]> {
  return saveLayout(userId, undefined);
}
