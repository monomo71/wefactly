"use client";

import { useState } from "react";

import { SelectField, TextField } from "@/components/template/form";
import type { FieldErrors } from "@/lib/form-result";
import { calculatePrice, formatPriceInput, type PriceBasis } from "@/lib/price";
import { vatRates } from "@/lib/vat";

type PriceFieldsProps = {
  priceExcl?: number;
  priceIncl?: number;
  basis: PriceBasis;
  vatRate: number;
  errors: FieldErrors;
};

/** Twee prijsvelden die elkaar bijwerken. De laatst ingevulde prijs blijft staan als het btw-tarief wijzigt. */
export function PriceFields({ priceExcl, priceIncl, basis: initialBasis, vatRate: initialVatRate, errors }: PriceFieldsProps) {
  const [basis, setBasis] = useState(initialBasis);
  const [vatRate, setVatRate] = useState(String(initialVatRate));
  const [prices, setPrices] = useState<Record<PriceBasis, string>>(() => {
    if (priceExcl === undefined || priceIncl === undefined) return { excl: "", incl: "" };
    const price = { excl: Math.round(priceExcl * 10_000), incl: Math.round(priceIncl * 100) };
    return { excl: formatPriceInput(price, "excl"), incl: formatPriceInput(price, "incl") };
  });

  function recalculate(value: string, nextBasis: PriceBasis, nextVatRate: string) {
    const other = nextBasis === "excl" ? "incl" : "excl";
    const price = calculatePrice(value, nextBasis, Number(nextVatRate));
    setBasis(nextBasis);
    setPrices({ [nextBasis]: value, [other]: price ? formatPriceInput(price, other) : "" } as Record<PriceBasis, string>);
  }

  return (
    <>
      <TextField name="priceExcl" label="Prijs excl. btw" required inputMode="decimal" autoComplete="off" placeholder="0,00" value={prices.excl} onChange={(event) => recalculate(event.target.value, "excl", vatRate)} error={errors.priceExcl} />
      <TextField name="priceIncl" label="Prijs incl. btw" required inputMode="decimal" autoComplete="off" placeholder="0,00" value={prices.incl} onChange={(event) => recalculate(event.target.value, "incl", vatRate)} error={errors.priceIncl} />
      <SelectField
        name="vatRate"
        label="Btw-tarief"
        required
        options={vatRates}
        defaultValue={String(initialVatRate)}
        onValueChange={(value) => {
          setVatRate(value);
          recalculate(prices[basis], basis, value);
        }}
        error={errors.vatRate}
      />
      <input type="hidden" name="priceBasis" value={basis} />
    </>
  );
}
