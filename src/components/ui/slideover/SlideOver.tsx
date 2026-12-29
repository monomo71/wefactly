import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Custom Wefactly SlideOver Implementation (Sera Style)
// Basis componenten herbruikt van @base-ui/react/dialog

export function SlideOver({ children, open, onOpenChange }: { children: React.ReactNode, open?: boolean, onOpenChange?: (open: boolean) => void }) {
  return (
    <SheetPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </SheetPrimitive.Root>
  );
}

export function SlideOverTrigger({ children, asChild }: { children: React.ReactNode, asChild?: boolean }) {
  return (
    // @ts-expect-error asChild not fully exposed in all versions, primitive handles it
    <SheetPrimitive.Trigger asChild={asChild} className="w-full h-full data-slot-trigger">
      {children}
    </SheetPrimitive.Trigger>
  );
}

export function SlideOverContent({ children, title, subtitle, footer }: { children: React.ReactNode, title: string, subtitle?: string, footer?: React.ReactNode }) {
  return (
    <SheetPrimitive.Portal>
      {/* The 40% Backdrop: White/Light or Black/Dark with Blur */}
      <SheetPrimitive.Backdrop
        className={cn(
          "fixed inset-0 z-50 transition-opacity duration-300 ease-in-out",
          "bg-white/40 supports-backdrop-filter:backdrop-blur-md dark:bg-black/60",
          "data-starting-style:opacity-0 data-ending-style:opacity-0"
        )}
      />
      {/* The 60% Content Panel */}
      <SheetPrimitive.Popup
        className={cn(
          "fixed z-50 flex flex-col bg-[#F3F1F1] dark:bg-background shadow-2xl transition-transform duration-300 ease-in-out",
          "inset-y-0 right-0 h-full w-[60vw] max-w-[60vw] border-l border-border",
          "data-starting-style:translate-x-full data-ending-style:translate-x-full"
        )}
      >
        <div className="flex h-24 items-center justify-between border-b border-border px-10">
          <div className="flex flex-col justify-center">
            <SheetPrimitive.Title className="text-3xl" style={{ fontFamily: '"Playfair Display", serif' }}>
              {title}
            </SheetPrimitive.Title>
            {subtitle && (
              <SheetPrimitive.Description className="text-[10px] tracking-widest font-bold text-muted-foreground uppercase mt-2">
                {subtitle}
              </SheetPrimitive.Description>
            )}
          </div>
          <SheetPrimitive.Close
            render={
              <Button variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground border border-transparent hover:border-border hover:bg-accent rounded-none transition-all">
                <X className="h-4 w-4" />
                <span className="sr-only">Sluiten</span>
              </Button>
            }
          />
        </div>
        
        <div className="flex-1 overflow-y-auto px-10 py-8">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end border-t border-border bg-[#F3F1F1] dark:bg-background px-10 py-6">
            {footer}
          </div>
        )}
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}