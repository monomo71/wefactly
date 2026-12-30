"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Rij met keuzes boven een grafiek of lijst. */
export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div data-filter-bar className="flex flex-wrap items-end gap-x-6 gap-y-3">{children}</div>;
}

type FilterSelectProps<Value extends string> = { label: string; options: Record<Value, string>; value: Value; onValueChange: (value: Value) => void };

export function FilterSelect<Value extends string>({ label, options, value, onValueChange }: FilterSelectProps<Value>) {
  const items = (Object.entries(options) as [Value, string][]).map(([id, name]) => ({ value: id, label: name }));
  return (
    <Select items={items} value={value} onValueChange={(next) => next && onValueChange(next as Value)}>
      <SelectTrigger size="sm" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function FilterDate({ label, value, onValueChange }: { label: string; value: string; onValueChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <Input id={id} type="date" min="2000-01-01" max="2099-12-31" value={value} onChange={(event) => onValueChange(event.target.value)} className="h-9 w-36" />
    </div>
  );
}
