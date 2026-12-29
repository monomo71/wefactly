import { useState, useMemo } from "react";
import { 
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Eye, Archive, ArchiveRestore, Box, Edit2, MoreHorizontal, Package, Search, Settings2, Trash, ArrowUpDown, ArrowUp, ArrowDown, ChevronRight, ChevronLeft } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Product } from "@/types/domain";

type SortColumn = "id" | "name" | "groupId" | "priceExclVat" | "unit" | "isActive";
type SortDirection = "asc" | "desc" | null;

export function ProductTable({ products, isLoading }: { products: Product[], isLoading: boolean }) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"actief" | "archief">("actief");

  const [sortCol, setSortCol] = useState<SortColumn | null>(null);
  const [sortDir, setSortDirection] = useState<SortDirection>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | "all">(25);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      // Actief vs Archief
      if (tab === "actief" && product.isArchived) return false;
      if (tab === "archief" && !product.isArchived) return false;

      // Zoekfilter
      if (!search) return true;
      const lowerSearch = search.toLowerCase();
      return (
        product.name.toLowerCase().includes(lowerSearch) ||
        product.id.toLowerCase().includes(lowerSearch) ||
        product.shortDescription.toLowerCase().includes(lowerSearch) ||
        (product.groupId || "").toLowerCase().includes(lowerSearch)
      );
    });
  }, [products, search, tab]);

  const handleSort = (column: SortColumn) => {
    if (sortCol === column) {
      if (sortDir === "asc") setSortDirection("desc");
      else if (sortDir === "desc") { setSortCol(null); setSortDirection(null); }
    } else {
      setSortCol(column);
      setSortDirection("asc");
    }
  };

  const sortedProducts = useMemo(() => {
    if (!sortCol || !sortDir) return filteredProducts;
    return [...filteredProducts].sort((a, b) => {
      let valA: string | number = "";
      let valB: string | number = "";
      
      switch (sortCol) {
        case "id": valA = a.id; valB = b.id; break;
        case "name": valA = a.name; valB = b.name; break;
        case "groupId": valA = a.groupId || ""; valB = b.groupId || ""; break;
        case "priceExclVat": valA = a.priceExclVat; valB = b.priceExclVat; break;
        case "unit": valA = a.unit; valB = b.unit; break;
        case "isActive": valA = a.isActive ? 1 : 0; valB = b.isActive ? 1 : 0; break;
      }
      
      if (valA < valB) return sortDir === "asc" ? -1 : 1;
      if (valA > valB) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredProducts, sortCol, sortDir]);

  const paginatedProducts = useMemo(() => {
    if (pageSize === "all") return sortedProducts;
    const start = (currentPage - 1) * pageSize;
    return sortedProducts.slice(start, start + pageSize);
  }, [sortedProducts, currentPage, pageSize]);

  const totalPages = pageSize === "all" ? 1 : Math.ceil(sortedProducts.length / pageSize);

  const SortIcon = ({ column }: { column: SortColumn }) => {
    if (sortCol !== column) return <ArrowUpDown className="ml-2 h-3.5 w-3.5 opacity-20 group-hover:opacity-50 transition-opacity inline" />;
    if (sortDir === "asc") return <ArrowDown className="ml-2 h-3.5 w-3.5 opacity-100 inline" />;
    return <ArrowUp className="ml-2 h-3.5 w-3.5 opacity-100 inline" />;
  };

  if (isLoading) {
    return <div className="h-64 flex items-center justify-center text-xs uppercase tracking-widest text-muted-foreground font-bold">Gegevens laden...</div>;
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="bg-background rounded-none">
        {/* FILTER & ACTIE BALK */}
        <div className="flex items-center justify-between px-6 py-4">
          
            
          <div className="flex items-center space-x-3 h-8">
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Switch 
                    checked={tab === "archief"} 
                    onCheckedChange={(checked) => setTab(checked ? "archief" : "actief")}
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="top" className="rounded-none bg-foreground text-background">
                <p className="text-[10px] font-bold tracking-widest uppercase">Toon {tab === "actief" ? "archief" : "actieve producten"}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="ZOEK PRODUCTEN..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 w-[300px] text-xs uppercase tracking-widest font-bold" 
            />
          </div>
          <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 text-muted-foreground border-border rounded-none hover:bg-accent transition-all">
            <Settings2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* TABEL */}
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="border-b border-border hover:bg-transparent">
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 pl-6 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[15%]"
              onClick={() => handleSort("id")}
            >
              PRODUCTNUMMER <SortIcon column="id" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[25%]"
              onClick={() => handleSort("name")}
            >
              PRODUCTNAAM & OMSCHRIJVING <SortIcon column="name" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[15%]"
              onClick={() => handleSort("groupId")}
            >
              GROEP <SortIcon column="groupId" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[15%]"
              onClick={() => handleSort("priceExclVat")}
            >
              PRIJS (EXCL.) <SortIcon column="priceExclVat" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground cursor-pointer group hover:text-foreground transition-colors w-[10%]"
              onClick={() => handleSort("unit")}
            >
              EENHEID <SortIcon column="unit" />
            </TableHead>
            <TableHead 
              className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-muted-foreground text-center cursor-pointer group hover:text-foreground transition-colors w-[10%]"
              onClick={() => handleSort("isActive")}
            >
              STATUS <SortIcon column="isActive" />
            </TableHead>
            <TableHead className="text-[10px] font-bold tracking-[0.2em] uppercase h-14 text-right pr-6 text-muted-foreground w-[10%]">
              ACTIES
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedProducts.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="h-32 text-center text-xs uppercase tracking-widest text-muted-foreground font-bold">
                Geen producten gevonden
              </TableCell>
            </TableRow>
          ) : (
            paginatedProducts.map((product) => (
              <TableRow key={product.id} className="border-b border-border last:border-0 group hover:bg-muted/50 transition-colors rounded-none">
                <TableCell className="font-bold text-xs tracking-widest uppercase text-muted-foreground pl-6">
                  {product.id}
                </TableCell>
                <TableCell className="max-w-[200px]">
                  <div className="text-xs font-medium text-foreground truncate">{product.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{product.shortDescription}</div>
                </TableCell>
                <TableCell className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  {product.groupId ? product.groupId.replace(/-/g, ' ') : "GEEN GROEP"}
                </TableCell>
                <TableCell className="text-left">
                  <div className="text-xs text-foreground font-medium">€ {product.priceExclVat.toFixed(2).replace('.', ',')}</div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">{product.vatRate}% BTW</div>
                </TableCell>
                <TableCell className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  {product.unit}
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center">
                    <div className={`h-2 w-2 rounded-full ${product.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
                  </div>
                </TableCell>
                <TableCell className="text-right pr-6">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-accent/50">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background delay-0 transition-none animate-none">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Bekijken</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-accent/50">
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background delay-0 transition-none animate-none">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Bewerken</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-accent/50">
                          {product.isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background delay-0 transition-none animate-none">
                        <p className="text-[10px] font-bold tracking-widest uppercase">{product.isArchived ? "Herstellen" : "Archiveren"}</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-none text-muted-foreground hover:text-foreground hover:bg-destructive/10 text-destructive">
                          <Trash className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-none bg-foreground text-background delay-0 transition-none animate-none">
                        <p className="text-[10px] font-bold tracking-widest uppercase">Verwijderen</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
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
            Tonen {pageSize === "all" ? sortedProducts.length : Math.min((currentPage - 1) * pageSize + 1, sortedProducts.length)} - {pageSize === "all" ? sortedProducts.length : Math.min(currentPage * pageSize, sortedProducts.length)} van de {sortedProducts.length}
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
    </div>
    </TooltipProvider>
  );
}
