"use client";

import { useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { ComboboxField } from "@/components/template/combobox-field";
import { SelectField, TextareaField, TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { type LineValues, type ProductOption, toAmount } from "@/lib/document-lines";
import type { FieldErrors } from "@/lib/form-result";
import { calculateTotals, lineTotalExcl } from "@/lib/invoice";
import { calculatePrice, formatEuro, formatPriceInput, type PriceBasis } from "@/lib/price";
import { vatRates } from "@/lib/vat";

export type EditableLine = LineValues & { key: string };

type LinesFieldProps = {
  lines: EditableLine[];
  /** `changed` is het begin van de foutnamen die niet meer kloppen, bijvoorbeeld "lines.0.". */
  onChange: (lines: EditableLine[], changed: string) => void;
  products: ProductOption[];
  units: string[];
  defaultVatRate: number;
  errors: FieldErrors;
};

function newLine(vatRate: number): EditableLine {
  return { key: crypto.randomUUID(), productId: null, description: "", quantity: "1", unit: "", price: "", priceBasis: "excl", vatRate: String(vatRate) };
}

/** De prijs in het ene veld is ingevuld, die in het andere berekend. */
function priceIn(line: EditableLine, field: PriceBasis) {
  if (line.priceBasis === field) return line.price;
  const price = calculatePrice(line.price, line.priceBasis, Number(line.vatRate));
  return price ? formatPriceInput(price, field) : "";
}

/** Regels van een offerte of factuur, met zoeken in producten en totalen. */
export function LinesField({ lines, onChange, products, units, defaultVatRate, errors }: LinesFieldProps) {
  // Een nieuw nummer maakt het zoekveld na elke keuze weer leeg.
  const [pickerKey, setPickerKey] = useState(0);
  const amounts = lines.map(toAmount);
  const totals = calculateTotals(amounts.filter((amount) => amount !== null));

  function update(key: string, changes: Partial<LineValues>) {
    const index = lines.findIndex((line) => line.key === key);
    onChange(lines.map((line) => (line.key === key ? { ...line, ...changes } : line)), `lines.${index}.`);
  }

  function addProduct(id: string) {
    const product = products.find((item) => item.id === id);
    if (!product) return;
    onChange([
      ...lines,
      {
        ...newLine(product.vatRate),
        productId: product.id,
        description: [product.name, product.description].filter(Boolean).join("\n"),
        unit: product.unit,
        price: product.price,
        priceBasis: product.priceBasis,
      },
    ], "lines");
    setPickerKey((current) => current + 1);
  }

  return (
    <div className="flex flex-col gap-6 sm:col-span-2">
      {errors.lines && <FieldError>{errors.lines}</FieldError>}
      {lines.length === 0 && <p className="text-sm text-muted-foreground">Nog geen regels. Kies een product of voeg een lege regel toe.</p>}
      {lines.map((line, index) => {
        const amount = amounts[index];
        const name = (field: string) => `lines.${index}.${field}`;
        const unitOptions = line.unit && !units.includes(line.unit) ? [line.unit, ...units] : units;
        return (
          <fieldset key={line.key} className="min-w-0 border p-6">
            <legend className="sr-only">Regel {index + 1}</legend>
            <div className="mb-6 flex items-center justify-between gap-4">
              <span className="type-label">Regel {index + 1}</span>
              <div className="flex items-center gap-4">
                <output aria-label={`Totaal regel ${index + 1}`} className="text-sm font-medium tabular-nums">
                  {amount ? formatEuro(lineTotalExcl(amount) / 100) : "-"}
                </output>
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Verwijder regel ${index + 1}`} onClick={() => onChange(lines.filter((item) => item.key !== line.key), "lines")}>
                  <Trash2Icon />
                </Button>
              </div>
            </div>
            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-5">
              <div className="sm:col-span-5">
                <TextareaField name={name("description")} label="Omschrijving" required value={line.description} onChange={(event) => update(line.key, { description: event.target.value })} error={errors[name("description")]} />
              </div>
              <TextField name={name("quantity")} label="Aantal" required inputMode="text" autoComplete="off" value={line.quantity} onChange={(event) => update(line.key, { quantity: event.target.value })} error={errors[name("quantity")]} />
              <SelectField
                name={name("unit")}
                label="Eenheid"
                options={[{ value: "", label: "Geen" }, ...unitOptions.map((unit) => ({ value: unit, label: unit }))]}
                value={line.unit}
                onValueChange={(unit) => update(line.key, { unit })}
                error={errors[name("unit")]}
              />
              <TextField name={name("priceExcl")} label="Prijs excl." required inputMode="decimal" autoComplete="off" placeholder="0,00" value={priceIn(line, "excl")} onChange={(event) => update(line.key, { price: event.target.value, priceBasis: "excl" })} error={errors[name("priceExcl")]} />
              <TextField name={name("priceIncl")} label="Prijs incl." required inputMode="decimal" autoComplete="off" placeholder="0,00" value={priceIn(line, "incl")} onChange={(event) => update(line.key, { price: event.target.value, priceBasis: "incl" })} error={errors[name("priceIncl")]} />
              <SelectField name={name("vatRate")} label="Btw" required options={vatRates} value={line.vatRate} onValueChange={(vatRate) => update(line.key, { vatRate })} error={errors[name("vatRate")]} />
            </div>
          </fieldset>
        );
      })}

      <div className="flex flex-wrap items-end gap-6">
        {products.length > 0 && (
          <div className="min-w-64 flex-1">
            <ComboboxField
              key={pickerKey}
              label="Product toevoegen"
              placeholder="Zoek een product"
              options={products.map((product) => ({ value: product.id, label: `${product.name} (${product.number})` }))}
              value=""
              onValueChange={addProduct}
            />
          </div>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...lines, newLine(defaultVatRate)], "lines")}>
          <PlusIcon data-icon="inline-start" /> Lege regel
        </Button>
      </div>

      <dl aria-label="Totalen" className="ml-auto grid w-full max-w-80 grid-cols-[1fr_auto] gap-x-8 gap-y-2 text-sm tabular-nums">
        <dt>Totaal exclusief btw</dt>
        <dd className="text-right">{formatEuro(totals.excl / 100)}</dd>
        {totals.rates.map((item) => (
          <div key={item.rate} className="col-span-2 grid grid-cols-subgrid text-muted-foreground">
            <dt>{item.rate}% btw over {formatEuro(item.excl / 100)}</dt>
            <dd className="text-right">{formatEuro(item.vat / 100)}</dd>
          </div>
        ))}
        <dt className="border-t pt-3 font-semibold">Totaal inclusief btw</dt>
        <dd className="border-t pt-3 text-right font-semibold">{formatEuro(totals.incl / 100)}</dd>
      </dl>
    </div>
  );
}

/** Haalt de hulpvelden van het formulier weg voor het opslaan. */
export function toLineValues(lines: EditableLine[]): LineValues[] {
  return lines.map(({ productId, description, quantity, unit, price, priceBasis, vatRate }) => ({ productId, description, quantity, unit, price, priceBasis, vatRate }));
}

export function toEditableLines(lines: LineValues[]): EditableLine[] {
  return lines.map((line, index) => ({ ...line, key: String(index) }));
}
