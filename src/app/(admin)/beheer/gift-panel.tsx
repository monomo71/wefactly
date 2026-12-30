"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import type { FormResult } from "@/lib/form-result";

import type { Organization } from "./organizations-view";
import { giveOrganizationPlan } from "./pakketten/actions";

export type PlanOption = { id: string; name: string; description: string };

type GiftPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; organization: Organization; plans: PlanOption[]; freePlanId: string; today: string };

/** Een bedrijf gratis een pakket geven, of dat weer weghalen. Geef een nieuwe `key` mee bij elk openen. */
export function GiftPanel({ open, onOpenChange, organization, plans, freePlanId, today }: GiftPanelProps) {
  const { gift } = organization;
  const [planId, setPlanId] = useState(gift?.planId ?? freePlanId);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function save(data: FormData) {
    startTransition(async () => {
      const next = await giveOrganizationPlan(organization.id, { ...Object.fromEntries(data), planId });
      setResult(next);
      if (!next.ok) return;
      toast.success(planId === freePlanId ? "Het bedrijf heeft het gewone gratis pakket" : "Pakket weggegeven");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={organization.name} description="Pakket weggeven" pending={pending} error={result.ok ? undefined : result.message} onSubmit={save}>
      <FormSection title="Pakket">
        <SelectField name="planId" label="Pakket" wide options={plans.map(({ id, name }) => ({ value: id, label: id === freePlanId ? `${name} (niets weggeven)` : name }))} value={planId} onValueChange={setPlanId} description={plans.find((item) => item.id === planId)?.description} error={errors.planId} />
        {planId !== freePlanId && (
          <>
            <TextField name="until" label="Tot en met" type="date" min={today} defaultValue={gift?.until ?? ""} description="Laat leeg voor een cadeau zonder einde. Daarna krijgt het bedrijf weer het gratis pakket." error={errors.until} />
            <TextareaField name="note" label="Notitie" rows={3} defaultValue={gift?.note} description="Alleen voor jezelf, bijvoorbeeld waarom je dit weggeeft." error={errors.note} />
          </>
        )}
      </FormSection>
    </FormPanel>
  );
}
