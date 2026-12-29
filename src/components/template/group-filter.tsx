"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type GroupFilterProps = {
  label: string;
  allLabel?: string;
  groups: { id: string; name: string }[];
  /** Leeg betekent: alle groepen. */
  value: string;
  onValueChange: (value: string) => void;
};

/** Keuzelijst boven een overzicht om op groep te filteren. */
export function GroupFilter({ label, allLabel = "Alle groepen", groups, value, onValueChange }: GroupFilterProps) {
  if (groups.length === 0) return null;
  const options = [{ value: "", label: allLabel }, ...groups.map((group) => ({ value: group.id, label: group.name }))];

  return (
    <Select items={options} value={value} onValueChange={(next) => onValueChange(next ?? "")}>
      <SelectTrigger className="w-48" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
