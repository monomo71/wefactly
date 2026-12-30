import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";

import { AuthCard } from "@/components/template/auth-card";
import { db } from "@/db";
import { member } from "@/db/schema";
import { requireSession } from "@/lib/session";

import { OrganizationForm } from "./organization-form";

export const metadata: Metadata = { title: "Welkom" };

export default async function WelcomePage() {
  const { user } = await requireSession();
  const [membership] = await db.select({ id: member.id }).from(member).where(eq(member.userId, user.id)).limit(1);
  if (membership) redirect("/dashboard");

  return (
    <AuthCard title={`Welkom, ${user.name.split(" ")[0]}`} description="Voor welk bedrijf ga je weFactly gebruiken?">
      <OrganizationForm />
    </AuthCard>
  );
}
