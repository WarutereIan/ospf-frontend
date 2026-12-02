/** Locations-list data for the county → sub-county → ward pickers (see LocationPickers). */
import { staffApi } from "@/services/opsApi";
import { useLoad } from "@/components/ops/kit";
import { placesApi } from "@/services/parityOpsApi";

export type Named = { id: string; name: string };

export const same = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// One counties request per page view, even with two picker groups on a form.
let countiesCache: { at: number; promise: Promise<Named[]> } | null = null;
function loadCounties(): Promise<Named[]> {
  if (!countiesCache || Date.now() - countiesCache.at > 60_000) {
    const promise = staffApi.counties().catch((e) => {
      countiesCache = null;
      throw e;
    });
    countiesCache = { at: Date.now(), promise };
  }
  return countiesCache.promise;
}

/** Options for the pickers; sub-counties and wards load once a parent is chosen. */
export function useLocationOptions(county: string, subCounty: string, withWards = true, ward = "", withVillages = false) {
  const counties = useLoad(() => loadCounties(), []);
  const countyId = counties.data?.find((c) => same(c.name, county))?.id;
  const subs = useLoad(() => staffApi.subCounties(countyId), [countyId], !!countyId);
  const subId = subs.data?.find((s) => same(s.name, subCounty))?.id;
  const wards = useLoad(() => staffApi.wards(subId), [subId], withWards && !!subId);
  const wardId = wards.data?.find((w) => same(w.name, ward))?.id;
  const villages = useLoad(() => placesApi.villages(wardId), [wardId], withVillages && !!wardId);
  return {
    counties: counties.data ?? [],
    subCounties: countyId ? (subs.data ?? []) : [],
    wards: subId ? (wards.data ?? []) : [],
    villages: wardId ? (villages.data ?? []) : [],
    /** Ids of the chosen names (undefined when not in the list, e.g. older free text). */
    ids: { countyId, subCountyId: subId, wardId },
    loading: counties.loading,
    error: counties.error,
  };
}

/** True once the counties list loaded and is empty (nothing to pick from yet). */
export function useNoLocations() {
  const counties = useLoad(() => loadCounties(), []);
  return !counties.loading && !counties.error && (counties.data ?? []).length === 0;
}
