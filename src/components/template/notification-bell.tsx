"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon } from "lucide-react";

import { ViewPanel } from "@/components/template/view-panel";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { readNotifications } from "@/lib/notification-actions";
import type { NotificationItem } from "@/lib/notifications";

const REFRESH_MS = 60_000;

async function load(): Promise<NotificationItem[] | null> {
  try {
    const response = await fetch("/api/meldingen");
    // Na uitloggen komt hier de inlogpagina terug.
    return response.ok && !response.redirected ? await response.json() : null;
  } catch {
    return null;
  }
}

/** Bel met het aantal ongelezen meldingen. De meldingen staan in een paneel en klappen open. */
export function NotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const unread = items.filter((item) => !item.isRead);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await load();
      if (active && next) setItems(next);
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pathname, open]);

  function markRead(ids: string[]) {
    const fresh = ids.filter((id) => unread.some((item) => item.id === id));
    if (fresh.length === 0) return;
    setItems((current) => current.map((item) => (fresh.includes(item.id) ? { ...item, isRead: true } : item)));
    // Lukt dit niet, dan staat de melding bij de volgende keer ophalen gewoon weer op ongelezen.
    readNotifications(fresh).catch(() => undefined);
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="relative rounded-full"
        aria-label={unread.length > 0 ? `Meldingen, ${unread.length} ongelezen` : "Meldingen"}
        onClick={() => setOpen(true)}
      >
        <BellIcon />
        {unread.length > 0 && (
          <span aria-hidden className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] leading-none font-bold tracking-normal text-white">
            {unread.length > 99 ? "99+" : unread.length}
          </span>
        )}
      </Button>
      <ViewPanel
        open={open}
        onOpenChange={setOpen}
        title="Meldingen"
        description={unread.length > 0 ? `${unread.length} ongelezen` : "Alles gelezen"}
        actions={
          unread.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => markRead(unread.map((item) => item.id))}>Alles gelezen</Button>
          )
        }
      >
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Er zijn geen meldingen.</p>
        ) : (
          <Accordion onValueChange={(opened) => markRead(opened.map(String))}>
            {items.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger className="gap-4 hover:no-underline">
                  <span className="flex min-w-0 flex-1 items-start gap-3">
                    <span aria-hidden className={item.isRead ? "mt-1.5 size-2 shrink-0" : "mt-1.5 size-2 shrink-0 rounded-full bg-red-700 dark:bg-red-400"} />
                    <span className={item.isRead ? "font-normal wrap-anywhere" : "wrap-anywhere"}>
                      {item.title}
                      {!item.isRead && <span className="sr-only"> (ongelezen)</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-normal text-muted-foreground">{item.createdOn}</span>
                </AccordionTrigger>
                <AccordionContent className="flex flex-col items-start gap-4 pl-5 [&_a]:no-underline">
                  <p className="wrap-anywhere">{item.body}</p>
                  <Button variant="outline" size="sm" nativeButton={false} render={<Link href={item.href} onClick={() => setOpen(false)} />}>Bekijken</Button>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </ViewPanel>
    </>
  );
}
