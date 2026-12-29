import { sql } from "drizzle-orm";
import { foreignKey, index, integer, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { organization } from "./auth";

const organizationId = () =>
  text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};

export const productGroup = pgTable(
  "product_group",
  { id: uuid("id").primaryKey().defaultRandom(), organizationId: organizationId(), name: text("name").notNull(), ...timestamps },
  (table) => [
    unique("product_group_org_id_key").on(table.organizationId, table.id),
    uniqueIndex("product_group_org_name_key").on(table.organizationId, sql`lower(${table.name})`),
  ],
);

/** Waarin je een product telt, zoals stuk of uur. */
export const productUnit = pgTable(
  "product_unit",
  { id: uuid("id").primaryKey().defaultRandom(), organizationId: organizationId(), name: text("name").notNull(), ...timestamps },
  (table) => [
    unique("product_unit_org_id_key").on(table.organizationId, table.id),
    uniqueIndex("product_unit_org_name_key").on(table.organizationId, sql`lower(${table.name})`),
  ],
);

export const product = pgTable(
  "product",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    /** Zichtbaar productnummer. Verwijs in andere tabellen altijd naar `id`. */
    number: text("number").notNull(),
    name: text("name").notNull(),
    description: text("description").default("").notNull(),
    groupId: uuid("group_id"),
    unitId: uuid("unit_id"),
    /** Vier decimalen, zodat een ronde prijs inclusief btw precies terug te rekenen is. */
    priceExcl: numeric("price_excl", { precision: 12, scale: 4 }).notNull(),
    priceIncl: numeric("price_incl", { precision: 12, scale: 2 }).notNull(),
    /** Welke prijs is ingevuld. De andere is berekend. */
    priceBasis: text("price_basis", { enum: ["excl", "incl"] }).default("excl").notNull(),
    vatRate: integer("vat_rate").notNull(),
    /** Hoogste aantal per regel op een offerte of factuur. Leeg betekent: geen maximum. */
    maxQuantity: integer("max_quantity"),
    /** Naam van het bestand in de opslag, zie lib/product-images. */
    imageId: uuid("image_id"),
    ...timestamps,
  },
  (table) => [
    unique("product_org_id_key").on(table.organizationId, table.id),
    unique("product_org_number_key").on(table.organizationId, table.number),
    unique("product_image_key").on(table.imageId),
    index("product_group_idx").on(table.groupId),
    index("product_unit_idx").on(table.unitId),
    foreignKey({
      name: "product_group_fk",
      columns: [table.organizationId, table.groupId],
      foreignColumns: [productGroup.organizationId, productGroup.id],
    }),
    foreignKey({
      name: "product_unit_fk",
      columns: [table.organizationId, table.unitId],
      foreignColumns: [productUnit.organizationId, productUnit.id],
    }),
  ],
);
