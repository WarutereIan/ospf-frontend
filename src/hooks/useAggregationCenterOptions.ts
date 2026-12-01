/**
 * Aggregation centre options for selects, loaded from GET /aggregation/centers
 * (replaces the old hard-coded list in src/data/aggregationCenters.ts).
 *
 * `value` is the centre name: order / RFQ / sourcing `deliveryLocation` and
 * transport pickup/delivery locations are free-text location strings on the
 * backend, so the human-readable centre name is what gets stored. `id` is kept
 * for callers that need the centre id.
 */
import { useEffect, useMemo } from "react";
import { useAggregation } from "@/contexts/AggregationContext";
import type { AggregationCenter } from "@/types/aggregation";

export interface AggregationCenterOption {
  id: string;
  value: string;
  label: string;
  type: "main" | "satellite";
  county?: string;
  subCounty: string;
  ward?: string;
  location: string;
}

export function toCenterOption(center: AggregationCenter): AggregationCenterOption {
  const type = center.centerType === "satellite" ? "satellite" : "main";
  const where = type === "main" ? center.subCounty : [center.ward, center.subCounty].filter(Boolean).join(", ");
  return {
    id: center.id,
    value: center.name,
    label: where ? `${center.name} (${where})` : center.name,
    type,
    county: center.county,
    subCounty: center.subCounty,
    ward: center.ward,
    location: center.location,
  };
}

export function useAggregationCenterOptions() {
  const { centers, fetchCenters, isLoading, error } = useAggregation();

  useEffect(() => {
    if (centers.length === 0) void fetchCenters();
    // Load once; fetchCenters' identity follows the context's filters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = useMemo(
    () =>
      centers
        .filter((c) => c.isActive !== false)
        .map(toCenterOption)
        .sort((a, b) => (a.type === b.type ? a.label.localeCompare(b.label) : a.type === "main" ? -1 : 1)),
    [centers],
  );

  return { options, isLoading, error, reload: () => fetchCenters() };
}
