import { useState, useEffect } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { SlideOver, SlideOverContent } from "@/components/ui/slideover/SlideOver";
import { ProductForm } from "./components/ProductForm";
import { ProductTable } from "./components/ProductTable";
import { KpiTiles } from "@/components/ui/kpi-tiles";
import { MockProductRepo } from "@/lib/db/mock-product-repo";
import type { Product } from "@/types/domain";

const repo = new MockProductRepo();

export default function ProductsPage() {
  const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadProducts = async () => {
    setIsLoading(true);
    const data = await repo.list();
    setProducts(data);
    setIsLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleSave = async (data: Partial<Product>) => {
    await repo.create({
      name: data.name || "Nieuw Product",
      shortDescription: data.shortDescription || "",
      longDescription: data.longDescription || "",
      unit: data.unit || "stuk",
      groupId: data.groupId || "GRP-000",
      priceExclVat: data.priceExclVat || 0,
      priceInclVat: data.priceInclVat || 0,
      vatRate: data.vatRate || 21,
      isActive: data.isActive !== undefined ? data.isActive : true,
      isArchived: false,
    });
    
    await loadProducts();
    setIsSlideOverOpen(false);
  };

  return (
    <div className="min-h-full pb-10">
      <PageHeader 
        title="Producten" 
        description="Catalogus, diensten en tarieven"
        actions={
          <Button 
            onClick={() => setIsSlideOverOpen(true)}
            variant="default" 
            className="uppercase tracking-widest font-bold text-[10px] h-8 px-6 rounded-none hover:bg-primary/90 transition-all border-b border-primary-foreground/30 hover:border-primary-foreground"
          >
            <Plus className="mr-2 h-3.5 w-3.5" strokeWidth={2.5} /> NIEUW PRODUCT
          </Button>
        }
      />
      
      <div className="px-12 py-8 w-full">
        <KpiTiles items={[
          { label: "TOTAAL PRODUCTEN", value: "142", trend: "~ 3 Nieuw deze maand", trendUp: true },
          { label: "ACTIEF", value: "128", trend: "~ 90% van totaal", trendUp: true },
          { label: "BEST VERKOCHT", value: "Consultancy", trend: "~ 42x afgelopen maand", trendUp: true },
          { label: "ARCHIEF", value: "14", trend: "~ Uitgefaseerd", trendUp: false }
        ]} />
      </div>

      <div className="px-12 py-4">
        <ProductTable products={products} isLoading={isLoading} />
      </div>

      <SlideOver open={isSlideOverOpen} onOpenChange={setIsSlideOverOpen}>
        <SlideOverContent 
          title="Nieuw Product" 
          subtitle="Voer de product of dienst specificaties in"
          footer={
            <div className="flex gap-4 w-full justify-end items-center">
              <Button 
                variant="outline" 
                onClick={() => setIsSlideOverOpen(false)}
                className="uppercase tracking-widest font-bold text-[10px] h-8 px-6 rounded-none text-muted-foreground border-border hover:bg-accent/50 transition-all bg-background"
              >
                Annuleren
              </Button>
              <Button 
                type="submit"
                form="product-form"
                className="uppercase tracking-widest font-bold text-[10px] h-8 px-6 rounded-none hover:bg-primary/90 transition-all border-b border-primary-foreground/30 hover:border-primary-foreground"
              >
                Opslaan
              </Button>
            </div>
          }
        >
          {isSlideOverOpen && (
            <ProductForm onSubmit={handleSave} />
          )}
        </SlideOverContent>
      </SlideOver>
    </div>
  );
}
