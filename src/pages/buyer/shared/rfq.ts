/** Paths of the buyer's requests for quotes and price offers (under "More"). */
export const BUYER_RFQS = "/dashboard/buyer/rfqs";
export const BUYER_RFQ_NEW = "/dashboard/buyer/rfqs/new";
export const rfqPath = (id: string) => `${BUYER_RFQS}/${encodeURIComponent(id)}`;
export const BUYER_OFFERS = "/dashboard/buyer/negotiations";
export const negotiationPath = (id: string) => `${BUYER_OFFERS}/${encodeURIComponent(id)}`;
export const BUYER_SPENDING = "/dashboard/buyer/spending";
