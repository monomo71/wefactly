"use server";

import { z } from "zod";

import { markNotificationsRead } from "@/lib/notifications";
import { requireOrganization } from "@/lib/session";

export async function readNotifications(ids: string[]) {
  const { organization, user } = await requireOrganization();
  const parsed = z.array(z.uuid()).max(100).safeParse(ids);
  if (parsed.success) await markNotificationsRead(organization.id, user.id, parsed.data);
}
