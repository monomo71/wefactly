"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { ImageField } from "@/components/template/image-field";
import type { FormResult } from "@/lib/form-result";

import { saveProduct } from "./actions";
import { PriceFields } from "./price-fields";
import { imageUrl, type Product, type ProductGroup, type ProductUnit } from "./product";

type ProductPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  groups: ProductGroup[];
  units: ProductUnit[];
  defaultVatRate: number;
};

export function ProductPanel({ open, onOpenChange, product, groups, units, defaultVatRate }: ProductPanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function clearImageError() {
    setResult((current) => (current.ok ? current : { ...current, errors: { ...current.errors, image: "" } }));
  }

  function save(data: FormData) {
    startTransition(async () => {
      const next = await saveProduct(product?.id ?? null, data);
      setResult(next);
      if (!next.ok) return;
      toast.success(product ? "Product bijgewerkt" : "Product toegevoegd");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={product ? product.name : "Nieuw product"}
      description={product ? product.number : "Het productnummer volgt bij het opslaan"}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormSection title="Product">
        <TextField name="name" label="Productnaam" required defaultValue={product?.name} error={errors.name} />
        <SelectField
          name="groupId"
          label="Productgroep"
          options={[{ value: "", label: "Geen groep" }, ...groups.map((group) => ({ value: group.id, label: group.name }))]}
          defaultValue={product?.groupId ?? ""}
          error={errors.groupId}
        />
        <TextareaField name="description" label="Productomschrijving" description="Komt op je offertes en facturen." defaultValue={product?.description} error={errors.description} />
      </FormSection>
      <FormSection title="Prijs">
        <PriceFields
          priceExcl={product?.priceExcl}
          priceIncl={product?.priceIncl}
          basis={product?.priceBasis ?? "excl"}
          vatRate={product?.vatRate ?? defaultVatRate}
          errors={errors}
        />
        <SelectField
          name="unitId"
          label="Eenheid"
          description="De prijs geldt per eenheid, bijvoorbeeld per uur."
          options={[{ value: "", label: "Geen eenheid" }, ...units.map((unit) => ({ value: unit.id, label: unit.name }))]}
          defaultValue={product?.unitId ?? ""}
          error={errors.unitId}
        />
        <TextField
          name="maxQuantity"
          label="Maximale hoeveelheid"
          type="number"
          min={1}
          description="Per regel op een offerte of factuur. Leeg is geen maximum."
          defaultValue={product?.maxQuantity ?? ""}
          error={errors.maxQuantity}
        />
      </FormSection>
      <FormSection title="Afbeelding">
        <ImageField name="image" label="Productafbeelding" current={product?.imageId ? imageUrl(product.imageId, "groot") : undefined} error={errors.image} onChange={clearImageError} />
      </FormSection>
    </FormPanel>
  );
}
