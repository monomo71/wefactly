import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Package, AlignLeft, Euro } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { productFormSchema, type ProductFormValues } from "@/lib/validation/product-schema";
import type { Product } from "@/types/domain";

export function ProductForm({ onSubmit, initialData }: { onSubmit: (data: Partial<Product>) => void, initialData?: Product }) {
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      id: initialData?.id || "PRD-CONCEPT", 
      name: initialData?.name || "",
      shortDescription: initialData?.shortDescription || "",
      longDescription: initialData?.longDescription || "",
      unit: initialData?.unit || "stuk",
      groupId: initialData?.groupId || "webshop",
      priceExclVat: initialData?.priceExclVat || 0,
      priceInclVat: initialData?.priceInclVat || 0,
      vatRate: initialData?.vatRate || 21,
      isActive: initialData?.isActive ?? true,
    }
  });

  const { watch, setValue } = form;
  
  // Real-time calculation logic for VAT / Excl / Incl
  const priceExcl = watch("priceExclVat");
  const priceIncl = watch("priceInclVat");
  const vatRate = watch("vatRate");
  
  const [lastEdited, setLastEdited] = useState<"excl" | "incl">("excl");

  useEffect(() => {
    if (lastEdited === "excl") {
      const calculatedIncl = parseFloat((priceExcl * (1 + vatRate / 100)).toFixed(2));
      if (priceIncl !== calculatedIncl) {
        setValue("priceInclVat", calculatedIncl, { shouldValidate: true });
      }
    } else if (lastEdited === "incl") {
      const calculatedExcl = parseFloat((priceIncl / (1 + vatRate / 100)).toFixed(2));
      if (priceExcl !== calculatedExcl) {
        setValue("priceExclVat", calculatedExcl, { shouldValidate: true });
      }
    }
  }, [priceExcl, priceIncl, vatRate, lastEdited, setValue]);

  // Handler for format input numbers
  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>, fieldName: "priceExclVat" | "priceInclVat") => {
    setLastEdited(fieldName === "priceExclVat" ? "excl" : "incl");
    const val = parseFloat(e.target.value.replace(',', '.'));
    setValue(fieldName, isNaN(val) ? 0 : val);
  };

  return (
    <Form {...form}>
      <form id="product-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 pb-10">
        
        {/* TABS STYLING ZOALS BIJ KLANTEN */}
        <Tabs defaultValue="algemeen" className="w-full">
        <TabsList className="mb-8">
          <TabsTrigger value="algemeen"><Package className="w-3 h-3 mr-2" /> Algemeen</TabsTrigger>
          <TabsTrigger value="omschrijving"><AlignLeft className="w-3 h-3 mr-2" /> Omschrijving</TabsTrigger>
          <TabsTrigger value="financieel"><Euro className="w-3 h-3 mr-2" /> Prijzen & BTW</TabsTrigger>
        </TabsList>

        <div className="space-y-6">
          <TabsContent value="algemeen" className="space-y-8 mt-0 focus-visible:ring-0">
              
              <div className="space-y-4">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground border-b border-border pb-2">Basisgegevens</h3>
                
                <div className="grid grid-cols-12 gap-4 items-start">
                  <FormField control={form.control} name="id" render={({ field }) => (
                    <FormItem className="col-span-3">
                      <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Productnr.</FormLabel>
                      <FormControl>
                        <Input readOnly disabled className="bg-muted border border-border min-h-[44px] rounded-none opacity-50" {...field} />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem className="col-span-9">
                      <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Productnaam</FormLabel>
                      <FormControl>
                        <Input className="bg-background border border-border min-h-[44px] rounded-none" {...field} />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-2 gap-4 items-start">
                  <FormField control={form.control} name="groupId" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Productgroep</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="bg-background border border-border w-full flex h-[44px] px-4 rounded-none box-border m-0">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-none border-border">
                          <SelectItem className="rounded-none" value="webshop">Webshop</SelectItem>
                          <SelectItem className="rounded-none" value="diensten">Diensten</SelectItem>
                          <SelectItem className="rounded-none" value="fysiek">Fysiek Product</SelectItem>
                          <SelectItem className="rounded-none" value="digitaal">Downloadbaar</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="unit" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Eenheid</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="bg-background border border-border w-full flex h-[44px] px-4 rounded-none box-border m-0">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-none border-border">
                          <SelectItem className="rounded-none" value="stuk">Stuk</SelectItem>
                          <SelectItem className="rounded-none" value="uur">Uur</SelectItem>
                          <SelectItem className="rounded-none" value="liter">Liter</SelectItem>
                          <SelectItem className="rounded-none" value="cm">Centimeter (cm)</SelectItem>
                          <SelectItem className="rounded-none" value="m3">Kubieke meter (m³)</SelectItem>
                          <SelectItem className="rounded-none" value="kg">Kilogram (kg)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )} />
                </div>
              </div>

            </TabsContent>

            <TabsContent value="omschrijving" className="m-0 space-y-6">
              <div className="space-y-4">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground border-b border-border pb-2">Teksten voor offertes & facturen</h3>
                
                <FormField control={form.control} name="shortDescription" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Korte omschrijving (1 regel)</FormLabel>
                    <FormControl>
                      <Input className="bg-background border border-border min-h-[44px] rounded-none" {...field} />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )} />

                <FormField control={form.control} name="longDescription" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Uitgebreide beschrijving</FormLabel>
                    <FormControl>
                      <Textarea className="bg-background border border-border min-h-[120px] rounded-none resize-none" {...field} />
                    </FormControl>
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )} />
              </div>
            </TabsContent>

            <TabsContent value="financieel" className="m-0 space-y-6">
              <div className="space-y-4">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground border-b border-border pb-2">Prijs & BTW (Auto-calculatie)</h3>
                
                <div className="grid grid-cols-12 gap-4 items-start">
                  
                  <FormField control={form.control} name="vatRate" render={({ field }) => (
                    <FormItem className="col-span-4">
                      <FormLabel className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">BTW Tarief</FormLabel>
                      <Select value={field.value.toString()} onValueChange={(v) => field.onChange(parseInt(v))}>
                        <FormControl>
                          <SelectTrigger className="bg-background border border-border w-full flex h-[44px] px-4 rounded-none box-border m-0">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-none border-border">
                          <SelectItem className="rounded-none" value="21">21% (Hoog - NL)</SelectItem>
                          <SelectItem className="rounded-none" value="9">9% (Laag - NL)</SelectItem>
                          <SelectItem className="rounded-none" value="6">6% (Historisch/Overig)</SelectItem>
                          <SelectItem className="rounded-none" value="0">0% (Vrijgesteld/Export)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )} />

                  <div className="col-span-4 space-y-2">
                    <label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground block text-left">Prijs Excl. BTW</label>
                    <div className="relative">
                      <div className="absolute left-0 top-0 bottom-0 w-10 flex items-center justify-center bg-muted border-y border-l border-border text-muted-foreground text-xs font-bold">
                        €
                      </div>
                      <Input 
                        type="number" 
                        step="0.01"
                        value={priceExcl || ''}
                        onChange={(e) => handlePriceChange(e, "priceExclVat")}
                        className="bg-background border border-border min-h-[44px] rounded-none pl-12" 
                      />
                    </div>
                  </div>

                  <div className="col-span-4 space-y-2">
                    <label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground block text-left">Prijs Incl. BTW</label>
                    <div className="relative">
                      <div className="absolute left-0 top-0 bottom-0 w-10 flex items-center justify-center bg-muted border-y border-l border-border text-muted-foreground text-xs font-bold">
                        €
                      </div>
                      <Input 
                        type="number" 
                        step="0.01"
                        value={priceIncl || ''}
                        onChange={(e) => handlePriceChange(e, "priceInclVat")}
                        className="bg-background border border-border min-h-[44px] rounded-none pl-12" 
                      />
                    </div>
                  </div>

                </div>
                
                <p className="text-[10px] text-muted-foreground pt-4 max-w-sm leading-relaxed">
                  * Prijzen worden automatisch aan elkaar gekoppeld. Vul één van de twee in en de andere zal worden berekend op basis van het gekozen BTW tarief.
                </p>

              </div>
            </TabsContent>
          </div>
        </Tabs>

      </form>
    </Form>
  );
}
