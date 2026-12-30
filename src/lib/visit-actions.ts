"use server";

import { redirect } from "next/navigation";

import { requireSession } from "@/lib/session";
import { endVisit } from "@/lib/visits";

/** Stopt met meekijken bij een bedrijf. */
export async function stopVisit() {
  const { session } = await requireSession();
  await endVisit(session.id);
  redirect("/beheer");
}
