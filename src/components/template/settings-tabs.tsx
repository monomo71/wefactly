import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type SettingsTab = { value: string; label: string; content: React.ReactNode };

/** Instellingen in tabs. Een nieuw onderdeel is een extra tab, geen nieuwe pagina. */
export function SettingsTabs({ tabs }: { tabs: SettingsTab[] }) {
  return (
    <Tabs defaultValue={tabs[0]?.value} className="gap-10">
      <div className="overflow-x-auto">
        <TabsList className="min-w-full bg-secondary p-0 dark:bg-muted">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="type-label h-full border-0 data-active:bg-foreground data-active:text-background dark:data-active:bg-foreground dark:data-active:text-background"
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value} className="max-w-4xl">{tab.content}</TabsContent>
      ))}
    </Tabs>
  );
}
