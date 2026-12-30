"use client";

import Image from "next/image";
import { PencilIcon } from "lucide-react";

import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import { formatEuro } from "@/lib/price";

import { imageUrl, type Product } from "./product";

type ProductCardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  group: string;
  unit: string;
  onEdit: (product: Product) => void;
};

/** Alle gegevens van een product op één kaart. */
export function ProductCard({ open, onOpenChange, product, group, unit, onEdit }: ProductCardProps) {
  return (
    <ViewPanel
      open={open}
      onOpenChange={onOpenChange}
      title={product?.name ?? ""}
      description={product?.number ?? ""}
      actions={
        product && (
          <Button size="sm" onClick={() => onEdit(product)}>
            <PencilIcon data-icon="inline-start" /> Bewerken
          </Button>
        )
      }
    >
      {product && (
        <>
          {product.imageId && (
            <div className="relative mb-12 h-72 border bg-muted">
              <Image src={imageUrl(product.imageId, "groot")} alt={product.name} fill unoptimized className="object-contain" />
            </div>
          )}
          <DetailSection title="Prijs">
            <DetailList
              items={[
                { label: "Exclusief btw", value: formatEuro(product.priceExcl) },
                { label: "Inclusief btw", value: formatEuro(product.priceIncl) },
                { label: "Btw", value: `${product.vatRate}%` },
                { label: "Eenheid", value: unit },
              ]}
            />
          </DetailSection>
          <DetailSection title="Product">
            <DetailList
              items={[
                { label: "Productgroep", value: group },
                { label: "Maximale hoeveelheid", value: product.maxQuantity ?? "Geen maximum" },
                { label: "Omschrijving", value: product.description, wide: true },
              ]}
            />
          </DetailSection>
        </>
      )}
    </ViewPanel>
  );
}
