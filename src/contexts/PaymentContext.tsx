/**
 * Payment Context
 *
 * Provides state for payments, escrow transactions, payment history and stats.
 * Every fetch records an `error` (and keeps the previous data) instead of
 * silently showing empty lists when the backend fails.
 */

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type {
  Payment,
  EscrowTransaction,
  PaymentHistoryItem,
  PaymentFilters,
  PaymentStats,
} from "@/types/payment";
import {
  getPayments,
  getPaymentById,
  getEscrowTransactions,
  getEscrowById,
  releaseEscrow,
  disputeEscrow,
  getPaymentHistory,
  getPaymentStats,
} from "@/services/paymentService";
import { getErrorMessage } from "@/lib/api-client";

interface PaymentContextType {
  payments: Payment[];
  selectedPayment: Payment | null;
  escrowTransactions: EscrowTransaction[];
  selectedEscrow: EscrowTransaction | null;
  paymentHistory: PaymentHistoryItem[];
  filters: PaymentFilters;
  stats: PaymentStats | null;
  isLoading: boolean;
  /** Last fetch/action error message, null when the last call succeeded. */
  error: string | null;

  fetchPayments: (filters?: PaymentFilters) => Promise<void>;
  fetchPaymentById: (id: string) => Promise<void>;
  fetchEscrowTransactions: (orderId?: string) => Promise<void>;
  fetchEscrowById: (id: string) => Promise<void>;
  /** Buyer (or admin) only - the backend returns 403 for farmers. Throws on failure. */
  releaseEscrowAction: (id: string) => Promise<void>;
  /** Buyer or farmer of the order. Throws on failure. */
  disputeEscrowAction: (id: string, reason: string) => Promise<void>;
  fetchPaymentHistory: (filters?: PaymentFilters) => Promise<void>;
  fetchStats: () => Promise<void>;
  setFilters: (filters: PaymentFilters) => void;
  clearSelectedPayment: () => void;
  clearSelectedEscrow: () => void;

  filteredPayments: Payment[];
}

const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [escrowTransactions, setEscrowTransactions] = useState<EscrowTransaction[]>([]);
  const [selectedEscrow, setSelectedEscrow] = useState<EscrowTransaction | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryItem[]>([]);
  const [filters, setFiltersState] = useState<PaymentFilters>({});
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Run a fetch with loading + error bookkeeping. */
  const run = useCallback(async (task: () => Promise<void>, fallback: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(getErrorMessage(err, fallback));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchPayments = useCallback(
    (newFilters?: PaymentFilters) =>
      run(async () => setPayments(await getPayments(newFilters ?? filters)), "Failed to fetch payments"),
    [filters, run],
  );

  const fetchPaymentById = useCallback(
    (id: string) => run(async () => setSelectedPayment(await getPaymentById(id)), "Failed to fetch payment"),
    [run],
  );

  const fetchEscrowTransactions = useCallback(
    (orderId?: string) =>
      run(async () => setEscrowTransactions(await getEscrowTransactions(orderId)), "Failed to fetch escrow transactions"),
    [run],
  );

  const fetchEscrowById = useCallback(
    (id: string) => run(async () => setSelectedEscrow(await getEscrowById(id)), "Failed to fetch escrow"),
    [run],
  );

  const fetchPaymentHistory = useCallback(
    (newFilters?: PaymentFilters) =>
      run(async () => setPaymentHistory(await getPaymentHistory(newFilters ?? filters)), "Failed to fetch payment history"),
    [filters, run],
  );

  const fetchStats = useCallback(
    () => run(async () => setStats(await getPaymentStats()), "Failed to fetch payment statistics"),
    [run],
  );

  const releaseEscrowAction = useCallback(async (id: string) => {
    await releaseEscrow(id);
    setEscrowTransactions(await getEscrowTransactions());
  }, []);

  const disputeEscrowAction = useCallback(async (id: string, reason: string) => {
    await disputeEscrow(id, reason);
    setEscrowTransactions(await getEscrowTransactions());
  }, []);

  const setFilters = useCallback((newFilters: PaymentFilters) => {
    setFiltersState(newFilters);
  }, []);

  const clearSelectedPayment = useCallback(() => setSelectedPayment(null), []);
  const clearSelectedEscrow = useCallback(() => setSelectedEscrow(null), []);

  // No context-level fetch: each page fetches only what it needs.
  const value: PaymentContextType = {
    payments,
    selectedPayment,
    escrowTransactions,
    selectedEscrow,
    paymentHistory,
    filters,
    stats,
    isLoading,
    error,
    fetchPayments,
    fetchPaymentById,
    fetchEscrowTransactions,
    fetchEscrowById,
    releaseEscrowAction,
    disputeEscrowAction,
    fetchPaymentHistory,
    fetchStats,
    setFilters,
    clearSelectedPayment,
    clearSelectedEscrow,
    filteredPayments: payments,
  };

  return <PaymentContext.Provider value={value}>{children}</PaymentContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePayment() {
  const context = useContext(PaymentContext);
  if (context === undefined) {
    throw new Error("usePayment must be used within a PaymentProvider");
  }
  return context;
}
