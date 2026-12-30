"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";

type RecoveryCodesProps = { codes: string[]; doneLabel: string; onDone: () => void };

/** Codes voor als de telefoon kwijt is. Ze zijn maar één keer te zien. */
export function RecoveryCodes({ codes, doneLabel, onDone }: RecoveryCodesProps) {
  const text = `Herstelcodes voor weFactly\nElke code werkt één keer. Bewaar ze niet op dezelfde telefoon als je app.\n\n${codes.join("\n")}\n`;

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: "herstelcodes-wefactly.txt" }).click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    await navigator.clipboard.writeText(codes.join("\n")).then(
      () => toast.success("Herstelcodes gekopieerd"),
      () => toast.error("Kopiëren lukt niet. Download de codes of schrijf ze over."),
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">Raak je je telefoon kwijt, dan log je hiermee in. Elke code werkt één keer. Je ziet ze alleen nu, dus bewaar ze op een veilige plek, bijvoorbeeld in je wachtwoordkluis of op papier.</p>
      <ul aria-label="Herstelcodes" className="grid grid-cols-2 gap-x-6 gap-y-2 bg-muted p-6 font-mono text-sm">
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button type="button" size="sm" variant="outline" onClick={download}>Downloaden</Button>
        <Button type="button" size="sm" variant="outline" onClick={copy}>Kopiëren</Button>
      </div>
      <Button type="button" onClick={onDone}>{doneLabel}</Button>
    </div>
  );
}
