"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActivityIcon, ArrowRightIcon } from "lucide-react";

import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { HelpSteps } from "@/components/template/help-steps";
import { Page } from "@/components/template/page";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import type { MonitorCheck, MonitorLevel } from "@/lib/monitoring";

const levels: Record<MonitorLevel, { label: string; tone: Tone }> = {
  ok: { label: "Goed", tone: "green" },
  off: { label: "Staat uit", tone: "neutral" },
  warning: { label: "Let op", tone: "amber" },
  problem: { label: "Probleem", tone: "red" },
};

const columns: Column<MonitorCheck>[] = [
  { id: "name", header: "Onderdeel", cell: (row) => <span className="font-medium">{row.name}</span> },
  { id: "level", header: "Status", cell: (row) => <StatusPill tone={levels[row.level].tone}>{levels[row.level].label}</StatusPill> },
  { id: "text", header: "Uitleg", cell: (row) => <span className="whitespace-normal">{row.text}</span> },
];

export function MonitoringView({ checks, siteUrl }: { checks: MonitorCheck[]; siteUrl: string }) {
  const router = useRouter();
  const count = checks.filter((check) => check.level === "warning" || check.level === "problem").length;
  return (
    <Page title="Bewaking" description={count === 0 ? "Alles werkt" : count === 1 ? "Eén ding vraagt aandacht" : `${count} dingen vragen aandacht`}>
      <DataTable
        rows={checks}
        columns={columns}
        getRowId={(row) => row.key}
        getRowLabel={(row) => row.name}
        getSearchText={(row) => `${row.name} ${levels[row.level].label} ${row.text}`}
        rowActions={[{ label: "Openen", icon: ArrowRightIcon, isVisible: (row) => row.href !== null, onClick: (row) => router.push(row.href!) }]}
        emptyState={<EmptyState icon={ActivityIcon} title="Nog niets te zien" description="Vernieuw de pagina." />}
      />
      <HelpSteps
        title="Bericht krijgen als weFactly zelf niet bereikbaar is"
        steps={[
          <>Valt de hele server uit, dan kan weFactly je niet meer mailen. Laat daarom een dienst van buiten meekijken, zoals <a href="https://uptimerobot.com" target="_blank" rel="noopener noreferrer">UptimeRobot</a>. Dat kan gratis.</>,
          <>Maak daar een HTTP-monitor voor <span className="font-medium wrap-anywhere">{siteUrl}/api/gezondheid</span>. Je krijgt dan bericht als de website of de database stilstaat.</>,
          <>Maak er nog een voor <span className="font-medium wrap-anywhere">{siteUrl}/api/gezondheid/server</span>. Die gaat af als de schijf bijna vol is of er twee dagen geen goede back-up is.</>,
          "Kies als meldadres een postvak dat niet op deze server staat, of zet de app van de dienst op je telefoon.",
        ]}
        note={<>Bij een volle schijf of een ontbrekende back-up krijgen alle beheerders ook een mail van weFactly, en nog een als het is opgelost. De tekst pas je aan bij <Link href="/beheer/mailteksten">Mailteksten</Link>.</>}
      />
    </Page>
  );
}
