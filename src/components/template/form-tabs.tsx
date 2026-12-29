import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type FormTab = { value: string; label: string; hasError?: boolean; content: React.ReactNode };

type FormTabsProps = { tabs: FormTab[]; value: string; onValueChange: (value: string) => void };

/** Tabs binnen een formulier. Alle velden blijven bestaan, ook op tabs die je niet ziet, en gaan dus mee bij opslaan. */
export function FormTabs({ tabs, value, onValueChange }: FormTabsProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(String(next))} className="gap-8">
      <div className="overflow-x-auto">
        <TabsList className="min-w-full bg-secondary p-0 dark:bg-muted">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="type-label h-full border-0 data-active:bg-foreground data-active:text-background dark:data-active:bg-foreground dark:data-active:text-background"
            >
              {tab.label}
              {tab.hasError && <span role="img" aria-label="bevat een fout" className="size-1.5 bg-destructive" />}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value} keepMounted className={tab.value === value ? undefined : "hidden"}>{tab.content}</TabsContent>
      ))}
    </Tabs>
  );
}
