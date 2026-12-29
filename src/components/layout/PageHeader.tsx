import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-5 flex flex-col justify-between bg-background/95 backdrop-blur-sm px-12 py-8">
      {/* Title & Actions */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-4xl" style={{ fontFamily: '"Playfair Display", serif' }}>{title}</h1>
          {description && (
            <p className="mt-2 text-xs font-bold tracking-widest text-muted-foreground max-w-2xl uppercase">
              {description}
            </p>
          )}
        </div>
        
        {actions && (
          <div className="flex items-center space-x-6">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}