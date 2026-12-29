import { ThemeToggle } from "@/components/theme-toggle";

import { Link, Outlet, useLocation } from "react-router-dom";
import { 
  Users, Package, FileText, FileSpreadsheet, Settings, LayoutDashboard, Search, Bell
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

const navigation = [
  { name: "Dashboard", href: "/dashboard" },
  { name: "Klanten", href: "/customers" },
  { name: "Producten", href: "/products" },
  { name: "Offertes", href: "/quotes" },
  { name: "Facturen", href: "/invoices" },
];

const bottomNavigation = [
  { name: "Instellingen", href: "/settings" },
];

export function AppLayout() {
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-background font-sans antialiased text-foreground">
      {/* Sidebar - Sera Style: Taupe colors, rounded corners */}
      <aside className="fixed inset-y-0 left-0 w-64 border-r border-border bg-[#F3F1F1] dark:bg-muted/30 flex flex-col justify-between z-20">
        <div>
          {/* Sidebar Top: Logo aligned with the new Header line */}
          <div className="h-16 px-8 flex items-center border-b border-border">
             {/* Abstract Logo */}
             <div className="h-5 w-5 bg-foreground mr-3 flex-shrink-0 rounded-sm" />
             <span className="text-xl font-bold tracking-tight whitespace-nowrap">weFactly</span>
          </div>

          <nav className="space-y-1 px-5 py-6">
            {navigation.map((item) => {
              const isActive = location.pathname.startsWith(item.href);
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={cn(
                    "flex items-center px-3 py-2.5 text-sm font-medium rounded-xl transition-colors duration-200",
                    isActive 
                      ? "bg-accent text-foreground" 
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  )}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <nav className="flex flex-col space-y-1 px-5 pb-8 pt-6 border-t border-border">
          {bottomNavigation.map((item) => {
             const isActive = location.pathname.startsWith(item.href);
             return (
               <Link
                 key={item.name}
                 to={item.href}
                 className={cn(
                   "flex items-center px-3 py-2.5 text-sm font-medium rounded-xl transition-colors duration-200",
                   isActive 
                     ? "bg-accent text-foreground" 
                     : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                 )}
               >
                 {item.name}
               </Link>
             );
          })}
        </nav>
      </aside>

      {/* Main container next to sidebar */}
      <div className="flex-1 flex flex-col pl-64 min-h-screen">
        
        {/* Top Header - Fixed at the top, perfectly aligning with the sidebar's logo section */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-background px-8">
          {/* Left side: Search */}
          <div className="flex flex-1 items-center max-w-md">
            <Search className="mr-2 h-4 w-4 text-muted-foreground" />
            <Input 
              type="search" 
              placeholder="Zoeken..." 
              className="h-9 border-0 bg-transparent px-2 placeholder:text-muted-foreground focus-visible:ring-0 shadow-none text-sm" 
            />
          </div>

          {/* Right side: Actions & User Avatar */}
          <div className="flex items-center space-x-4">
            
            <ThemeToggle />

            <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full bg-accent/50 hover:bg-accent text-muted-foreground hover:text-foreground">
              <Bell className="h-4 w-4" />
              {/* Optionele notification dot */}
              <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-primary border-[2px] border-background" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className="relative h-9 w-9 rounded-full p-0 flex items-center justify-center border-none" />}>
                  <Avatar className="h-9 w-9">
                    <AvatarImage src="/avatars/01.png" alt="@gebruiker" />
                    <AvatarFallback className="bg-accent text-foreground font-semibold">MS</AvatarFallback>
                  </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" >
                <div className="px-3 py-2 font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">Maarten Schraven</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      maarten@wefactly.nl
                    </p>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer">
                  Account
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive">
                  Uitloggen
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 w-full bg-background relative">
          <Outlet />
        </main>
      </div>
    </div>
  );
}