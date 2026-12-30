"use server";

import { redirect } from "next/navigation";

import { startOnlinePayment } from "@/lib/online-payments";
import { isAllowed } from "@/lib/rate-limit";

export async function pay(token: string, choice: "deposit" | "all"): Promise<{ message: string }> {
  if (!isAllowed(`betalen:${String(token).slice(0, 40)}`, 30, 3600)) return { message: "Er is te vaak geprobeerd te betalen. Probeer het over een uur opnieuw." };
  const result = await startOnlinePayment(String(token), choice === "deposit" ? "deposit" : "all");
  if (!result.ok) return { message: result.message };
  redirect(result.url);
}
