import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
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
import { CatalogProvider } from "@/contexts/CatalogContext";
import { I18nProvider, LanguageSync } from "@/i18n";
import { Layout } from "@/components/layout/Layout";
import { PublicShell } from "@/components/layout/PublicShell";
import { LiveAnnouncer } from "@/components/layout/LiveAnnouncer";
import { VercelAnalytics } from "@/components/layout/VercelAnalytics";
import { Toaster } from "@/components/ui/toaster";
import { PushNotificationPrompt } from "@/components/notifications/PushNotificationPrompt";
import { LoginPage } from "@/pages/auth/LoginPage";
import { NotFoundRoute } from "@/pages/NotFoundPage";
import { LEGACY_LINK_PATTERNS, legacyLinkTarget } from "@/lib/notification-links";
import { homePathForRole } from "@/lib/navigation";
import {
  RegisterPage,
  ForgotPasswordPage,
  VerifyBatchPage,
  UnauthorizedPage,
  ActivityLogs,
  Advisory,
  AggregationCenters,
  AggregationOrderDetails,
  AggregationReports,
  AggregationToday,
  BuyerMatching,
  Analytics,
  BuyerOrderDetails,
  BuyerMarketplace,
  BuyerOrders,
  BuyerPayments,
  BuyerTrack,
  Centers,
  ChangePasswordPage,
  CommoditySettings,
  DashboardPage,
  FarmerAdvice,
  FarmerGroups,
  FarmerHome,
  FarmerInputs,
  FarmerOrderDetails,
  FarmerOrders,
  FarmerPayments,
  FarmerPickups,
  FarmerSell,
  SellProduce,
  Farmers,
  FarmersCRM,
  InputCustomerDetails,
  InputCustomers,
  InputManagement,
  InputOrders,
  InputProviderDashboard,
  InventoryManagement,
  LocationSalesSummary,
  Locations,
  MorePage,
  NotificationsPage,
  OfficerDashboard,
  OrderProcessing,
  InputPayments,
  PendingApprovalPage,
  PickupScheduleDetails,
  PickupScheduleManagement,
  ProfileSettingsPage,
  QualityStandards,
  ReceiveFromWard,
  SourcingRequests,
  StaffDashboard,
  StaffReports,
  Messages,
  StockInForm,
  StockOutForm,
  TransporterJobs,
  TransporterEarnings,
  Users,
  BuyerRfqNew,
  BuyerRfqDetail,
  BuyerNegotiations,
  BuyerSpending,
  FarmerRfqDetail,
  FarmerNegotiations,
  FarmerSales,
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
                      {children}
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

/** Each role's own payments screen: farmers, buyers, input providers; transporters see Earnings. */
function PaymentsRoute() {
  const { role } = useAuth();
  if (role === "farmer" || role === "lead_farmer") return <Navigate to="/dashboard/farmer/payments" replace />;
  if (role === "buyer") return <Navigate to="/dashboard/buyer/payments" replace />;
  if (role === "transport_provider") return <Navigate to="/dashboard/earnings" replace />;
  return <InputPayments />;
}

/** /dashboard/orders/:id (old farmer link) → /dashboard/farmer/orders/:id */
function LegacyFarmerOrderRedirect() {
  const { id = "" } = useParams();
  return <Navigate to={`/dashboard/farmer/orders/${encodeURIComponent(id)}`} replace />;
}

/** Old buyer rating link → the order (rating lives on the order after it is done). */
function BuyerRateRedirect() {
  const { orderId = "" } = useParams();
  return <Navigate to={`/dashboard/buyer/orders/${encodeURIComponent(orderId)}`} replace />;
}

/** Old farmer "Requests for quotes" list → the one "Buyers looking for produce" list on Sell. */
function FarmerRfqsRedirect() {
  const { search } = useLocation();
  const mine = new URLSearchParams(search).get("show") === "mine";
  return <Navigate to={{ pathname: "/dashboard/farmer/sell", search: mine ? "?requests=answered" : "", hash: "#sell-requests" }} replace />;
}

/** Old notification / SMS links (`/orders/:id`, `/transport/:id`, …) → the right screen for the role. */
function LegacyLinkRedirect() {
  const { role } = useAuth();
  const { pathname, search } = useLocation();
  return <Navigate to={legacyLinkTarget(pathname + search, role) ?? homePathForRole(role)} replace />;
}

/** /dashboard/farmer → Home; old advisory links (/dashboard/farmer?advisory=…) → Advice. */
function FarmerRootRedirect() {
  const { search } = useLocation();
  return <Navigate to={/[?&]advisory=/.test(search) ? "/dashboard/farmer/advice" : "/dashboard/farmer/home"} replace />;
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
              </Route>
              {/* Unknown paths: inside the app shell when signed in, a simple public page otherwise */}
              <Route path="*" element={<NotFoundRoute />} />

              {/* Signed-in routes inside the app shell */}
              <Route element={<Layout />}>
            <Route path="/marketplace" element={<Navigate to="/dashboard" replace />} />
            <Route path="/farmer/marketplace" element={<Navigate to="/dashboard/farmer/sell" replace />} />
            <Route path="/dashboard/buyer/marketplace" element={<BuyerMarketplace />} />
            {/* General Dashboard - redirects based on role */}
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/more" element={<MorePage />} />
            <Route path="/dashboard/notifications" element={<NotificationsPage />} />
            {/* Farmer Routes - More specific routes first */}
            <Route path="/dashboard/farmer/home" element={<FarmerHome />} />
            <Route path="/dashboard/farmer/sell/new" element={<SellProduce />} />
            <Route path="/dashboard/farmer/sell" element={<FarmerSell />} />
            <Route path="/dashboard/farmer/advice" element={<FarmerAdvice />} />
            <Route path="/dashboard/farmer/payments" element={<FarmerPayments />} />
            <Route path="/dashboard/farmer/inputs" element={<FarmerInputs />} />
            <Route path="/dashboard/farmer/orders/:id" element={<FarmerOrderDetails />} />
            <Route path="/dashboard/farmer/orders" element={<FarmerOrders />} />
            <Route path="/dashboard/farmer/pickup-schedules" element={<FarmerPickups />} />
            {/* Requests for quotes, price offers and My sales (under "More") */}
            <Route path="/dashboard/farmer/rfqs/:id" element={<FarmerRfqDetail />} />
            {/* One "Buyers looking for produce" list on Sell (audit 3, decision 2); detail pages stay for links. */}
            <Route path="/dashboard/farmer/rfqs" element={<FarmerRfqsRedirect />} />
            <Route path="/dashboard/farmer/negotiations/:id" element={<FarmerNegotiations />} />
            <Route path="/dashboard/farmer/negotiations" element={<FarmerNegotiations />} />
            <Route path="/dashboard/farmer/sales" element={<FarmerSales />} />
            <Route path="/dashboard/farmer/analytics" element={<Navigate to="/dashboard/farmer/sales" replace />} />
            <Route path="/dashboard/farmer" element={<FarmerRootRedirect />} />
            {/* Buyer routes (DESIGN.md "Routes"): Buy · Orders · Track · Requests, Payments under More */}
            <Route path="/dashboard/buyer/orders/:id" element={<BuyerOrderDetails />} />
            <Route path="/dashboard/buyer/orders" element={<BuyerOrders />} />
            <Route path="/dashboard/buyer/deliveries" element={<BuyerTrack />} />
            <Route path="/dashboard/buyer/payments" element={<BuyerPayments />} />
            <Route path="/dashboard/buyer/collection" element={<Navigate to="/dashboard/buyer/deliveries" replace />} />
            <Route path="/dashboard/buyer/rate/:orderId" element={<BuyerRateRedirect />} />
            <Route path="/dashboard/buyer/ratings" element={<Navigate to="/dashboard/buyer/orders?show=done" replace />} />
            {/* One Requests flow for buyers (audit 3, decision 2): old RFQ list/new routes go to Requests. */}
            <Route path="/dashboard/buyer/rfqs/new" element={<Navigate to="/dashboard/buyer/sourcing-requests/new?formal=1" replace />} />
            <Route path="/dashboard/buyer/rfqs/:id" element={<BuyerRfqDetail />} />
            <Route path="/dashboard/buyer/rfqs" element={<Navigate to="/dashboard/buyer/sourcing-requests" replace />} />
            <Route path="/dashboard/buyer/negotiations/:id" element={<BuyerNegotiations />} />
            <Route path="/dashboard/buyer/negotiations" element={<BuyerNegotiations />} />
            <Route path="/dashboard/buyer/spending" element={<BuyerSpending />} />
            <Route path="/dashboard/buyer" element={<Navigate to="/dashboard/buyer/marketplace" replace />} />
            {/* Other Role-based Dashboards */}
            <Route path="/dashboard/county-officer" element={<OfficerDashboard />} />
            <Route path="/dashboard/staff" element={<StaffDashboard />} />
            <Route path="/dashboard/aggregation" element={<Navigate to="/dashboard/aggregation/today" replace />} />
            <Route path="/dashboard/input-provider" element={<InputProviderDashboard />} />
            <Route path="/dashboard/transport-provider" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            {/* Older farmer paths */}
            <Route path="/dashboard/produce" element={<Navigate to="/dashboard/farmer/sell" replace />} />
            <Route path="/dashboard/produce/new" element={<Navigate to="/dashboard/farmer/sell/new" replace />} />
            <Route path="/dashboard/orders" element={<Navigate to="/dashboard/farmer/orders" replace />} />
            <Route path="/dashboard/orders/:id" element={<LegacyFarmerOrderRedirect />} />
            {/* Aggregation Manager Routes */}
            <Route path="/dashboard/aggregation/today" element={<AggregationToday />} />
            <Route path="/dashboard/aggregation/stock-in" element={<StockInForm />} />
            <Route path="/dashboard/aggregation/receive-ward" element={<ReceiveFromWard />} />
            <Route path="/dashboard/aggregation/stock-out" element={<StockOutForm />} />
            <Route path="/dashboard/aggregation/order-processing" element={<OrderProcessing />} />
            <Route path="/dashboard/aggregation/orders/:id" element={<AggregationOrderDetails />} />
            <Route path="/dashboard/aggregation/inventory" element={<InventoryManagement />} />
            <Route path="/dashboard/aggregation/storage" element={<Navigate to="/dashboard/aggregation/inventory" replace />} />
            <Route path="/dashboard/aggregation/capacity" element={<Navigate to="/dashboard/aggregation/inventory" replace />} />
            <Route path="/dashboard/aggregation/quality-checks/*" element={<LegacyLinkRedirect />} />
            <Route path="/dashboard/aggregation/buyer-matching" element={<BuyerMatching />} />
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
            <Route path="/dashboard/staff/messages" element={<Messages />} />
            {/* Buyer Additional Routes */}
            <Route path="/dashboard/buyer/recurring-orders" element={<Navigate to="/dashboard/buyer/sourcing-requests" replace />} />
            <Route path="/dashboard/buyer/sourcing-requests/new" element={<BuyerRfqNew />} />
            <Route path="/dashboard/buyer/sourcing-requests" element={<SourcingRequests />} />
            {/* Payment Routes */}
            <Route path="/dashboard/payments" element={<PaymentsRoute />} />
            {/* Input Provider Routes */}
            <Route path="/dashboard/inputs" element={<InputManagement />} />
            <Route path="/dashboard/input-inventory" element={<InputManagement />} />
            <Route path="/dashboard/input-orders" element={<InputOrders />} />
            <Route path="/dashboard/customers" element={<InputCustomers />} />
            <Route path="/dashboard/customers/:id" element={<InputCustomerDetails />} />
            {/* Input marketplace for farmers (old path) */}
            <Route path="/marketplace/inputs" element={<Navigate to="/dashboard/farmer/inputs" replace />} />
            {/* Transport Provider Routes */}
            <Route path="/dashboard/transport-provider/jobs" element={<TransporterJobs />} />
            <Route path="/dashboard/transport-provider/pickup-schedules/:id" element={<PickupScheduleDetails />} />
            <Route path="/dashboard/transport-provider/pickup-schedules" element={<PickupScheduleManagement />} />
            <Route path="/dashboard/transport-requests" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            <Route path="/dashboard/collection" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            <Route path="/dashboard/deliveries" element={<Navigate to="/dashboard/transport-provider/jobs" replace />} />
            <Route path="/dashboard/completed-deliveries" element={<Navigate to="/dashboard/earnings" replace />} />
            <Route path="/dashboard/earnings" element={<TransporterEarnings />} />
            {/* Account - available to all logged-in users */}
            <Route path="/dashboard/change-password" element={<ChangePasswordPage />} />
            <Route path="/dashboard/profile" element={<ProfileSettingsPage />} />
            {/* Old notification links: redirect to the role's screen (src/lib/notification-links.ts) */}
            {LEGACY_LINK_PATTERNS.map((pattern) => (
              <Route key={pattern} path={pattern} element={<LegacyLinkRedirect />} />
            ))}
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
