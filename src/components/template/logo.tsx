import Image from "next/image";

import { cn } from "@/lib/utils";

const size = { width: 1039, height: 190, unoptimized: true, loading: "eager" } as const;

/** Het logo van weFactly, in de versie die past bij het lichte of donkere thema. De bestanden komen uit docs/weFactly-logopakket. */
export function Logo({ className }: { className?: string }) {
  return (
    <>
      <Image {...size} alt="weFactly" src="/logo/logo-licht.svg" className={cn("h-7 w-auto dark:hidden", className)} />
      <Image {...size} alt="weFactly" src="/logo/logo-donker.svg" className={cn("hidden h-7 w-auto dark:block", className)} />
    </>
  );
}
