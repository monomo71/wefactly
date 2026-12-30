"use server";

import { redirect } from "next/navigation";

import { startOnlinePayment } from "@/lib/online-payments";

export async function pay(token: string, choice: "deposit" | "all"): Promise<{ message: string }> {
  const result = await startOnlinePayment(String(token), choice === "deposit" ? "deposit" : "all");
  if (!result.ok) return { message: result.message };
  redirect(result.url);
}
