import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from "react";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProfileProvider } from "@/contexts/ProfileContext";
import { InputProvider } from "@/contexts/InputContext";
import { MarketplaceProvider } from "@/contexts/MarketplaceContext";
import { TransportProvider } from "@/contexts/TransportContext";
import { AggregationProvider } from "@/contexts/AggregationContext";
import { PaymentProvider } from "@/contexts/PaymentContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { AnalyticsProvider } from "@/contexts/AnalyticsContext";
import { StaffProvider } from "@/contexts/StaffContext";
import { CatalogProvider } from "@/contexts/CatalogContext";
import { Layout } from "@/components/layout/Layout";
import { Toaster } from "@/components/ui/toaster";
import { PushNotificationPrompt } from "@/components/notifications/PushNotificationPrompt";
import { Analytics as VercelAnalytics } from "@vercel/analytics/react";
import { useAuth } from "@/contexts/AuthContext";
import { LoginPage } from "@/pages/auth/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

/** React.lazy for modules that use named exports. */
function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(
  factory: () => Promise<M>,
  name: K,
) {
  return lazy(async () => ({ default: (await factory())[name] as ComponentType }));
}

// Route-level code splitting: each page is loaded on demand.
const RegisterPage = lazyNamed(() => import("@/pages/auth/RegisterPage"), "RegisterPage");
const MarketplacePage = lazyNamed(() => import("@/pages/marketplace/MarketplacePage"), "MarketplacePage");
const DashboardPage = lazyNamed(() => import("@/pages/dashboard/DashboardPage"), "DashboardPage");
const BuyerDashboard = lazyNamed(() => import("@/pages/dashboard/BuyerDashboard"), "BuyerDashboard");
const OfficerDashboard = lazyNamed(() => import("@/pages/dashboard/OfficerDashboard"), "OfficerDashboard");
const StaffDashboard = lazyNamed(() => import("@/pages/dashboard/StaffDashboard"), "StaffDashboard");
const AggregationManagerDashboard = lazyNamed(() => import("@/pages/dashboard/AggregationManagerDashboard"), "AggregationManagerDashboard");
const InputProviderDashboard = lazy(() => import("@/pages/dashboard/InputProviderDashboard"));
const TransportProviderDashboard = lazy(() => import("@/pages/dashboard/TransportProviderDashboard"));
const ProduceManagement = lazyNamed(() => import("@/pages/farmer/ProduceManagement"), "ProduceManagement");
const FarmerOrders = lazyNamed(() => import("@/pages/farmer/FarmerOrders"), "FarmerOrders");
const FarmerOrderDetails = lazyNamed(() => import("@/pages/farmer/FarmerOrderDetails"), "FarmerOrderDetails");
const FarmerAnalytics = lazyNamed(() => import("@/pages/farmer/Analytics"), "Analytics");
const Farmers = lazyNamed(() => import("@/pages/officer/Farmers"), "Farmers");
const Reports = lazyNamed(() => import("@/pages/officer/Reports"), "Reports");
const Centers = lazyNamed(() => import("@/pages/officer/Centers"), "Centers");
const Advisory = lazyNamed(() => import("@/pages/officer/Advisory"), "Advisory");
const QualityStandards = lazyNamed(() => import("@/pages/officer/QualityStandards"), "QualityStandards");
const LocationSalesSummary = lazyNamed(() => import("@/pages/officer/LocationSalesSummary"), "LocationSalesSummary");
const StockInForm = lazyNamed(() => import("@/pages/aggregation/StockInForm"), "StockInForm");
const StockOutForm = lazyNamed(() => import("@/pages/aggregation/StockOutForm"), "StockOutForm");
const InventoryManagement = lazyNamed(() => import("@/pages/aggregation/InventoryManagement"), "InventoryManagement");
const StorageManagement = lazyNamed(() => import("@/pages/aggregation/StorageManagement"), "StorageManagement");
const CapacityManagement = lazyNamed(() => import("@/pages/aggregation/CapacityManagement"), "CapacityManagement");
const QualityCheck = lazyNamed(() => import("@/pages/aggregation/QualityCheck"), "QualityCheck");
const QualityChecksList = lazyNamed(() => import("@/pages/aggregation/QualityChecksList"), "QualityChecksList");
const ReceiveFromWard = lazyNamed(() => import("@/pages/aggregation/ReceiveFromWard"), "ReceiveFromWard");
const AggregationReports = lazyNamed(() => import("@/pages/aggregation/Reports"), "AggregationReports");
const BuyerDemandMatching = lazyNamed(() => import("@/pages/aggregation/BuyerDemandMatching"), "BuyerDemandMatching");
const OrderProcessing = lazyNamed(() => import("@/pages/aggregation/OrderProcessing"), "OrderProcessing");
const AggregationOrderDetails = lazyNamed(() => import("@/pages/aggregation/AggregationOrderDetails"), "AggregationOrderDetails");
const FarmersCRM = lazyNamed(() => import("@/pages/aggregation/FarmersCRM"), "FarmersCRM");
const PaymentHistory = lazyNamed(() => import("@/pages/payments/PaymentHistory"), "PaymentHistory");
const BuyerOrders = lazyNamed(() => import("@/pages/buyer/BuyerOrders"), "BuyerOrders");
const BuyerOrderDetails = lazyNamed(() => import("@/pages/buyer/BuyerOrderDetails"), "BuyerOrderDetails");
const RateFarmerPage = lazyNamed(() => import("@/pages/buyer/RateFarmerPage"), "RateFarmerPage");
const Ratings = lazyNamed(() => import("@/pages/buyer/Ratings"), "Ratings");
const CollectionReceiving = lazyNamed(() => import("@/pages/buyer/CollectionReceiving"), "CollectionReceiving");
const LogisticsDeliveries = lazyNamed(() => import("@/pages/buyer/LogisticsDeliveries"), "LogisticsDeliveries");
const SourcingRequests = lazyNamed(() => import("@/pages/buyer/SourcingRequests"), "SourcingRequests");
const RFQManagement = lazyNamed(() => import("@/pages/buyer/RFQManagement"), "RFQManagement");
const NegotiationList = lazyNamed(() => import("@/components/marketplace/NegotiationList"), "NegotiationList");
const RFQList = lazyNamed(() => import("@/pages/farmer/RFQList"), "RFQList");
const BuyerRequests = lazyNamed(() => import("@/pages/farmer/BuyerRequests"), "BuyerRequests");
const InputManagement = lazy(() => import("@/pages/inputs/InputManagement"));
const InputOrders = lazy(() => import("@/pages/inputs/InputOrders"));
const InputCustomers = lazy(() => import("@/pages/inputs/InputCustomers"));
const InputCustomerDetails = lazy(() => import("@/pages/inputs/InputCustomerDetails"));
const InputMarketplace = lazy(() => import("@/pages/marketplace/InputMarketplace"));
const TransportRequests = lazy(() => import("@/pages/transport/TransportRequests"));
const Collection = lazy(() => import("@/pages/transport/Collection"));
const ActiveDeliveries = lazy(() => import("@/pages/transport/ActiveDeliveries"));
const CompletedDeliveries = lazy(() => import("@/pages/transport/CompletedDeliveries"));
const PickupScheduleManagement = lazyNamed(() => import("@/pages/transport/PickupScheduleManagement"), "PickupScheduleManagement");
const PickupScheduleDetails = lazyNamed(() => import("@/pages/transport/PickupScheduleDetails"), "PickupScheduleDetails");
const PickupManagement = lazyNamed(() => import("@/pages/farmer/PickupManagement"), "PickupManagement");
const Users = lazyNamed(() => import("@/pages/staff/Users"), "Users");
const Analytics = lazyNamed(() => import("@/pages/staff/Analytics"), "Analytics");
const ActivityLogs = lazyNamed(() => import("@/pages/staff/ActivityLogs"), "ActivityLogs");
const StaffReports = lazyNamed(() => import("@/pages/staff/Reports"), "StaffReports");
const Settings = lazyNamed(() => import("@/pages/staff/Settings"), "Settings");
const FarmerGroups = lazyNamed(() => import("@/pages/staff/FarmerGroups"), "FarmerGroups");
const AggregationCenters = lazyNamed(() => import("@/pages/staff/AggregationCenters"), "AggregationCenters");
const Locations = lazyNamed(() => import("@/pages/staff/Locations"), "Locations");
const CommoditySettings = lazyNamed(() => import("@/pages/staff/CommoditySettings"), "CommoditySettings");
const PendingApprovalPage = lazyNamed(() => import("@/pages/lead-farmer/PendingApprovalPage"), "PendingApprovalPage");
const VerifyBatchPage = lazyNamed(() => import("@/pages/VerifyBatchPage"), "VerifyBatchPage");
const ForgotPasswordPage = lazyNamed(() => import("@/pages/auth/ForgotPasswordPage"), "ForgotPasswordPage");
const ChangePasswordPage = lazyNamed(() => import("@/pages/settings/ChangePasswordPage"), "ChangePasswordPage");
const ProfileSettingsPage = lazyNamed(() => import("@/pages/settings/ProfileSettingsPage"), "ProfileSettingsPage");
const UnauthorizedPage = lazyNamed(() => import("@/pages/UnauthorizedPage"), "UnauthorizedPage");

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" aria-label="Loading" />
    </div>
  );
}

/**
 * Per-user data providers. Keyed on the user id so that logging out / in as a
 * different user remounts them with empty state: the next user on a shared
 * device never sees the previous user's data.
 */
function UserScopedProviders({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  return (
    <CatalogProvider key={userId ?? "anonymous"}>
      <ProfileProvider>
        <InputProvider>
          <MarketplaceProvider>
            <TransportProvider>
              <AggregationProvider>
                <PaymentProvider>
                  <NotificationProvider>
                    <AnalyticsProvider>
                      <StaffProvider>{children}</StaffProvider>
                    </AnalyticsProvider>
                  </NotificationProvider>
                </PaymentProvider>
              </AggregationProvider>
            </TransportProvider>
          </MarketplaceProvider>
        </InputProvider>
      </ProfileProvider>
    </CatalogProvider>
  );
}

function LandingPageRedirect() {
  useEffect(() => {
    window.location.href = "/landing-page.html";
  }, []);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <UserScopedProviders>
          <Suspense fallback={<PageLoader />}>
                        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/verify" element={<VerifyBatchPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/" element={<LandingPageRedirect />} />
          
          {/* Protected Routes with Layout */}
          <Route element={<Layout />}>
            
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/farmer/marketplace" element={<BuyerRequests />} />
            <Route path="/dashboard/buyer/marketplace" element={<MarketplacePage />} />
            
            {/* General Dashboard - redirects based on role */}
            <Route path="/dashboard" element={<DashboardPage />} />
            
            {/* Farmer Routes - More specific routes first */}
            <Route path="/dashboard/farmer/orders/:id" element={<FarmerOrderDetails />} />
            <Route path="/dashboard/farmer/orders" element={<FarmerOrders />} />
            <Route path="/dashboard/farmer/rfqs" element={<RFQList />} />
            <Route path="/dashboard/farmer/negotiations" element={<NegotiationList />} />
            <Route path="/dashboard/farmer/pickup-schedules" element={<PickupManagement />} />
            <Route path="/dashboard/farmer/analytics" element={<FarmerAnalytics />} />
            <Route path="/dashboard/farmer" element={<BuyerRequests />} />
            
            {/* Buyer Routes - More specific routes first */}
            <Route path="/dashboard/buyer/rfqs" element={<RFQManagement />} />
            <Route path="/dashboard/buyer/negotiations" element={<NegotiationList />} />
            <Route path="/dashboard/buyer/orders/:id" element={<BuyerOrderDetails />} />
            <Route path="/dashboard/buyer/orders" element={<BuyerOrders />} />
            <Route path="/dashboard/buyer/ratings" element={<Ratings />} />
            <Route path="/dashboard/buyer/rate/:orderId" element={<RateFarmerPage />} />
            <Route path="/dashboard/buyer/collection" element={<CollectionReceiving />} />
            <Route path="/dashboard/buyer/deliveries" element={<LogisticsDeliveries />} />
            <Route path="/dashboard/buyer" element={<BuyerDashboard />} />
            
            {/* Other Role-based Dashboards */}
            <Route path="/dashboard/county-officer" element={<OfficerDashboard />} />
            <Route path="/dashboard/staff" element={<StaffDashboard />} />
            <Route path="/dashboard/aggregation" element={<AggregationManagerDashboard />} />
            <Route path="/dashboard/input-provider" element={<InputProviderDashboard />} />
            <Route path="/dashboard/transport-provider" element={<TransportProviderDashboard />} />
            
            {/* Farmer Routes */}
            <Route path="/dashboard/produce" element={<ProduceManagement />} />
            <Route path="/dashboard/produce/new" element={<ProduceManagement />} />
            <Route path="/dashboard/orders" element={<FarmerOrders />} />
            <Route path="/dashboard/orders/:id" element={<FarmerOrders />} />
            
            {/* Aggregation Manager Routes */}
            <Route path="/dashboard/aggregation/stock-in" element={<StockInForm />} />
            <Route path="/dashboard/aggregation/receive-ward" element={<ReceiveFromWard />} />
            <Route path="/dashboard/aggregation/stock-out" element={<StockOutForm />} />
            <Route path="/dashboard/aggregation/order-processing" element={<OrderProcessing />} />
            <Route path="/dashboard/aggregation/orders/:id" element={<AggregationOrderDetails />} />
            <Route path="/dashboard/aggregation/inventory" element={<InventoryManagement />} />
            <Route path="/dashboard/aggregation/storage" element={<StorageManagement />} />
            <Route path="/dashboard/aggregation/capacity" element={<CapacityManagement />} />
            <Route path="/dashboard/aggregation/quality-checks" element={<QualityChecksList />} />
            <Route path="/dashboard/aggregation/quality-checks/new" element={<QualityCheck />} />
            <Route path="/dashboard/aggregation/quality-checks/:id" element={<QualityCheck />} />
            <Route path="/dashboard/aggregation/buyer-matching" element={<BuyerDemandMatching />} />
            <Route path="/dashboard/aggregation/reports" element={<AggregationReports />} />
            <Route path="/dashboard/aggregation/farmers" element={<FarmersCRM />} />
            
            {/* County Officer Routes */}
            <Route path="/dashboard/county-officer/farmers" element={<Farmers />} />
            <Route path="/dashboard/county-officer/farmers/:id" element={<Farmers />} />
            <Route path="/dashboard/county-officer/quality-standards" element={<QualityStandards />} />
            <Route path="/dashboard/county-officer/location-summary" element={<LocationSalesSummary />} />
            <Route path="/dashboard/county-officer/reports" element={<Reports />} />
            <Route path="/dashboard/county-officer/centers" element={<Centers />} />
            <Route path="/dashboard/county-officer/advisory" element={<Advisory />} />
            
            {/* Lead Farmer: commodity approval queue */}
            <Route path="/dashboard/lead-farmer" element={<PendingApprovalPage />} />
            <Route path="/dashboard/lead-farmer/pending-approval" element={<PendingApprovalPage />} />

            {/* Staff Routes */}
            <Route path="/dashboard/staff/users" element={<Users />} />
            <Route path="/dashboard/staff/farmer-groups" element={<FarmerGroups />} />
            <Route path="/dashboard/staff/aggregation-centers" element={<AggregationCenters />} />
            <Route path="/dashboard/staff/locations" element={<Locations />} />
            <Route path="/dashboard/staff/analytics" element={<Analytics />} />
            <Route path="/dashboard/staff/settings" element={<Settings />} />
            <Route path="/dashboard/staff/commodity-settings" element={<CommoditySettings />} />
            <Route path="/dashboard/staff/activity-logs" element={<ActivityLogs />} />
            <Route path="/dashboard/staff/reports" element={<StaffReports />} />
            
            {/* Buyer Additional Routes */}
            <Route path="/dashboard/buyer/recurring-orders" element={<SourcingRequests />} />
            <Route path="/dashboard/buyer/sourcing-requests" element={<SourcingRequests />} />
            
            {/* Payment Routes */}
            <Route path="/dashboard/payments" element={<PaymentHistory />} />
            
            {/* Input Provider Routes */}
            <Route path="/dashboard/inputs" element={<InputManagement />} />
            <Route path="/dashboard/input-inventory" element={<InputManagement />} />
            <Route path="/dashboard/input-orders" element={<InputOrders />} />
            <Route path="/dashboard/customers" element={<InputCustomers />} />
            <Route path="/dashboard/customers/:id" element={<InputCustomerDetails />} />
            
            {/* Input Marketplace for Farmers */}
            <Route path="/marketplace/inputs" element={<InputMarketplace />} />
            
            {/* Transport Provider Routes */}
            <Route path="/dashboard/transport-provider/pickup-schedules/:id" element={<PickupScheduleDetails />} />
            <Route path="/dashboard/transport-provider/pickup-schedules" element={<PickupScheduleManagement />} />
            <Route path="/dashboard/transport-requests" element={<TransportRequests />} />
            <Route path="/dashboard/collection" element={<Collection />} />
            <Route path="/dashboard/deliveries" element={<ActiveDeliveries />} />
            <Route path="/dashboard/completed-deliveries" element={<CompletedDeliveries />} />
            <Route path="/dashboard/earnings" element={<PaymentHistory />} /> {/* Reusing PaymentHistory for now */}
            
            {/* Account - available to all logged-in users */}
            <Route path="/dashboard/change-password" element={<ChangePasswordPage />} />
            <Route path="/dashboard/profile" element={<ProfileSettingsPage />} />
          </Route>
          
          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
                        </Routes>
          </Suspense>
        </UserScopedProviders>
        <Toaster />
        <PushNotificationPrompt />
        <VercelAnalytics />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
