import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { Plus, Users, Landmark, FileText, MapPin } from "lucide-react";
import type { Customer } from "@/types/domain";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { customerFormSchema, type CustomerFormValues } from "@/lib/validation/customer-schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

export function CustomerForm({ onSubmit, initialData }: { onSubmit: (data: Partial<Customer>) => void, initialData?: Customer }) {
  const [, setActiveTab] = useState("general");
  
  // 1. Initialiseer React Hook Form met de Zod Resolver (Zod checkt de logica voor we submitten)
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      companyName: initialData?.companyName || "",
      email: initialData?.email || "",
      phone: initialData?.phone || "",
      website: initialData?.website || "",
      groupId: initialData?.groupId || "GRP-001",
      address: {
        street: initialData?.address.street || "",
        houseNumber: initialData?.address.houseNumber || "",
        zipCode: initialData?.address.zipCode || "",
        city: initialData?.address.city || "",
        country: initialData?.address.country || "NL",
      },
      contacts: initialData?.contacts || [
        {
          salutation: "Dhr.",
          firstName: "",
          lastName: "",
          email: "",
          mobile: "",
          isPrimary: true,
        }
      ],
      bankDetails: {
        cocNumber: initialData?.cocNumber || "",
        vatNumber: initialData?.vatNumber || "",
        accountHolderName: initialData?.bankDetails?.accountHolderName || "",
        iban: initialData?.bankDetails?.iban || "",
        bankName: initialData?.bankDetails?.bankName || "",
        bicSwift: initialData?.bankDetails?.bicSwift || "",
      },
      internalNotes: initialData?.internalNotes || ""
    },
  });

  // 2. Beheer de dynamische input-lijst van Contactpersonen
  const { fields, append, remove } = useFieldArray({
    name: "contacts",
    control: form.control,
  });

  // 3. Afvang functie: Wordt alleen gecalld door React Hook Form als álle form validaties passeren!
  const handleSubmit = (values: CustomerFormValues) => {
    console.log("Valide Form Data is succesvol samengesteld door RHF & Zod!", values);
    onSubmit(values as Partial<Customer>);
  };

  return (
    <Form {...form}>
      <form id="customer-form" className="space-y-8" onSubmit={form.handleSubmit(handleSubmit)} noValidate>
        {/* SECTIE: TABS MENU (Sera Typografisch Stijl) */}
      <Tabs onValueChange={setActiveTab}>
        <TabsList className="mb-8">
          <TabsTrigger value="general"><Users className="w-3 h-3 mr-2" /> Algemeen</TabsTrigger>
          <TabsTrigger value="address"><MapPin className="w-3 h-3 mr-2" /> Adres</TabsTrigger>
          <TabsTrigger value="financial"><Landmark className="w-3 h-3 mr-2" /> Financieel</TabsTrigger>
          <TabsTrigger value="notes"><FileText className="w-3 h-3 mr-2" /> Notities</TabsTrigger>
        </TabsList>

        <div className="space-y-6">
          {/* TAB 1: ALGEMEEN */}
          <TabsContent value="general" className="space-y-8 mt-0 focus-visible:ring-0">
            <div className="grid grid-cols-2 gap-x-12 gap-y-8 mt-2">
              <div className="col-span-2 space-y-3">
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">BEDRIJFSNAAM / NAAM</FormLabel>
                      <FormControl>
                        <Input {...field} className="bg-background border border-border min-h-[44px] rounded-none" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">HOOFD E-MAILADRES</Label>
                <Input type="email" className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>

              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">ALGEMEEN TELEFOONNUMMER</Label>
                <Input type="tel" className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">WEBSITE</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              
              <div className="space-y-3">
                <FormField
                  control={form.control}
                  name="groupId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">KLANTGROEP</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full min-h-[44px] rounded-none border border-border bg-background px-4">
                            <SelectValue placeholder="Kies een groep">
                              {field.value === "GRP-001" ? "Groep 001 - B2B MKB" : 
                               field.value === "GRP-002" ? "Groep 002 - Particulieren" : 
                               field.value === "GRP-003" ? "Groep 003 - VIP" : "KIES EEN GROEP"}
                            </SelectValue>
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-none">
                          <SelectItem className="rounded-none" value="GRP-001">Groep 001 - B2B MKB</SelectItem>
                          <SelectItem className="rounded-none" value="GRP-002">Groep 002 - Particulieren</SelectItem>
                          <SelectItem className="rounded-none" value="GRP-003">Groep 003 - VIP</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* SECTIE: CONTACTPERSONEN IN GENRAL TAB */}
            <div className="pt-10 mb-4 pb-2 border-b border-border flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Contactpersonen</h3>
              <TooltipProvider >
                <Tooltip>
                  <TooltipTrigger >
                    <Button type="button" variant="outline" size="sm" className="h-auto py-2.5 w-9 px-0 rounded-none border-border hover:bg-accent bg-background text-[9px] uppercase tracking-widest transition-colors">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="rounded-none bg-foreground text-background">
                    <p className="text-[10px] tracking-widest uppercase font-bold">EXTRA CONTACT TOEVOEGEN</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            
            <div className="space-y-4">
              {/* Dummy primary contact form row */}
              <div className="grid grid-cols-1 gap-4 border border-border p-4 bg-muted/50 relative group">
                <div className="absolute top-0 right-0 bg-foreground text-background text-[8px] uppercase tracking-widest px-2 py-1 font-bold z-10">Hoofdcontact</div>
                
                {/* Regel 1 */}
                <div className="grid grid-cols-2 gap-4 items-start pt-2">
                  <div className="col-span-1 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Functie</Label>
                    <Input className="bg-background border border-border flex w-full h-[44px] min-h-[44px] rounded-none box-border" />
                  </div>
                  <div className="col-span-1 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Afdeling</Label>
                    <Input className="bg-background border border-border flex w-full h-[44px] min-h-[44px] rounded-none box-border" />
                  </div>
                </div>

                {/* Regel 2 */}
                <div className="grid grid-cols-12 gap-4 items-start">
                  <div className="col-span-2 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Aanhef</Label>
                    <Select>
                      <SelectTrigger className="bg-background border border-border w-full flex h-[44px] min-h-[44px] px-4 rounded-none box-border m-0"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-none">
                        <SelectItem className="rounded-none" value="dhr">Dhr.</SelectItem>
                        <SelectItem className="rounded-none" value="mevr">Mevr.</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-5 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Voornaam</Label>
                    <Input className="bg-background border border-border flex w-full h-[44px] min-h-[44px] rounded-none box-border" />
                  </div>
                  <div className="col-span-5 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Achternaam</Label>
                    <Input className="bg-background border border-border flex w-full h-[44px] min-h-[44px] rounded-none box-border" />
                  </div>
                </div>

                {/* Regel 3 */}
                <div className="grid grid-cols-2 gap-4 items-start">
                  <div className="col-span-1 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">E-mailadres</Label>
                    <Input className="bg-background border border-border flex w-full h-[44px] min-h-[44px] rounded-none box-border" />
                  </div>
                  <div className="col-span-1 space-y-2">
                    <Label className="text-[9px] tracking-widest uppercase font-bold text-muted-foreground">Telefoon</Label>
                    <Input className="bg-background border border-border flex w-full h-[44px] min-h-[44px] rounded-none box-border" />
                  </div>
                </div>
              </div>
            </div>

          </TabsContent>

          {/* TAB 2: ADRES */}
          <TabsContent value="address" className="space-y-8 mt-0 focus-visible:ring-0">
             <div className="grid grid-cols-6 gap-x-8 gap-y-8 mt-2">
              <div className="col-span-4 space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">STRAAT</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              <div className="col-span-2 space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">HUISNUMMER</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              <div className="col-span-2 space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">POSTCODE</Label>
                <Input className="bg-background border border-border min-h-[44px] uppercase rounded-none" />
              </div>
              <div className="col-span-4 space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">STAD / PLAATS</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              <div className="col-span-6 space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">LAND</Label>
                <Select>
                  <SelectTrigger className="h-10 rounded-none border border-border bg-background px-4">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NL">Nederland</SelectItem>
                    <SelectItem value="BE">België</SelectItem>
                    <SelectItem value="DE">Duitsland</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: FINANCIEEL & KVK */}
          <TabsContent value="financial" className="space-y-8 mt-0 focus-visible:ring-0">
             <div className="grid grid-cols-2 gap-x-12 gap-y-8 mt-2">
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">KVK NUMMER</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">BTW NUMMER</Label>
                <Input className="bg-background border border-border min-h-[44px] uppercase rounded-none" />
              </div>

              <div className="col-span-2 pt-6 border-t border-border/30">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground mb-6">Bankgegevens</h3>
              </div>

              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">IBAN REKENINGNUMMER</Label>
                <Input className="bg-background border border-border min-h-[44px] uppercase rounded-none" />
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">TENAAMSTELLING (HOUDER)</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">NAAM BANK</Label>
                <Input className="bg-background border border-border min-h-[44px] rounded-none" />
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">BIC/SWIFT (Voor internationaal)</Label>
                <Input className="bg-background border border-border min-h-[44px] uppercase rounded-none" />
              </div>
            </div>
          </TabsContent>

          {/* TAB 4: NOTITIES */}
          <TabsContent value="notes" className="space-y-8 mt-0 focus-visible:ring-0">
            <div className="space-y-3 mt-2">
              <Label className="text-[10px] tracking-[0.2em] uppercase font-bold text-muted-foreground">INTERNE NOTITIES</Label>
              <Textarea 
                placeholder="Bijzonderheden over deze klant..." 
                className="min-h-[250px] resize-none rounded-none border border-border bg-background p-4 focus-visible:ring-0 focus-visible:border-foreground tracking-wide text-sm" 
              />
              <p className="text-[10px] text-muted-foreground/70 uppercase">Deze notities zijn enkel voor intern beheer en verschijnen nooit op offetes of facturen.</p>
            </div>
          </TabsContent>

        </div>
      </Tabs>
      </form>
    </Form>
  );
}