/**
 * Staff Context
 *
 * Provides state for staff/admin activity logs.
 */

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type { ActivityLog, ActivityLogFilters } from "@/types/staff";
import { getActivityLogs } from "@/services/staffService";
import { getErrorMessage } from "@/lib/api-client";

interface StaffContextType {
  activityLogs: ActivityLog[];
  activityLogFilters: ActivityLogFilters;
  isLoading: boolean;
  error: string | null;
  fetchActivityLogs: (filters?: ActivityLogFilters) => Promise<void>;
  setActivityLogFilters: (filters: ActivityLogFilters) => void;
  filteredActivityLogs: ActivityLog[];
}

const StaffContext = createContext<StaffContextType | undefined>(undefined);

export function StaffProvider({ children }: { children: ReactNode }) {
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [activityLogFilters, setActivityLogFiltersState] = useState<ActivityLogFilters>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchActivityLogs = useCallback(
    async (newFilters?: ActivityLogFilters) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getActivityLogs(newFilters ?? activityLogFilters);
        setActivityLogs(data);
      } catch (err) {
        setError(getErrorMessage(err, "Failed to fetch activity logs"));
      } finally {
        setIsLoading(false);
      }
    },
    [activityLogFilters],
  );

  const setActivityLogFilters = useCallback((newFilters: ActivityLogFilters) => {
    setActivityLogFiltersState(newFilters);
  }, []);

  const value: StaffContextType = {
    activityLogs,
    activityLogFilters,
    isLoading,
    error,
    fetchActivityLogs,
    setActivityLogFilters,
    filteredActivityLogs: activityLogs,
  };

  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStaff() {
  const context = useContext(StaffContext);
  if (context === undefined) {
    throw new Error("useStaff must be used within a StaffProvider");
  }
  return context;
}
