"use client";

import { closestCenter, DndContext, type DragEndEvent, DragOverlay, KeyboardSensor, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { useId, useState } from "react";
import { EyeOffIcon, GripVerticalIcon, PlusIcon, StretchHorizontalIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type Placement<Id extends string = string> = { id: Id; width: "half" | "full"; hidden: boolean };
type TileGridProps<Id extends string> = {
  layout: Placement<Id>[];
  titles: Record<Id, string>;
  /** Inhoud per tegel. Van een verborgen tegel hoeft die er niet te zijn. */
  contents: Partial<Record<Id, React.ReactNode>>;
  /** Bij bewerken krijgt elke tegel een handvat en knoppen, en is de inhoud ingekort. */
  editing: boolean;
  onLayoutChange: (layout: Placement<Id>[]) => void;
};

const span = (width: Placement["width"]) => (width === "full" ? "lg:col-span-2" : "");

/** Tegels in twee kolommen. In de bewerkstand zijn ze te verslepen, breder te maken en te verbergen. */
export function TileGrid<Id extends string>({ layout, titles, contents, editing, onLayoutChange }: TileGridProps<Id>) {
  const id = useId();
  const [activeId, setActiveId] = useState<Id | null>(null);
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const visible = layout.filter((item) => !item.hidden);
  const hidden = layout.filter((item) => item.hidden);

  if (!editing) {
    return (
      <div className="grid gap-10 lg:grid-cols-2">
        {/* Rekt mee in de hoogte, zodat tegels naast elkaar gelijk uitkomen. */}
        {visible.map((item) => <div key={item.id} data-tile={item.id} className={cn("grid min-w-0", span(item.width))}>{contents[item.id]}</div>)}
      </div>
    );
  }

  const change = (target: Id, patch: Partial<Omit<Placement, "id">>) => onLayoutChange(layout.map((item) => (item.id === target ? { ...item, ...patch } : item)));

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!over || active.id === over.id) return;
    const place = (target: unknown) => visible.findIndex((item) => item.id === target);
    onLayoutChange([...arrayMove(visible, place(active.id), place(over.id)), ...hidden]);
  }

  const nameOf = (target: string | number) => titles[target as Id];
  const placeOf = (target: string | number) => `plaats ${visible.findIndex((item) => item.id === target) + 1} van ${visible.length}`;

  return (
    <>
      <DndContext
        id={id}
        sensors={sensors}
        // Onder de muis als dat kan; met het toetsenbord de dichtstbijzijnde tegel.
        collisionDetection={(args) => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args))}
        onDragStart={({ active }) => setActiveId(active.id as Id)}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={onDragEnd}
        accessibility={{
          screenReaderInstructions: { draggable: "Druk op spatie om de tegel op te pakken. Verplaats hem met de pijltjes en druk weer op spatie om hem neer te zetten. Escape annuleert." },
          announcements: {
            onDragStart: ({ active }) => `${nameOf(active.id)} opgepakt, ${placeOf(active.id)}.`,
            onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} gaat naar ${placeOf(over.id)}.` : undefined),
            onDragEnd: ({ active, over }) => `${nameOf(active.id)} neergezet${over ? ` op ${placeOf(over.id)}` : ""}.`,
            onDragCancel: ({ active }) => `Verplaatsen van ${nameOf(active.id)} geannuleerd.`,
          },
        }}
      >
        <SortableContext items={visible.map((item) => item.id)} strategy={() => null}>
          <div className="grid gap-6 lg:grid-cols-2">
            {visible.map((item) => (
              <EditableTile
                key={item.id}
                item={item}
                title={titles[item.id]}
                onWidth={() => change(item.id, { width: item.width === "full" ? "half" : "full" })}
                onHide={() => change(item.id, { hidden: true })}
              >
                {contents[item.id] ?? <p className="p-6 text-sm text-muted-foreground">De inhoud zie je na het opslaan.</p>}
              </EditableTile>
            ))}
          </div>
        </SortableContext>
        <DragOverlay>
          {activeId && (
            <div className="flex w-72 cursor-grabbing items-center gap-3 border border-foreground bg-card p-3 shadow-lg">
              <GripVerticalIcon className="size-4" />
              <span className="type-label">{titles[activeId]}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {hidden.length > 0 && (
        <section className="flex flex-col gap-4 border border-dashed p-6">
          <h2 className="type-label">Verborgen tegels</h2>
          <div className="flex flex-wrap gap-3">
            {hidden.map((item) => (
              <Button key={item.id} variant="outline" size="sm" aria-label={`${titles[item.id]} tonen`} onClick={() => onLayoutChange([...layout.filter((other) => other.id !== item.id), { ...item, hidden: false }])}>
                <PlusIcon data-icon="inline-start" />
                {titles[item.id]}
              </Button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

type EditableTileProps = { item: Placement; title: string; onWidth: () => void; onHide: () => void; children: React.ReactNode };

function EditableTile({ item, title, onWidth, onHide, children }: EditableTileProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging, isOver, index, activeIndex } = useSortable({ id: item.id });
  const showsTarget = isOver && !isDragging;
  return (
    <div ref={setNodeRef} data-tile={item.id} className={cn("relative min-w-0 border bg-card", span(item.width), isDragging && "opacity-40")}>
      {/* De lijn laat zien waar de tegel terechtkomt. */}
      {showsTarget && <span aria-hidden data-drop-line className={cn("absolute inset-x-0 z-10 h-1 bg-chart-1", activeIndex < index ? "-bottom-3.5" : "-top-3.5")} />}
      <div className={cn("flex items-center gap-1 border-b bg-muted px-2 py-1.5", showsTarget && "bg-accent")}>
        <Button ref={setActivatorNodeRef} variant="ghost" size="icon-sm" className="cursor-grab touch-none active:cursor-grabbing" {...attributes} {...listeners} aria-label={`${title} verplaatsen`} aria-roledescription="versleepbare tegel">
          <GripVerticalIcon />
        </Button>
        <span className="type-label min-w-0 flex-1 truncate">{title}</span>
        <TileButton label={item.width === "full" ? "Halve breedte" : "Volle breedte"} title={title} className="max-lg:hidden" onClick={onWidth}><StretchHorizontalIcon /></TileButton>
        <TileButton label="Verbergen" title={title} onClick={onHide}><EyeOffIcon /></TileButton>
      </div>
      {/* Ingekort en zonder kop en keuzes, zodat alle tegels tegelijk in beeld passen. */}
      <div inert className="pointer-events-none h-36 overflow-hidden mask-b-from-50% opacity-70 *:border-0 **:data-filter-bar:hidden **:data-panel-header:hidden">{children}</div>
    </div>
  );
}

function TileButton({ label, title, className, onClick, children }: { label: string; title: string; className?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon-sm" className={className} aria-label={`${label}: ${title}`} onClick={onClick} />}>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
