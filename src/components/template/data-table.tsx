"use client";

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type Column<Row> = {
  id: string;
  header: string;
  cell: (row: Row) => React.ReactNode;
  /** Vul dit in om de kolom sorteerbaar te maken. */
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
};

export type RowAction<Row> = {
  label: string;
  icon: LucideIcon;
  onClick: (row: Row) => void;
  /** Laat weg als de actie voor elke rij geldt. */
  isVisible?: (row: Row) => boolean;
  /** Staat in het menu Meer, voor een overzicht met veel acties. */
  isExtra?: boolean;
};

type DataTableProps<Row> = {
  rows: Row[];
  columns: Column<Row>[];
  getRowId: (row: Row) => string;
  /** Naam van een rij voor schermlezers, bijvoorbeeld de klantnaam. */
  getRowLabel: (row: Row) => string;
  /** Tekst waarin gezocht wordt. */
  getSearchText: (row: Row) => string;
  searchPlaceholder?: string;
  rowActions?: RowAction<Row>[];
  /** Extra filters links van het zoekveld. */
  filters?: React.ReactNode;
  emptyState: React.ReactNode;
};

const PAGE_SIZES = [10, 25, 50, 100];
const collator = new Intl.Collator("nl", { numeric: true, sensitivity: "base" });

/** Het vaste overzicht van de app: zoeken, sorteren, bladeren en acties per rij. */
export function DataTable<Row>({
  rows,
  columns,
  getRowId,
  getRowLabel,
  getSearchText,
  searchPlaceholder = "Zoeken",
  rowActions = [],
  filters,
  emptyState,
}: DataTableProps<Row>) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ columnId: string; descending: boolean } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const term = search.trim().toLowerCase();
  const filtered = term ? rows.filter((row) => getSearchText(row).toLowerCase().includes(term)) : rows;

  const sortValue = columns.find((column) => column.id === sort?.columnId)?.sortValue;
  const sorted = sortValue
    ? filtered.toSorted((a, b) => {
        const left = sortValue(a);
        const right = sortValue(b);
        const order =
          typeof left === "number" && typeof right === "number"
            ? left - right
            : collator.compare(String(left), String(right));
        return sort?.descending ? -order : order;
      })
    : filtered;

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visible = sorted.slice(start, start + pageSize);

  function toggleSort(columnId: string) {
    setPage(1);
    setSort((current) => {
      if (current?.columnId !== columnId) return { columnId, descending: false };
      return current.descending ? null : { columnId, descending: true };
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">{filters}</div>
        <InputGroup className="w-full sm:w-72">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </InputGroup>
      </div>

      {rows.length === 0 ? (
        <div className="border">{emptyState}</div>
      ) : (
        <>
          <div className="border-y">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow className="hover:bg-transparent">
                  {columns.map((column) => {
                    const active = sort?.columnId === column.id;
                    const SortIcon = !active ? ArrowUpDownIcon : sort.descending ? ArrowDownIcon : ArrowUpIcon;
                    return (
                      <TableHead
                        key={column.id}
                        className={cn("type-label px-3 first:pl-4", column.align === "right" && "text-right")}
                        aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
                      >
                        {column.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column.id)}
                            className="type-label inline-flex items-center gap-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4"
                          >
                            {column.header}
                            <SortIcon aria-hidden className={cn("size-3", !active && "opacity-40")} />
                          </button>
                        ) : (
                          column.header
                        )}
                      </TableHead>
                    );
                  })}
                  {rowActions.length > 0 && <TableHead className="type-label pr-4 pl-0 text-right">Acties</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={getRowId(row)} className="group/row">
                    {columns.map((column) => (
                      <TableCell key={column.id} className={cn("px-3 first:pl-4", column.align === "right" && "text-right tabular-nums")}>
                        {column.cell(row)}
                      </TableCell>
                    ))}
                    {rowActions.length > 0 && (
                      // Schuift bij de aangewezen rij in beeld als de tabel breder is dan het scherm.
                      <TableCell className="right-0 py-1.5 pr-2 pl-0 transition-colors group-focus-within/row:bg-background group-hover/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] pointer-fine:group-focus-within/row:sticky pointer-fine:group-hover/row:sticky">
                        <div className="flex justify-end opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 pointer-coarse:opacity-100">
                          {rowActions.filter((action) => !action.isExtra && (action.isVisible?.(row) ?? true)).map((action) => (
                            <Tooltip key={action.label}>
                              <TooltipTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="pointer-fine:size-7"
                                    aria-label={`${action.label}: ${getRowLabel(row)}`}
                                    onClick={() => action.onClick(row)}
                                  />
                                }
                              >
                                <action.icon />
                              </TooltipTrigger>
                              <TooltipContent>{action.label}</TooltipContent>
                            </Tooltip>
                          ))}
                          <ExtraActions row={row} label={getRowLabel(row)} actions={rowActions.filter((action) => action.isExtra && (action.isVisible?.(row) ?? true))} />
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {visible.length === 0 && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={columns.length + (rowActions.length > 0 ? 1 : 0)}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Geen resultaten gevonden.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-4 text-muted-foreground">
            <div className="flex items-center gap-4">
              <span id="rijen-per-pagina" className="type-label">Rijen per pagina</span>
              <Select
                value={pageSize}
                onValueChange={(value) => {
                  if (value !== null) setPageSize(value);
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-14" aria-labelledby="rijen-per-pagina">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((size) => (
                    <SelectItem key={size} value={size}>{size}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="type-label" aria-live="polite">
                {sorted.length === 0 ? "0 van 0" : `${start + 1}-${start + visible.length} van ${sorted.length}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Vorige pagina"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeftIcon />
              </Button>
              <span className="type-label px-2">{currentPage} / {pageCount}</span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Volgende pagina"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRightIcon />
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function ExtraActions<Row>({ row, label, actions }: { row: Row; label: string; actions: RowAction<Row>[] }) {
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Meer: ${label}`} />}><EllipsisIcon /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {actions.map((action) => <DropdownMenuItem key={action.label} onClick={() => action.onClick(row)}><action.icon />{action.label}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
