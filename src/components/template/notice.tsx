import { cn } from "@/lib/utils";

/** Belangrijke mededeling boven de inhoud van een pagina. */
export function Notice({ title, children, action, tone = "warning" }: { title: string; children: React.ReactNode; action?: React.ReactNode; tone?: "warning" | "neutral" }) {
  return (
    <div role="status" className={cn("flex flex-wrap items-center justify-between gap-4 border p-4 text-sm", tone === "warning" && "border-destructive")}>
      <div className="flex max-w-3xl flex-col gap-1">
        <p className="font-medium">{title}</p>
        <div className="wrap-anywhere whitespace-pre-line">{children}</div>
      </div>
      {action}
    </div>
  );
}
