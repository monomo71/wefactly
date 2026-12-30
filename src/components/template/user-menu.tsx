"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, CheckIcon, CodeIcon, LockKeyholeIcon, LogOutIcon, ShieldIcon, UserIcon } from "lucide-react";
import { toast } from "sonner";

import { AccountPanel } from "@/components/template/account-panel";
import { SecurityPanel } from "@/components/template/security-panel";
import { UserAvatar } from "@/components/template/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { switchOrganization } from "@/lib/organization-actions";
import { authClient } from "@/lib/auth-client";
import { initialsOf } from "@/lib/avatar";
import { appVersion, sourceCodeUrl } from "@/lib/source-code";

export type UserMenuProps = {
  area: "app" | "admin";
  user: { name: string; email: string; avatarId: string | null; isPlatformAdmin: boolean };
  organizations: { id: string; name: string }[];
  currentOrganizationId?: string;
};

export function UserMenu({ area, user, organizations, currentOrganizationId }: UserMenuProps) {
  const router = useRouter();
  const [account, setAccount] = useState({ open: false, key: 0 });
  const [security, setSecurity] = useState({ open: false, key: 0 });

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) {
      toast.error("Uitloggen lukte niet. Probeer het opnieuw.");
      return;
    }
    router.push("/inloggen");
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="rounded-full" aria-label={`${initialsOf(user.name)}, gebruikersmenu`} />}>
          <UserAvatar name={user.name} avatarId={user.avatarId} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <div className="flex flex-col gap-1 px-3 py-2">
            <span className="text-sm font-medium">{user.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          </div>
          {organizations.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Organisatie</DropdownMenuLabel>
                {organizations.map((organization) => (
                  <DropdownMenuItem
                    key={organization.id}
                    onClick={() => organization.id !== currentOrganizationId && switchOrganization(organization.id)}
                  >
                    <span className="flex-1 truncate">{organization.name}</span>
                    {organization.id === currentOrganizationId && <CheckIcon aria-label="Actief" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setAccount((current) => ({ open: true, key: current.key + 1 }))}>
          <UserIcon /> Mijn account
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setSecurity((current) => ({ open: true, key: current.key + 1 }))}>
          <LockKeyholeIcon /> Inloggen in twee stappen
        </DropdownMenuItem>
        {area === "admin" ? (
          <DropdownMenuItem render={<Link href="/dashboard" />}>
            <ArrowLeftIcon /> Naar de app
          </DropdownMenuItem>
        ) : (
          user.isPlatformAdmin && (
            <DropdownMenuItem render={<Link href="/beheer" />}>
              <ShieldIcon /> weFactly beheer
            </DropdownMenuItem>
          )
        )}
        <DropdownMenuItem render={<a href={sourceCodeUrl} target="_blank" rel="noreferrer" />}>
          <CodeIcon /> Broncode (AGPL)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={signOut}>
          <LogOutIcon /> Uitloggen
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-3 py-2 text-xs text-muted-foreground">Versie {appVersion}</p>
      </DropdownMenuContent>
    </DropdownMenu>
    <AccountPanel key={account.key} open={account.open} onOpenChange={(open) => setAccount((current) => ({ ...current, open }))} user={user} />
    <SecurityPanel key={`beveiliging-${security.key}`} open={security.open} onOpenChange={(open) => setSecurity((current) => ({ ...current, open }))} email={user.email} />
    </>
  );
}
