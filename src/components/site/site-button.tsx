import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const looks = {
  solid: "bg-foreground text-background hover:bg-foreground/85",
  outline: "border border-foreground hover:bg-foreground hover:text-background",
};

/** Knop van de website: een link naar een andere pagina of een plek op deze pagina. */
export function SiteButton({ href, look = "solid", className, children }: { href: string; look?: keyof typeof looks; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("group inline-flex min-h-13 items-center justify-center gap-3 px-7 text-base font-medium transition-colors outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring", looks[look], className)}>
      {children}
      {look === "solid" && <ArrowRightIcon aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />}
    </Link>
  );
}
