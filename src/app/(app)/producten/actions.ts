"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { invoiceLine, product, productGroup, productUnit, quoteLine } from "@/db/schema";
import { refused } from "@/lib/access";
import type { FormResult } from "@/lib/form-result";
import { IMAGE_ERROR } from "@/lib/image-rules";
import { deleteImage, storeImage } from "@/lib/images";
import { requireOrganization } from "@/lib/session";
import { takeNextNumber } from "@/lib/settings";

import { parseProduct } from "./product";

const gone: FormResult = { ok: false, message: "Dit product bestaat niet meer." };

export async function saveProduct(id: string | null, data: FormData): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  const organizationId = organization.id;
  if (id !== null && !z.uuid().safeParse(id).success) return gone;
  const parsed = parseProduct(data);
  if (!parsed.ok) return parsed;
  const { fields } = parsed;

  if (fields.groupId) {
    const [group] = await db
      .select({ id: productGroup.id })
      .from(productGroup)
      .where(and(eq(productGroup.id, fields.groupId), eq(productGroup.organizationId, organizationId)));
    if (!group) return { ok: false, errors: { groupId: "Deze groep bestaat niet meer." } };
  }

  if (fields.unitId) {
    const [unit] = await db
      .select({ id: productUnit.id })
      .from(productUnit)
      .where(and(eq(productUnit.id, fields.unitId), eq(productUnit.organizationId, organizationId)));
    if (!unit) return { ok: false, errors: { unitId: "Deze eenheid bestaat niet meer." } };
  }

  const upload = data.get("image");
  let newImageId: string | null = null;
  if (upload instanceof File && upload.size > 0) {
    newImageId = await storeImage("producten", upload);
    if (!newImageId) return { ok: false, errors: { image: IMAGE_ERROR } };
  }
  const image = newImageId ? { imageId: newImageId } : data.has("imageRemoved") ? { imageId: null } : {};

  // Eerst de database, dan pas de oude afbeelding weg. Mislukt het opslaan, dan verdwijnt alleen de nieuwe.
  let result: { saved: boolean; oldImageId: string | null };
  try {
    result = await db.transaction(async (tx) => {
      if (!id) {
        const number = await takeNextNumber(tx, organizationId, "product", async (candidate) => {
          const [taken] = await tx
            .select({ id: product.id })
            .from(product)
            .where(and(eq(product.organizationId, organizationId), eq(product.number, candidate)));
          return Boolean(taken);
        });
        await tx.insert(product).values({ ...fields, ...image, organizationId, number });
        return { saved: true, oldImageId: null };
      }
      const where = and(eq(product.id, id), eq(product.organizationId, organizationId));
      const [existing] = await tx.select({ imageId: product.imageId }).from(product).where(where).for("update");
      if (!existing) return { saved: false, oldImageId: null };
      await tx.update(product).set({ ...fields, ...image }).where(where);
      return { saved: true, oldImageId: "imageId" in image ? existing.imageId : null };
    });
  } catch (error) {
    if (newImageId) await deleteImage("producten", newImageId);
    throw error;
  }

  if (!result.saved) {
    if (newImageId) await deleteImage("producten", newImageId);
    return gone;
  }
  if (result.oldImageId) await deleteImage("producten", result.oldImageId);
  revalidatePath("/producten");
  return { ok: true };
}

export async function deleteProduct(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!z.uuid().safeParse(id).success) return gone;
  const [deleted] = await db.transaction(async (tx) => {
    // Regels van offertes en facturen houden hun eigen tekst en prijs; alleen de verwijzing vervalt.
    await tx.update(invoiceLine).set({ productId: null }).where(and(eq(invoiceLine.productId, id), eq(invoiceLine.organizationId, organization.id)));
    await tx.update(quoteLine).set({ productId: null }).where(and(eq(quoteLine.productId, id), eq(quoteLine.organizationId, organization.id)));
    return tx
      .delete(product)
      .where(and(eq(product.id, id), eq(product.organizationId, organization.id)))
      .returning({ imageId: product.imageId });
  });
  if (!deleted) return gone;
  if (deleted.imageId) await deleteImage("producten", deleted.imageId);
  revalidatePath("/producten");
  return { ok: true };
}
