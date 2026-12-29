/** Betaalde uitbreidingen buiten Core. Een nieuwe module begint met een regel hier. */
export const addonModules = [
  { key: "subscriptions", name: "Abonnementen", description: "Terugkerende facturen" },
  { key: "time-tracking", name: "Urenregistratie", description: "Uren bijhouden en factureren" },
  { key: "cmr", name: "CMR", description: "Vrachtbrieven en eCMR" },
  { key: "customer-portal", name: "Klantportaal", description: "Klanten zien hun eigen facturen" },
] as const;

export type ModuleKey = (typeof addonModules)[number]["key"];
