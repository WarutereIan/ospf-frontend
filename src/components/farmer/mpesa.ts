/** Helpers for the first-accept M-Pesa check (MpesaConfirm.tsx). */
export const mpesaConfirmedKey = (userId: string) => `ofsp_mpesa_confirmed:${userId}`;

/** True once this farmer confirmed their M-Pesa number on this phone. */
export function mpesaConfirmed(userId: string | undefined): boolean {
  if (!userId) return false;
  try {
    return localStorage.getItem(mpesaConfirmedKey(userId)) === "1";
  } catch {
    return false;
  }
}

/** "+254712345678" → "0712 345 678". */
export function showPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  const local = d.startsWith("254") ? `0${d.slice(3)}` : d.startsWith("0") ? d : `0${d}`;
  return local.length === 10 ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : phone;
}
