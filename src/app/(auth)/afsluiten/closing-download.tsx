"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { downloadAdministration } from "@/app/(app)/instellingen/back-up/actions";
import { ExportPanel } from "@/components/template/export-panel";
import { Button } from "@/components/ui/button";

export function ClosingDownload({ years, isRunning }: { years: number[]; isRunning: boolean }) {
  const router = useRouter();
  const [panel, setPanel] = useState({ open: false, key: 0 });

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [isRunning, router]);

  return (
    <>
      <Button disabled={isRunning} onClick={() => setPanel(({ key }) => ({ open: true, key: key + 1 }))}>{isRunning ? "Bezig met downloaden..." : "Administratie downloaden"}</Button>
      <ExportPanel key={panel.key} open={panel.open} onOpenChange={(open) => setPanel((current) => ({ ...current, open }))} title="Back-up" years={years} action={downloadAdministration} onStarted={() => router.refresh()} />
    </>
  );
}
