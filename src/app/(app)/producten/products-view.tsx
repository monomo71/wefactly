"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { EyeIcon, ImageIcon, PackageIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { GroupFilter } from "@/components/template/group-filter";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { Button } from "@/components/ui/button";
import { formatEuro } from "@/lib/price";

import { deleteProduct } from "./actions";
import { imageUrl, type Product, type ProductGroup, type ProductUnit } from "./product";
import { ProductCard } from "./product-card";
import { ProductPanel } from "./product-panel";

type ProductsViewProps = { products: Product[]; groups: ProductGroup[]; units: ProductUnit[]; defaultVatRate: number };

export function ProductsView({ products, groups, units, defaultVatRate }: ProductsViewProps) {
  // Een nieuw nummer per keer openen geeft elk paneel een schone start.
  const [panel, setPanel] = useState<{ open: boolean; key: number; product: Product | null }>({ open: false, key: 0, product: null });
  const [viewer, setViewer] = useState<{ open: boolean; product: Product | null }>({ open: false, product: null });
  const [groupFilter, setGroupFilter] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [, startTransition] = useTransition();

  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const groupOf = (product: Product) => (product.groupId && groupNames.get(product.groupId)) || "";
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]));
  const unitOf = (product: Product) => (product.unitId && unitNames.get(product.unitId)) || "";
  const visible = groupFilter ? products.filter((product) => product.groupId === groupFilter) : products;
  const openPanel = (product: Product | null) => setPanel((current) => ({ open: true, key: current.key + 1, product }));

  const columns: Column<Product>[] = [
    {
      id: "number",
      header: "Nummer",
      cell: (product) => <span className="text-muted-foreground tabular-nums">{product.number}</span>,
      sortValue: (product) => product.number,
    },
    {
      id: "name",
      header: "Productnaam",
      cell: (product) => (
        <span className="flex items-center gap-3">
          <span className="relative flex size-9 shrink-0 items-center justify-center bg-muted">
            {product.imageId ? (
              <Image src={imageUrl(product.imageId, "klein")} alt="" fill unoptimized className="object-contain" />
            ) : (
              <ImageIcon aria-hidden className="size-4 text-muted-foreground" />
            )}
          </span>
          <span className="max-w-80 truncate font-medium">{product.name}</span>
        </span>
      ),
      sortValue: (product) => product.name,
    },
    { id: "group", header: "Groep", cell: (product) => groupOf(product) || "-", sortValue: groupOf },
    { id: "unit", header: "Eenheid", cell: (product) => unitOf(product) || "-", sortValue: unitOf },
    { id: "maxQuantity", header: "Max.", align: "right", cell: (product) => product.maxQuantity ?? "-", sortValue: (product) => product.maxQuantity ?? Infinity },
    { id: "vatRate", header: "Btw", align: "right", cell: (product) => `${product.vatRate}%`, sortValue: (product) => product.vatRate },
    { id: "priceExcl", header: "Excl. btw", align: "right", cell: (product) => formatEuro(product.priceExcl), sortValue: (product) => product.priceExcl },
    { id: "priceIncl", header: "Incl. btw", align: "right", cell: (product) => formatEuro(product.priceIncl), sortValue: (product) => product.priceIncl },
  ];

  function remove() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteProduct(deleting.id);
      setDeleteOpen(false);
      if (result.ok) toast.success("Product verwijderd");
      else toast.error(result.message);
    });
  }

  const newButton = (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuw product
    </Button>
  );

  return (
    <Page title="Producten" description="Producten, diensten en prijzen" actions={newButton}>
      <StatTiles
        stats={[
          { label: "Totaal", value: products.length },
          { label: "Productgroepen", value: groups.length },
          { label: "Zonder afbeelding", value: products.filter((product) => !product.imageId).length },
        ]}
      />
      <DataTable
        rows={visible}
        columns={columns}
        getRowId={(product) => product.id}
        getRowLabel={(product) => product.name}
        getSearchText={(product) => [product.number, product.name, product.description, groupOf(product)].join(" ")}
        searchPlaceholder="Zoek producten"
        filters={<GroupFilter label="Filter op productgroep" groups={groups} value={groupFilter} onValueChange={setGroupFilter} />}
        rowActions={[
          { label: "Bekijken", icon: EyeIcon, onClick: (product) => setViewer({ open: true, product }) },
          { label: "Bewerken", icon: PencilIcon, onClick: openPanel },
          {
            label: "Verwijderen",
            icon: Trash2Icon,
            onClick: (product) => {
              setDeleting(product);
              setDeleteOpen(true);
            },
          },
        ]}
        emptyState={
          products.length === 0 ? (
            <EmptyState icon={PackageIcon} title="Nog geen producten" description="Voeg je eerste product of dienst toe." action={newButton} />
          ) : (
            <EmptyState icon={PackageIcon} title="Geen producten" description="Er zitten nog geen producten in deze groep." />
          )
        }
      />
      <ProductCard
        open={viewer.open}
        onOpenChange={(open) => setViewer((current) => ({ ...current, open }))}
        product={viewer.product}
        group={viewer.product ? groupOf(viewer.product) : ""}
        unit={viewer.product ? unitOf(viewer.product) : ""}
        onEdit={(product) => {
          setViewer((current) => ({ ...current, open: false }));
          openPanel(product);
        }}
      />
      <ProductPanel
        key={panel.key}
        open={panel.open}
        onOpenChange={(open) => setPanel((current) => ({ ...current, open }))}
        product={panel.product}
        groups={groups}
        units={units}
        defaultVatRate={defaultVatRate}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Product verwijderen?"
        description={`${deleting?.name ?? "Dit product"} wordt definitief verwijderd.`}
        confirmLabel="Verwijderen"
        onConfirm={remove}
      />
    </Page>
  );
}
