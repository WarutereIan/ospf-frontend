/**
 * Lazy page components (route-level code splitting). Each page loads on demand;
 * see loaders.ts. Pages with named exports name them here.
 */
import { lazy, type ComponentType } from "react";
import { loaders } from "./loaders";
import { getCurrentLanguage, loadLanguage } from "@/i18n/core";

function lazyNamed<M, K extends keyof M>(factory: () => Promise<M>, name: K) {
  return lazy(async () => {
    const mod = await factory();
    // The page registered its strings: wait for their Kiswahili copy when in use (no English flash).
    await loadLanguage(getCurrentLanguage());
    return { default: mod[name] as unknown as ComponentType };
  });
}

export const RegisterPage = lazyNamed(loaders.RegisterPage, "RegisterPage");
export const BuyerMarketplace = lazyNamed(loaders.BuyerMarketplace, "BuyerMarketplace");
export const DashboardPage = lazyNamed(loaders.DashboardPage, "DashboardPage");
export const OfficerDashboard = lazyNamed(loaders.OfficerDashboard, "OfficerDashboard");
export const StaffDashboard = lazyNamed(loaders.StaffDashboard, "StaffDashboard");
export const FarmerOrders = lazyNamed(loaders.FarmerOrders, "FarmerOrders");
export const FarmerOrderDetails = lazyNamed(loaders.FarmerOrderDetails, "FarmerOrderDetails");
export const Farmers = lazyNamed(loaders.Farmers, "Farmers");
export const Centers = lazyNamed(loaders.Centers, "Centers");
export const Advisory = lazyNamed(loaders.Advisory, "Advisory");
export const QualityStandards = lazyNamed(loaders.QualityStandards, "QualityStandards");
export const LocationSalesSummary = lazyNamed(loaders.LocationSalesSummary, "LocationSalesSummary");
export const StockInForm = lazyNamed(loaders.StockInForm, "StockInForm");
export const StockOutForm = lazyNamed(loaders.StockOutForm, "StockOutForm");
export const InventoryManagement = lazyNamed(loaders.InventoryManagement, "InventoryManagement");
export const ReceiveFromWard = lazyNamed(loaders.ReceiveFromWard, "ReceiveFromWard");
export const AggregationReports = lazyNamed(loaders.AggregationReports, "AggregationReports");
export const OrderProcessing = lazyNamed(loaders.OrderProcessing, "OrderProcessing");
export const AggregationOrderDetails = lazyNamed(loaders.AggregationOrderDetails, "AggregationOrderDetails");
export const FarmersCRM = lazyNamed(loaders.FarmersCRM, "FarmersCRM");
export const InputPayments = lazy(loaders.InputPayments);
export const BuyerOrders = lazyNamed(loaders.BuyerOrders, "BuyerOrders");
export const BuyerOrderDetails = lazyNamed(loaders.BuyerOrderDetails, "BuyerOrderDetails");
export const BuyerTrack = lazyNamed(loaders.BuyerTrack, "BuyerTrack");
export const BuyerPayments = lazyNamed(loaders.BuyerPayments, "BuyerPayments");
export const SourcingRequests = lazyNamed(loaders.SourcingRequests, "SourcingRequests");
export const PickupScheduleManagement = lazyNamed(loaders.PickupScheduleManagement, "PickupScheduleManagement");
export const PickupScheduleDetails = lazyNamed(loaders.PickupScheduleDetails, "PickupScheduleDetails");
export const Users = lazyNamed(loaders.Users, "Users");
export const Analytics = lazyNamed(loaders.Analytics, "Analytics");
export const ActivityLogs = lazyNamed(loaders.ActivityLogs, "ActivityLogs");
export const StaffReports = lazyNamed(loaders.StaffReports, "StaffReports");
export const Messages = lazyNamed(loaders.Messages, "Messages");
export const FarmerGroups = lazyNamed(loaders.FarmerGroups, "FarmerGroups");
export const AggregationCenters = lazyNamed(loaders.AggregationCenters, "AggregationCenters");
export const Locations = lazyNamed(loaders.Locations, "Locations");
export const CommoditySettings = lazyNamed(loaders.CommoditySettings, "CommoditySettings");
export const PendingApprovalPage = lazyNamed(loaders.PendingApprovalPage, "PendingApprovalPage");
export const VerifyBatchPage = lazyNamed(loaders.VerifyBatchPage, "VerifyBatchPage");
export const ForgotPasswordPage = lazyNamed(loaders.ForgotPasswordPage, "ForgotPasswordPage");
export const ChangePasswordPage = lazyNamed(loaders.ChangePasswordPage, "ChangePasswordPage");
export const ProfileSettingsPage = lazyNamed(loaders.ProfileSettingsPage, "ProfileSettingsPage");
export const UnauthorizedPage = lazyNamed(loaders.UnauthorizedPage, "UnauthorizedPage");
export const InputProviderDashboard = lazy(loaders.InputProviderDashboard);
export const InputManagement = lazy(loaders.InputManagement);
export const InputOrders = lazy(loaders.InputOrders);
export const InputCustomers = lazy(loaders.InputCustomers);
export const InputCustomerDetails = lazy(loaders.InputCustomerDetails);
export const FarmerHome = lazyNamed(loaders.FarmerHome, "FarmerHome");
export const FarmerSell = lazyNamed(loaders.FarmerSell, "FarmerSell");
export const FarmerAdvice = lazyNamed(loaders.FarmerAdvice, "FarmerAdvice");
export const SellProduce = lazyNamed(loaders.SellProduce, "SellProduce");
export const FarmerPickups = lazyNamed(loaders.FarmerPickups, "FarmerPickups");
export const FarmerPayments = lazyNamed(loaders.FarmerPayments, "FarmerPayments");
export const FarmerInputs = lazyNamed(loaders.FarmerInputs, "FarmerInputs");
export const AggregationToday = lazyNamed(loaders.AggregationToday, "AggregationToday");
export const BuyerMatching = lazyNamed(loaders.BuyerMatching, "BuyerMatching");
export const TransporterJobs = lazyNamed(loaders.TransporterJobs, "TransporterJobs");
export const TransporterEarnings = lazyNamed(loaders.TransporterEarnings, "TransporterEarnings");
export const MorePage = lazyNamed(loaders.MorePage, "MorePage");
export const NotificationsPage = lazyNamed(loaders.NotificationsPage, "NotificationsPage");
export const BuyerRfqNew = lazyNamed(loaders.BuyerRfqNew, "BuyerRfqNew");
export const BuyerRfqDetail = lazyNamed(loaders.BuyerRfqDetail, "BuyerRfqDetail");
export const BuyerNegotiations = lazyNamed(loaders.BuyerNegotiations, "BuyerNegotiations");
export const BuyerSpending = lazyNamed(loaders.BuyerSpending, "BuyerSpending");
export const FarmerRfqDetail = lazyNamed(loaders.FarmerRfqDetail, "FarmerRfqDetail");
export const FarmerNegotiations = lazyNamed(loaders.FarmerNegotiations, "FarmerNegotiations");
export const FarmerSales = lazyNamed(loaders.FarmerSales, "FarmerSales");
export const HelpCentrePage = lazyNamed(loaders.HelpCentre, "HelpCentrePage");
export const HelpGuidePage = lazyNamed(loaders.HelpCentre, "HelpGuidePage");
export const PublicHelpIndex = lazyNamed(loaders.PublicHelp, "PublicHelpIndex");
export const PublicHelpGuide = lazyNamed(loaders.PublicHelp, "PublicHelpGuide");
