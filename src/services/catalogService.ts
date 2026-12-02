import { apiGet, apiPost } from "@/lib/api-client";

export interface VarietyConfig {
  id: string;
  code: string;
  label: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface ProductTypeConfig {
  id: string;
  code: string;
  label: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface QualityGradeConfig {
  id: string;
  code: string;
  label: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface QuantityTypeConfig {
  id: string;
  productTypeCode: string;
  code: string;
  label: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export async function getActiveVarieties(): Promise<VarietyConfig[]> {
  const varieties = await apiGet<VarietyConfig[]>("/catalog/varieties");
  return Array.isArray(varieties) ? varieties : [];
}

export async function getActiveProductTypes(): Promise<ProductTypeConfig[]> {
  const types = await apiGet<ProductTypeConfig[]>("/catalog/product-types");
  return Array.isArray(types) ? types : [];
}

export async function getActiveQualityGrades(): Promise<QualityGradeConfig[]> {
  const grades = await apiGet<QualityGradeConfig[]>("/catalog/quality-grades");
  return Array.isArray(grades) ? grades : [];
}

/** Staff: fetch all varieties (optionally including inactive). */
export async function getVarieties(includeInactive = false): Promise<VarietyConfig[]> {
  const q = includeInactive ? "?includeInactive=true" : "";
  const list = await apiGet<VarietyConfig[]>(`/catalog/varieties${q}`);
  return Array.isArray(list) ? list : [];
}

/** Staff: fetch all product types (optionally including inactive). */
export async function getProductTypes(includeInactive = false): Promise<ProductTypeConfig[]> {
  const q = includeInactive ? "?includeInactive=true" : "";
  const list = await apiGet<ProductTypeConfig[]>(`/catalog/product-types${q}`);
  return Array.isArray(list) ? list : [];
}

/** Staff: fetch all quality grades (optionally including inactive). */
export async function getQualityGrades(includeInactive = false): Promise<QualityGradeConfig[]> {
  const q = includeInactive ? "?includeInactive=true" : "";
  const list = await apiGet<QualityGradeConfig[]>(`/catalog/quality-grades${q}`);
  return Array.isArray(list) ? list : [];
}

export interface UpsertVarietyInput {
  code: string;
  label: string;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpsertProductTypeInput {
  code: string;
  label: string;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpsertQualityGradeInput {
  code: string;
  label: string;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
}

/** Staff: create or update a variety. */
export async function upsertVariety(input: UpsertVarietyInput): Promise<VarietyConfig> {
  invalidateCatalogCache();
  return apiPost<VarietyConfig>("/catalog/varieties", input);
}

/** Staff: create or update a product type. */
export async function upsertProductType(input: UpsertProductTypeInput): Promise<ProductTypeConfig> {
  invalidateCatalogCache();
  return apiPost<ProductTypeConfig>("/catalog/product-types", input);
}

/** Staff: create or update a quality grade. */
export async function upsertQualityGrade(input: UpsertQualityGradeInput): Promise<QualityGradeConfig> {
  invalidateCatalogCache();
  return apiPost<QualityGradeConfig>("/catalog/quality-grades", input);
}

/** Get quantity types (units) for a product type. */
export async function getQuantityTypes(
  productTypeCode: string,
  includeInactive = false
): Promise<QuantityTypeConfig[]> {
  const q = includeInactive ? "?includeInactive=true" : "";
  const list = await apiGet<QuantityTypeConfig[]>(
    `/catalog/product-types/${encodeURIComponent(productTypeCode)}/quantity-types${q}`
  );
  return Array.isArray(list) ? list : [];
}

/** Staff: fetch all quantity types across product types. */
export async function getAllQuantityTypes(
  includeInactive = false
): Promise<QuantityTypeConfig[]> {
  const q = includeInactive ? "?includeInactive=true" : "";
  const list = await apiGet<QuantityTypeConfig[]>(`/catalog/quantity-types${q}`);
  return Array.isArray(list) ? list : [];
}

export interface UpsertQuantityTypeInput {
  productTypeCode: string;
  code: string;
  label: string;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
}

/** Staff: create or update a quantity type. */
export async function upsertQuantityType(
  input: UpsertQuantityTypeInput
): Promise<QuantityTypeConfig> {
  invalidateCatalogCache();
  return apiPost<QuantityTypeConfig>("/catalog/quantity-types", input);
}

/** Staff: delete a quantity type. */
export async function deleteQuantityType(
  productTypeCode: string,
  code: string
): Promise<void> {
  invalidateCatalogCache();
  await apiPost("/catalog/quantity-types/delete", { productTypeCode, code });
}


// ==================== Shared, cached catalog (all four lists at once) ====================

export interface CatalogBundle {
  varieties: VarietyConfig[];
  productTypes: ProductTypeConfig[];
  qualityGrades: QualityGradeConfig[];
  quantityTypes: QuantityTypeConfig[];
}

const CATALOG_CACHE_KEY = "ofsp.catalog.v1";
/** Younger than this: used as is, no request. Older: shown at once, refreshed in the background. */
const CATALOG_FRESH_MS = 60 * 60 * 1000;

let catalogInFlight: Promise<CatalogBundle> | null = null;
let catalogMemory: { at: number; data: CatalogBundle } | null = null;

function readStoredCatalog(): { at: number; data: CatalogBundle } | null {
  if (catalogMemory) return catalogMemory;
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; data?: CatalogBundle };
    if (typeof parsed.at !== "number" || !parsed.data || !Array.isArray(parsed.data.varieties)) return null;
    catalogMemory = { at: parsed.at, data: parsed.data };
    return catalogMemory;
  } catch {
    return null;
  }
}

function storeCatalog(data: CatalogBundle) {
  catalogMemory = { at: Date.now(), data };
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(catalogMemory));
  } catch {
    /* storage full or blocked: the in-memory copy still serves this visit */
  }
}

/** One network load of the four lists; concurrent callers share it. */
function fetchCatalog(): Promise<CatalogBundle> {
  if (!catalogInFlight) {
    catalogInFlight = Promise.all([getActiveVarieties(), getActiveProductTypes(), getActiveQualityGrades(), getAllQuantityTypes()])
      .then(([varieties, productTypes, qualityGrades, quantityTypes]) => {
        const data = { varieties, productTypes, qualityGrades, quantityTypes };
        storeCatalog(data);
        return data;
      })
      .finally(() => {
        catalogInFlight = null;
      });
  }
  return catalogInFlight;
}

/**
 * The active catalog, stale-while-revalidate: a cached copy (memory, then this
 * device's storage) is returned at once; when it is older than an hour it is
 * refreshed in the background and `onUpdate` gets the new lists. Without a
 * cache, or with `force` (after staff change the lists), it waits for the network.
 * The lists are the same for everyone, so the cache is not per user.
 */
export async function loadCatalog(
  options: { force?: boolean; onUpdate?: (data: CatalogBundle) => void } = {},
): Promise<CatalogBundle> {
  const cached = options.force ? null : readStoredCatalog();
  if (!cached) return fetchCatalog();
  if (Date.now() - cached.at > CATALOG_FRESH_MS) {
    fetchCatalog().then((data) => options.onUpdate?.(data)).catch(() => undefined);
  }
  return cached.data;
}

/** Forget the cached catalog (staff saved a change). */
export function invalidateCatalogCache() {
  catalogMemory = null;
  try {
    localStorage.removeItem(CATALOG_CACHE_KEY);
  } catch {
    /* storage blocked */
  }
}
