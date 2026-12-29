import type { Product } from "@/types/domain";

const MOCK_PRODUCTS: Product[] = [
  {
    id: "PRD-2026-001",
    name: "Consultancy Uur",
    shortDescription: "Strategisch IT advies",
    longDescription: "Uitgebreid strategisch advies voor cloud migraties en software architectuur.",
    unit: "uur",
    groupId: "GRP-DIENST",
    priceInclVat: 181.50,
    priceExclVat: 150.00,
    vatRate: 21,
    isActive: true,
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "PRD-2026-002",
    name: "Hosting Pakket Pro",
    shortDescription: "VPS server met SSD",
    longDescription: "Managed VPS inclusief dagelijkse backups en 24/7 monitoring.",
    unit: "stuk",
    groupId: "GRP-ABO",
    priceInclVat: 59.95,
    priceExclVat: 49.55,
    vatRate: 21,
    isActive: true,
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "PRD-2026-003",
    name: "Oude licentie - Vervallen",
    shortDescription: "Oud lokaal pakket",
    unit: "stuk",
    groupId: "GRP-SOFT",
    priceInclVat: 1000.00,
    priceExclVat: 826.45,
    vatRate: 21,
    isActive: false,
    isArchived: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export class MockProductRepo {
  private products: Product[] = [...MOCK_PRODUCTS];

  async list(): Promise<Product[]> {
    return new Promise((resolve) => {
      setTimeout(() => resolve([...this.products]), 400); // net doen alsof het laadt
    });
  }

  async create(data: Partial<Product>): Promise<Product> {
    const nextId = "PRD-2026-" + String(this.products.length + 1).padStart(3, "0");
    const newProduct: Product = {
      id: nextId,
      name: data.name || "",
      shortDescription: data.shortDescription || "",
      longDescription: data.longDescription || "",
      unit: data.unit || "stuk",
      groupId: data.groupId,
      priceExclVat: data.priceExclVat || 0,
      priceInclVat: data.priceInclVat || 0,
      vatRate: data.vatRate || 21,
      isActive: data.isActive !== undefined ? data.isActive : true,
      isArchived: data.isArchived !== undefined ? data.isArchived : false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    this.products = [newProduct, ...this.products];
    return new Promise((resolve) => setTimeout(() => resolve(newProduct), 500));
  }

  async update(id: string, data: Partial<Product>): Promise<Product> {
    const index = this.products.findIndex(p => p.id === id);
    if(index === -1) throw new Error("Product niet gevonden");
    
    const updated = {
      ...this.products[index],
      ...data,
      updatedAt: new Date().toISOString()
    };
    this.products[index] = updated;
    
    return new Promise((resolve) => setTimeout(() => resolve(updated), 500));
  }
}
