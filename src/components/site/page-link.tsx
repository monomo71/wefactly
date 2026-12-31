"use client";

import Link from "next/link";

/** Link in het menu en de onderkant. Sta je al op die pagina, dan ga je naar boven; anders lijkt het alsof er niets gebeurt. */
export function PageLink({ href, className, onClick, children }: { href: string; className?: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        onClick?.();
        const isNewTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (!isNewTab && href === window.location.pathname) window.scrollTo({ top: 0 });
      }}
    >
      {children}
    </Link>
  );
}
