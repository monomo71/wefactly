import { CircleHelpIcon } from "lucide-react";

type HelpStepsProps = { title: string; steps: React.ReactNode[]; note?: React.ReactNode };

/** Uitleg in stappen, over beide kolommen van een formulier. */
export function HelpSteps({ title, steps, note }: HelpStepsProps) {
  return (
    <section className="flex flex-col gap-4 bg-muted p-6 text-sm sm:col-span-2 [&_a]:underline [&_a]:underline-offset-4">
      <h2 className="flex items-center gap-2 font-medium">
        <CircleHelpIcon aria-hidden className="size-4 shrink-0" />
        {title}
      </h2>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        {steps.map((step, index) => <li key={index} className="pl-1">{step}</li>)}
      </ol>
      {note && <p className="text-muted-foreground">{note}</p>}
    </section>
  );
}
