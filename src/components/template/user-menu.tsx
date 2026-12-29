"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, CheckIcon, CodeIcon, LogOutIcon, ShieldIcon } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { appVersion, sourceCodeUrl } from "@/lib/source-code";

export type UserMenuProps = {
  area: "app" | "admin";
  user: { name: string; email: string; isPlatformAdmin: boolean };
  organizations: { id: string; name: string }[];
  currentOrganizationId?: string;
};

export function UserMenu({ area, user, organizations, currentOrganizationId }: UserMenuProps) {
  const router = useRouter();
  const initials = user.name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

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
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`${initials}, gebruikersmenu`} />}>
        <Avatar className="size-8 rounded-none after:rounded-none">
          <AvatarFallback className="rounded-none bg-secondary text-xs font-bold text-foreground">{initials}</AvatarFallback>
        </Avatar>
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
        {area === "admin" ? (
          <DropdownMenuItem render={<Link href="/" />}>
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
  );
}
