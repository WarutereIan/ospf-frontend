import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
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
import { I18nProvider, LanguageSync } from "@/i18n";
import { Layout } from "@/components/layout/Layout";
import { PublicShell } from "@/components/layout/PublicShell";
import { LiveAnnouncer } from "@/components/layout/LiveAnnouncer";
import { VercelAnalytics } from "@/components/layout/VercelAnalytics";
import { Toaster } from "@/components/ui/toaster";
import { PushNotificationPrompt } from "@/components/notifications/PushNotificationPrompt";
import { LoginPage } from "@/pages/auth/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import {
  RegisterPage,
  ForgotPasswordPage,
  VerifyBatchPage,
  UnauthorizedPage,
  ActiveDeliveries,
  ActivityLogs,
  Advisory,
  AggregationCenters,
  AggregationOrderDetails,
  AggregationReports,
  AggregationToday,
  Analytics,
  BuyerDashboard,
  BuyerOrderDetails,
  BuyerOrders,
  BuyerRequests,
  CapacityManagement,
  Centers,
  ChangePasswordPage,
  CollectionReceiving,
  CommoditySettings,
  DashboardPage,
  FarmerAdvice,
  FarmerAnalytics,
  FarmerGroups,
  FarmerHome,
  FarmerOrderDetails,
  FarmerOrders,
  FarmerSell,
  Farmers,
  FarmersCRM,
  InputCustomerDetails,
  InputCustomers,
  InputManagement,
  InputMarketplace,
  InputOrders,
  InputProviderDashboard,
  InventoryManagement,
  LocationSalesSummary,
  Locations,
  LogisticsDeliveries,
  MarketplacePage,
  MorePage,
  NegotiationList,
  NotificationsPage,
  OfficerDashboard,
  OrderProcessing,
  PaymentHistory,
  PendingApprovalPage,
  PickupManagement,
  PickupScheduleDetails,
  PickupScheduleManagement,
  ProduceManagement,
  ProfileSettingsPage,
  QualityCheck,
  QualityChecksList,
  QualityStandards,
  RFQList,
  RFQManagement,
  RateFarmerPage,
  Ratings,
  ReceiveFromWard,
  SourcingRequests,
  StaffDashboard,
  StaffReports,
  StockInForm,
  StockOutForm,
  StorageManagement,
  TransporterJobs,
  TransporterEarnings,
  Users,
} from "@/routes/pages";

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
  window.location.replace("/landing-page.html");
  return null;
}

/** Route map: see DESIGN.md "Routes". Navigation per role: src/lib/navigation.ts. */
export function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <AuthProvider>
          <LanguageSync />
          <UserScopedProviders>
            <Routes>
              {/* Public routes */}
              <Route element={<PublicShell />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/verify" element={<VerifyBatchPage />} />
                <Route path="/unauthorized" element={<UnauthorizedPage />} />
                <Route path="/" element={<LandingPageRedirect />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Signed-in routes inside the app shell */}
              <Route element={<Layout />}>
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/farmer/marketplace" element={<BuyerRequests />} />
            <Route path="/dashboard/buyer/marketplace" element={<MarketplacePage />} />
            {/* General Dashboard - redirects based on role */}
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/more" element={<MorePage />} />
            <Route path="/dashboard/notifications" element={<NotificationsPage />} />
            {/* Farmer Routes - More specific routes first */}
            <Route path="/dashboard/farmer/home" element={<FarmerHome />} />
            <Route path="/dashboard/farmer/sell" element={<FarmerSell />} />
            <Route path="/dashboard/farmer/advice" element={<FarmerAdvice />} />
            <Route path="/dashboard/farmer/orders/:id" element={<FarmerOrderDetails />} />
            <Route path="/dashboard/farmer/orders" element={<FarmerOrders />} />
            <Route path="/dashboard/farmer/rfqs" element={<RFQList />} />
            <Route path="/dashboard/farmer/negotiations" element={<NegotiationList />} />
            <Route path="/dashboard/farmer/pickup-schedules" element={<PickupManagement />} />
            <Route path="/dashboard/farmer/analytics" element={<FarmerAnalytics />} />
            <Route path="/dashboard/farmer" element={<Navigate to="/dashboard/farmer/home" replace />} />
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
            <Route path="/dashboard/aggregation" element={<Navigate to="/dashboard/aggregation/today" replace />} />
            <Route path="/dashboard/input-provider" element={<InputProviderDashboard />} />
            <Route path="/dashboard/transport-provider" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            {/* Farmer Routes */}
            <Route path="/dashboard/produce" element={<ProduceManagement />} />
            <Route path="/dashboard/produce/new" element={<ProduceManagement />} />
            <Route path="/dashboard/orders" element={<FarmerOrders />} />
            <Route path="/dashboard/orders/:id" element={<FarmerOrders />} />
            {/* Aggregation Manager Routes */}
            <Route path="/dashboard/aggregation/today" element={<AggregationToday />} />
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
            <Route path="/dashboard/aggregation/buyer-matching" element={<Navigate to="/dashboard/aggregation/today" replace />} />
            <Route path="/dashboard/aggregation/reports" element={<AggregationReports />} />
            <Route path="/dashboard/aggregation/farmers" element={<FarmersCRM />} />
            {/* County Officer Routes */}
            <Route path="/dashboard/county-officer/farmers" element={<Farmers />} />
            <Route path="/dashboard/county-officer/farmers/:id" element={<Farmers />} />
            <Route path="/dashboard/county-officer/quality-standards" element={<QualityStandards />} />
            <Route path="/dashboard/county-officer/location-summary" element={<LocationSalesSummary />} />
            <Route path="/dashboard/county-officer/reports" element={<Navigate to="/dashboard/county-officer" replace />} />
            <Route path="/dashboard/county-officer/centers" element={<Centers />} />
            <Route path="/dashboard/county-officer/advisory" element={<Advisory />} />
            {/* Lead Farmer: commodity approval queue */}
            <Route path="/dashboard/lead-farmer" element={<PendingApprovalPage />} />
            <Route path="/dashboard/lead-farmer/pending-approval" element={<PendingApprovalPage />} />
            {/* Staff Routes */}
            <Route path="/dashboard/staff/users" element={<Users />} />
            <Route path="/dashboard/staff/farmer-groups" element={<FarmerGroups />} />
            <Route path="/dashboard/staff/farmer-groups/:id" element={<FarmerGroups />} />
            <Route path="/dashboard/staff/aggregation-centers" element={<AggregationCenters />} />
            <Route path="/dashboard/staff/locations" element={<Locations />} />
            <Route path="/dashboard/staff/analytics" element={<Analytics />} />
            <Route path="/dashboard/staff/settings" element={<Navigate to="/dashboard/staff" replace />} />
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
            <Route path="/dashboard/transport-provider/jobs" element={<TransporterJobs />} />
            <Route path="/dashboard/transport-provider/pickup-schedules/:id" element={<PickupScheduleDetails />} />
            <Route path="/dashboard/transport-provider/pickup-schedules" element={<PickupScheduleManagement />} />
            <Route path="/dashboard/transport-requests" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            <Route path="/dashboard/collection" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            <Route path="/dashboard/deliveries" element={<ActiveDeliveries />} />
            <Route path="/dashboard/completed-deliveries" element={<Navigate to="/dashboard/earnings" replace />} />
            <Route path="/dashboard/earnings" element={<TransporterEarnings />} />
            {/* Account - available to all logged-in users */}
            <Route path="/dashboard/change-password" element={<ChangePasswordPage />} />
            <Route path="/dashboard/profile" element={<ProfileSettingsPage />} />
              </Route>
            </Routes>
          </UserScopedProviders>
          <Toaster />
          <PushNotificationPrompt />
          <LiveAnnouncer />
          <VercelAnalytics />
        </AuthProvider>
      </BrowserRouter>
    </I18nProvider>
  );
}

export default App;
