/**
 * Paths of the buyer's requests and price offers. Bulk requests and requests for
 * quotes share ONE Requests list and ONE "New request" form (audit 3, decision 2);
 * a formal quote request keeps its own detail page (notification links).
 */
export const BUYER_RFQS = "/dashboard/buyer/sourcing-requests";
export const BUYER_REQUEST_NEW = "/dashboard/buyer/sourcing-requests/new";
export const BUYER_RFQ_NEW = `${BUYER_REQUEST_NEW}?formal=1`;
export const rfqPath = (id: string) => `/dashboard/buyer/rfqs/${encodeURIComponent(id)}`;
export const BUYER_OFFERS = "/dashboard/buyer/negotiations";
export const negotiationPath = (id: string) => `${BUYER_OFFERS}/${encodeURIComponent(id)}`;
export const BUYER_SPENDING = "/dashboard/buyer/spending";
