import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import CustomersPage from "./pages/customers/CustomersPage";
import { PageHeader } from "@/components/layout/PageHeader";
import { TooltipProvider } from "@/components/ui/tooltip";

import ProductsPage from "./pages/products/ProductsPage";

function PlaceholderPage({ title, description }: { title: string, description: string }) {
  return (
    <div className="min-h-full pb-10">
      <PageHeader 
        title={title} 
        description={description}
        breadcrumbs={[
          { label: "Wefactly", href: "/dashboard" },
          { label: title }
        ]}
      />
      <div className="px-12 py-10">
        <div className="min-h-[500px] w-full border border-border/40 flex flex-col items-center justify-center text-muted-foreground/50 uppercase tracking-[0.2em] text-xs font-bold bg-card/5">
          {title} Module in aanbouw...
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/customers" replace />} />
            
            <Route path="dashboard" element={<PlaceholderPage title="DASHBOARD" description="Overzicht en rapportages" />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="quotes" element={<PlaceholderPage title="OFFERTES" description="Zaken en voorstellen doen" />} />
            <Route path="invoices" element={<PlaceholderPage title="FACTUREN" description="Financiële administratie" />} />
            
            <Route path="settings" element={<PlaceholderPage title="INSTELLINGEN" description="Systeemconfiguratie en Nummering" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
