import { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Pen, ArchiveRestore, Trash2, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlideOver, SlideOverContent } from "@/components/ui/slideover/SlideOver";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Customer } from "@/types/domain";

interface CustomerTableProps {
  customers: Customer[];
  isLoading: boolean;
}

type SortColumn = "id" | "companyName" | "contactName" | "email" | "phone";
type SortDirection = "asc" | "desc" | null;

export function CustomerTable({ customers, isLoading }: CustomerTableProps) {
  const [sortCol, setSortCol] = useState<SortColumn | null>(null);
  const [sortDir, setSortDirection] = useState<SortDirection>(null);
  const [viewCustomer, setViewCustomer] = useState<Customer | null>(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | "all">(25);

  const handleSort = (column: SortColumn) => {
    if (sortCol === column) {
      if (sortDir === "asc") setSortDirection("desc");
      else if (sortDir === "desc") { setSortCol(null); setSortDirection(null); }
    } else {
      setSortCol(column);
      setSortDirection("asc");
    }
  };

  const sortedCustomers = useMemo(() => {
    if (!sortCol || !sortDir) return customers;
    return [...customers].sort((a, b) => {
      let valA = "";
      let valB = "";
      
      switch (sortCol) {
        case "id":
          valA = a.id; valB = b.id; break;
        case "companyName":
          valA = a.companyName; valB = b.companyName; break;
        case "contactName": {
          const contactA = a.contacts.find(c => c.isPrimary) || a.contacts[0];
          const contactB = b.contacts.find(c => c.isPrimary) || b.contacts[0];
          valA = contactA ? `${contactA.firstName} ${contactA.lastName}` : "";
          valB = contactB ? `${contactB.firstName} ${contactB.lastName}` : "";
          break;
        }
        case "email":
          valA = a.email || ""; valB = b.email || ""; break;
        case "phone": {
          const contactA = a.contacts.find(c => c.isPrimary) || a.contacts[0];
          const contactB = b.contacts.find(c => c.isPrimary) || b.contacts[0];
          valA = a.mobile || contactA?.mobile || a.phone || contactA?.phone || "";
          valB = b.mobile || contactB?.mobile || b.phone || contactB?.phone || "";
          break;
        }
      }
      
      if (valA < valB) return sortDir === "asc" ? -1 : 1;
      if (valA > valB) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [customers, sortCol, sortDir]);

  const paginatedCustomers = useMemo(() => {
    if (pageSize === "all") return sortedCustomers;
    const start = (currentPage - 1) * pageSize;
    return sortedCustomers.slice(start, start + pageSize);
  }, [sortedCustomers, currentPage, pageSize]);

  const totalPages = pageSize === "all" ? 1 : Math.ceil(sortedCustomers.length / pageSize);

  const SortIcon = ({ column }: { column: SortColumn }) => {
    if (sortCol !== column) return <ArrowUpDown className="ml-2 h-3.5 w-3.5 opacity-20 group-hover:opacity-50 transition-opacity inline" />;
    if (sortDir === "asc") return <ArrowDown className="ml-2 h-3.5 w-3.5 opacity-100 inline" />;
    return <ArrowUp className="ml-2 h-3.5 w-3.5 opacity-100 inline" />;
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-[10px] tracking-widest uppercase font-bold text-muted-foreground">
        Gegevens Laden...
      </div>
    );
  }

  if (customers.length === 0) {
    return (
      <div className="min-h-[500px] w-full border border-border/40 flex flex-col items-center justify-center text-muted-foreground/50 uppercase tracking-[0.2em] text-xs font-bold bg-card/5">
        <div className="h-10 w-10 border border-muted-foreground/30 rounded-full flex items-center justify-center mb-4">
          <UsersIcon />
        </div>
        Geen klanten gevonden.
      </div>
    );
  }

  return (
    <div className="w-full relative flex flex-col">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="border-b border-border hover:bg-transparent">
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 pl-6 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[15%]"
              onClick={() => handleSort("id")}
            >
              Klantnummer <SortIcon column="id" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[20%]"
              onClick={() => handleSort("companyName")}
            >
              Bedrijfsnaam <SortIcon column="companyName" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[20%]"
              onClick={() => handleSort("contactName")}
            >
              Contactpersoon <SortIcon column="contactName" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[20%]"
              onClick={() => handleSort("email")}
            >
              E-mail <SortIcon column="email" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[15%]"
              onClick={() => handleSort("phone")}
            >
              Telefoon <SortIcon column="phone" />
            </TableHead>
            <TableHead className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-right pr-6 text-muted-foreground w-[10%]">
              Acties
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedCustomers.map((customer) => {
            const primaryContact = customer.contacts.find(c => c.isPrimary) || customer.contacts[0];
            return (
              <TableRow key={customer.id} className="border-b border-border last:border-0 group hover:bg-muted/50 transition-colors rounded-none">
                <TableCell className="font-bold text-xs tracking-widest uppercase text-muted-foreground pl-6">{customer.id}</TableCell>
                <TableCell className="text-xs font-medium text-foreground">{customer.companyName}</TableCell>
                <TableCell className="text-xs text-muted-foreground font-medium">
                  {primaryContact ? `${primaryContact.firstName} ${primaryContact.lastName}` : "-"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground font-medium">{customer.email || "-"}</TableCell>
                <TableCell className="text-xs text-muted-foreground font-medium">{customer.mobile || primaryContact?.mobile || customer.phone || primaryContact?.phone || "-"}</TableCell>
                <TableCell className="text-right pr-6 align-middle">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Tooltip>
                      <TooltipTrigger>
                        <Button variant="ghost" size="icon" onClick={() => setViewCustomer(customer)} className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-accent/50">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Bekijken</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger >
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-accent/50">
                          <Pen className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Bewerken</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger >
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-accent/50">
                          <ArchiveRestore className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Archiveren</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger >
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-destructive/10 text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Verwijderen</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between px-6 py-4 border-t border-border">
        <div className="flex items-center gap-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Rijen per pagina
          </p>
          <Select
            value={pageSize.toString()}
            onValueChange={(val) => {
              setPageSize(val === "all" ? "all" : Number(val));
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-[80px] rounded-none border-border text-xs font-medium focus:ring-0 focus:ring-offset-0">
              <SelectValue placeholder={pageSize.toString()} />
            </SelectTrigger>
            <SelectContent className="rounded-none border-border">
              <SelectItem value="25" className="rounded-none text-xs">25</SelectItem>
              <SelectItem value="50" className="rounded-none text-xs">50</SelectItem>
              <SelectItem value="100" className="rounded-none text-xs">100</SelectItem>
              <SelectItem value="200" className="rounded-none text-xs">200</SelectItem>
              <SelectItem value="all" className="rounded-none text-xs uppercase font-bold tracking-widest text-[10px]">Alles</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground ml-4">
            Tonen {pageSize === "all" ? sortedCustomers.length : Math.min((currentPage - 1) * pageSize + 1, sortedCustomers.length)} - {pageSize === "all" ? sortedCustomers.length : Math.min(currentPage * pageSize, sortedCustomers.length)} van de {sortedCustomers.length}
          </p>
        </div>
        
        {pageSize !== "all" && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-none border-border text-muted-foreground hover:text-foreground hover:bg-accent/50"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center justify-center w-8 text-[10px] font-bold tracking-widest text-foreground">
              {currentPage}
            </div>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-none border-border text-muted-foreground hover:text-foreground hover:bg-accent/50"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      <SlideOver open={!!viewCustomer} onOpenChange={(open) => !open && setViewCustomer(null)}>
        {viewCustomer && (
          <SlideOverContent 
            title="Klantgegevens" 
            subtitle="Details van de geselecteerde klant"
            footer={
              <div className="flex gap-4 w-full justify-end items-center">
                <Button 
                  variant="outline" 
                  onClick={() => setViewCustomer(null)}
                  className="uppercase tracking-widest font-bold text-[10px] h-8 px-6 rounded-none text-muted-foreground border-border hover:bg-accent/50 transition-all bg-background"
                >
                  Sluiten
                </Button>
              </div>
            }
          >
            <div className="space-y-6">
              <div className="space-y-1">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Algemeen</h3>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Bedrijfsnaam</p>
                    <p className="text-sm font-medium">{viewCustomer.companyName}</p>
                  </div>
                  {viewCustomer.cocNumber && (
                    <div>
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">KVK Nummer</p>
                      <p className="text-sm font-medium">{viewCustomer.cocNumber}</p>
                    </div>
                  )}
                  {viewCustomer.vatNumber && (
                    <div>
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">BTW Nummer</p>
                      <p className="text-sm font-medium">{viewCustomer.vatNumber}</p>
                    </div>
                  )}
                </div>
              </div>

              {viewCustomer.address && (
                <div className="space-y-1 pt-4 border-t border-border">
                  <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Adres</h3>
                  <div className="grid grid-cols-2 gap-4 mt-2">
                    <div className="col-span-2">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Postadres</p>
                      <p className="text-sm font-medium">
                        {viewCustomer.address.street} {viewCustomer.address.houseNumber}<br/>
                        {viewCustomer.address.zipCode} {viewCustomer.address.city}<br/>
                        {viewCustomer.address.country}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1 pt-4 border-t border-border">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Bank / Financieel</h3>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">IBAN</p>
                    <p className="text-sm font-medium">{viewCustomer.bankDetails?.iban || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Tenaamstelling</p>
                    <p className="text-sm font-medium">{viewCustomer.bankDetails?.accountHolderName || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">BIC / SWIFT</p>
                    <p className="text-sm font-medium">{viewCustomer.bankDetails?.bicSwift || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Banknaam</p>
                    <p className="text-sm font-medium">{(viewCustomer.bankDetails?.bankName || "") + (viewCustomer.bankDetails?.bankCity ? ` (${viewCustomer.bankDetails?.bankCity})` : "") || "-"}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1 pt-4 border-t border-border">
                <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Contact</h3>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Telefoon</p>
                    <p className="text-sm font-medium">{viewCustomer.phone || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">E-mail</p>
                    <p className="text-sm font-medium">{viewCustomer.email || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Website</p>
                    <p className="text-sm font-medium">{viewCustomer.website || "-"}</p>
                  </div>
                </div>
              </div>

              {viewCustomer.contacts && viewCustomer.contacts.length > 0 && (
                <div className="space-y-1 pt-4 border-t border-border">
                  <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Contactpersonen</h3>
                  <div className="space-y-3 mt-2">
                    {viewCustomer.contacts.map((contact, i) => (
                      <div key={i} className="p-3 border border-border bg-muted/50 rounded-none relative">
                        {contact.isPrimary && (
                           <div className="absolute top-0 right-0 bg-foreground text-background text-[8px] uppercase tracking-widest px-2 py-1 font-bold z-10">Hoofdcontact</div>
                        )}
                        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{contact.salutation} {contact.salutation} {contact.firstName} {contact.lastName}</p>
                        <div className="grid grid-cols-2 gap-2 mt-2">
                          <div>
                            <p className="text-[10px] uppercase text-muted-foreground tracking-widest">Functie</p>
                            <p className="text-xs">{(contact as any).jobTitle || "-"} {(contact as any).department ? `/ ${(contact as any).department}` : ""}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase text-muted-foreground tracking-widest">E-mail</p>
                            <p className="text-xs">{contact.email || "-"}</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase text-muted-foreground tracking-widest">Telefoon</p>
                            <p className="text-xs">{contact.phone || contact.mobile || "-"}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewCustomer.internalNotes && (
                <div className="space-y-1 pt-4 border-t border-border">
                  <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-muted-foreground">Interne Notities</h3>
                  <div className="mt-2">
                    <p className="text-sm font-medium whitespace-pre-wrap leading-relaxed">{viewCustomer.internalNotes}</p>
                  </div>
                </div>
              )}
            </div>
          </SlideOverContent>
        )}
      </SlideOver>
    </div>
  );
}

function UsersIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}