import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "./pages/NotFound.tsx";
import Login from "./pages/Login.tsx";
import Register from "./pages/Register.tsx";
import Activar from "./pages/Activar.tsx";
import UpdatePassword from "./pages/UpdatePassword.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import OrderDetail from "./pages/OrderDetail.tsx";
import NewOrder from "./pages/NewOrder.tsx";
import Settings from "./pages/Settings.tsx";
import Clients from "./pages/Clients.tsx";
import PendingMessages from "./pages/PendingMessages.tsx";
import Reports from "./pages/Reports.tsx";
import CashClosing from "./pages/CashClosing.tsx";
import Gastos from "./pages/Gastos.tsx";
import PanicFull from "./pages/PanicFull.tsx";
import Inventory from "./pages/Inventory.tsx";
import Products from "./pages/Products.tsx";
import HowToUse from "./pages/HowToUse.tsx";
import PublicTrackingByCode from "./pages/PublicTrackingByCode.tsx";
import PublicStorefront from "./pages/PublicStorefront.tsx";
import PublicStorefrontItem from "./pages/PublicStorefrontItem.tsx";
import MasterAdmin from "./pages/MasterAdmin.tsx";
import SuperAdminHome from "./pages/SuperAdminHome.tsx";
import SuperAdminSuppliers from "./pages/SuperAdminSuppliers.tsx";
import SuperAdminFundadores from "./pages/SuperAdminFundadores.tsx";
import SuperAdminMetrics from "./pages/SuperAdminMetrics.tsx";
import SuperAdminReceipts from "./pages/SuperAdminReceipts.tsx";
import SuperAdminSubscriptions from "./pages/SuperAdminSubscriptions.tsx";
import SuperAdminAltas from "./pages/SuperAdminAltas.tsx";
import SuperAdminImpultienda from "./pages/SuperAdminImpultienda.tsx";
import SuperAdminFinanzas from "./pages/SuperAdminFinanzas.tsx";
import Presentacion from "./pages/Presentacion.tsx";
import Oferta from "./pages/Oferta.tsx";
import LandingLayout from "./components/LandingLayout.tsx";
import OfertaPy from "./pages/OfertaPy.tsx";
import OfertaLatam from "./pages/OfertaLatam.tsx";
import Privacidad from "./pages/Privacidad.tsx";
import { LandingLanguageProvider } from "./i18n/LandingLanguage";
import AppLayout from "./components/AppLayout.tsx";
import { isPixelExcludedPath } from "./lib/metaPixel.ts";

const queryClient = new QueryClient();

const MetaPixelTracker = () => {
  const location = useLocation();

  useEffect(() => {
    // El link de seguimiento no viaja a Meta (ver lib/metaPixel).
    if (isPixelExcludedPath(location.pathname)) return;
    if (typeof window !== "undefined" && (window as any).fbq) {
      (window as any).fbq("track", "PageView");
    }
  }, [location]);

  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <MetaPixelTracker />
        <Routes>
          <Route element={<LandingLayout />}>
            <Route path="/" element={<Presentacion />} />
            <Route path="/oferta" element={<Oferta />} />
          </Route>
          {/* Landing del VSL para Paraguay: siempre en español, no comparte el idioma de / y /oferta */}
          <Route
            path="/py"
            element={
              <LandingLanguageProvider fixedLang="es">
                <OfertaPy />
              </LandingLanguageProvider>
            }
          />
          {/* Landing del VSL para el resto de Latinoamérica: en español y en dólares */}
          <Route
            path="/latam"
            element={
              <LandingLanguageProvider fixedLang="es">
                <OfertaLatam />
              </LandingLanguageProvider>
            }
          />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {/* Link de alta pagada (un solo uso), se manda por WhatsApp después del pago */}
          <Route path="/empezar/:code" element={<Register />} />
          {/* Después de pagar con tarjeta en Impultienda: email + nº de pedido → link de alta */}
          <Route path="/activar" element={<Activar />} />
          <Route path="/actualizar-password" element={<UpdatePassword />} />
          <Route path="/tracking/:orderCode" element={<PublicTrackingByCode />} />
          <Route path="/v/:slug" element={<PublicStorefront />} />
          <Route path="/v/:slug/:itemId" element={<PublicStorefrontItem />} />
          <Route path="/master-admin" element={<MasterAdmin />} />
          <Route path="/superadmin" element={<SuperAdminHome />} />
          <Route path="/superadmin/proveedores" element={<SuperAdminSuppliers />} />
          <Route path="/superadmin/fundadores" element={<SuperAdminFundadores />} />
          <Route path="/superadmin/metricas" element={<SuperAdminMetrics />} />
          <Route path="/superadmin/recibos" element={<SuperAdminReceipts />} />
          <Route path="/superadmin/suscripciones" element={<SuperAdminSubscriptions />} />
          <Route path="/superadmin/altas" element={<SuperAdminAltas />} />
          <Route path="/superadmin/impultienda" element={<SuperAdminImpultienda />} />
          <Route path="/superadmin/finanzas" element={<SuperAdminFinanzas />} />
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/ordenes/nueva" element={<NewOrder />} />
            <Route path="/ordenes/:id" element={<OrderDetail />} />
            <Route path="/clientes" element={<Clients />} />
            <Route path="/avisos" element={<PendingMessages />} />
            <Route path="/inventario" element={<Inventory />} />
            <Route path="/productos" element={<Products />} />
            <Route path="/reportes" element={<Reports />} />
            <Route path="/cierre-caja" element={<CashClosing />} />
            <Route path="/gastos" element={<Gastos />} />
            <Route path="/panic-full" element={<PanicFull />} />
            <Route path="/como-usar" element={<HowToUse />} />
            <Route path="/configuracion" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
