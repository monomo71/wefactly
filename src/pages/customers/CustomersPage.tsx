import { useState, useEffect } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Plus, Save } from "lucide-react";
import { SlideOver, SlideOverContent } from "@/components/ui/slideover/SlideOver";
import { CustomerForm } from "./components/CustomerForm";
import { CustomerTable } from "./components/CustomerTable";
import { KpiTiles } from "@/components/ui/kpi-tiles";
import { MockCustomerRepo } from "@/lib/db/mock-customer-repo";
import type { Customer } from "@/types/domain";

// Instantieer het "neppe" interne geheugen database
const repo = new MockCustomerRepo();

export default function CustomersPage() {
  const [isSlideOverOpen, setIsSlideOverOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Haal klanten op wanneer de pagina de eerste keer opent
  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    setIsLoading(true);
    const data = await repo.list();
    setCustomers(data);
    setIsLoading(false);
  };

  const handleSave = async (data: Partial<Customer>) => {
    // Bewaar een nieuwe klant in de Mock Database zodat we weergave kunnen opslaan en refreshen
    await repo.create({
      companyName: data.companyName || "Nieuwe Mock Klant",
      email: data.email || "info@voorbeeld.nl",
      groupId: "GRP-001",
      contacts: [],
      address: { street: "", houseNumber: "", zipCode: "", city: "", country: "NL" }
    });
    
    await loadCustomers();
    setIsSlideOverOpen(false);
  };

  return (
    <div className="min-h-full pb-10">
      <PageHeader 
        title="Klanten" 
        description="Klantenbestand & relatiebeheer"
        actions={
          <Button 
            onClick={() => setIsSlideOverOpen(true)}
            variant="default" 
            className="uppercase tracking-widest font-bold text-[10px] h-8 px-6 rounded-none hover:bg-primary/90 transition-all border-b border-primary-foreground/30 hover:border-primary-foreground"
          >
            <Plus className="mr-2 h-3.5 w-3.5" strokeWidth={2.5} /> NIEUWE KLANT
          </Button>
        }
      />
      
      <div className="px-12 py-8 w-full">
        <KpiTiles items={[
          { label: "TOTAAL KLANTEN", value: "842", trend: "~ 12 Nieuw deze maand", trendUp: true },
          { label: "ACTIEVE KLANTEN", value: "731", trend: "~ 86.8% Actiegrg.", trendUp: true },
          { label: "GEM. WO WINST", value: "€ 1.482", trend: "~ +8% t.o.v. vorig jaar", trendUp: true },
          { label: "OPZEGGINGEN", value: "2.1%", trend: "~ -0.4% t.o.v vorig jaar", trendUp: false }
        ]} />
      </div>

      <div className="px-12 py-4">
        <CustomerTable customers={customers} isLoading={isLoading} />
      </div>

      {/* 60% SLIDEOVER FORMULIER */}
      <SlideOver open={isSlideOverOpen} onOpenChange={setIsSlideOverOpen}>
        <SlideOverContent 
          title="Nieuwe Klant" 
          subtitle="Voer de bedrijfsgegevens en contactpersonen in"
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
                form="customer-form"
                className="uppercase tracking-widest font-bold text-[10px] h-8 px-6 rounded-none hover:bg-primary/90 transition-all border-b border-primary-foreground/30 hover:border-primary-foreground"
              >
                Opslaan
              </Button>
            </div>
          }
        >
          {isSlideOverOpen && (
            <CustomerForm onSubmit={handleSave} />
          )}
        </SlideOverContent>
      </SlideOver>
    </div>
  );
}
