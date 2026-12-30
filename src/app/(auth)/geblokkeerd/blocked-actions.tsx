"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { switchOrganization } from "@/lib/organization-actions";

export function BlockedActions({ others, isPlatformAdmin }: { others: { id: string; name: string }[]; isPlatformAdmin: boolean }) {
  const router = useRouter();

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) return void toast.error("Uitloggen lukte niet. Probeer het opnieuw.");
    router.push("/inloggen");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      {others.map((item) => (
        <Button key={item.id} onClick={() => switchOrganization(item.id)}>Naar {item.name}</Button>
      ))}
      {isPlatformAdmin && <Button variant="outline" nativeButton={false} render={<Link href="/beheer" />}>weFactly beheer</Button>}
      <Button variant="outline" onClick={signOut}>Uitloggen</Button>
    </div>
  );
}
