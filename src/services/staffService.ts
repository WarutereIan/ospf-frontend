/**
 * Staff Service
 *
 * Backend API endpoints:
 * - GET /api/v1/staff/activity-logs - List activity logs (STAFF/ADMIN)
 *
 * Partners, data-quality and transaction-evidence features were mock-only and
 * have been removed until the backend provides them.
 */

import type { ActivityLog, ActivityLogFilters } from "@/types/staff";
import { apiGet } from "@/lib/api-client";

/** Get activity logs. Throws ApiError on failure. */
export async function getActivityLogs(filters?: ActivityLogFilters): Promise<ActivityLog[]> {
  const params: Record<string, any> = {};
  if (filters?.userId) params.userId = filters.userId;
  if (filters?.action) params.action = filters.action;
  if (filters?.entityType) params.entityType = filters.entityType;
  if (filters?.entityId) params.entityId = filters.entityId;
  if (filters?.dateRange?.start) params.startDate = filters.dateRange.start;
  if (filters?.dateRange?.end) params.endDate = filters.dateRange.end;
  if (filters?.limit) params.limit = filters.limit;
  if (filters?.searchQuery) params.searchQuery = filters.searchQuery;

  // Backend returns { data: ActivityLog[], total: number, count: number }
  const response = await apiGet<{ data: ActivityLog[]; total: number; count: number } | ActivityLog[]>(
    "/staff/activity-logs",
    params,
  );
  if (Array.isArray(response)) return response;
  return Array.isArray(response?.data) ? response.data : [];
}
