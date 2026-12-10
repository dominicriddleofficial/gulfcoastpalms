import { paymentBalance } from "../_shared/security-policy.ts";

export type DepositQuote = {
  id: string; business_id: string; customer_id: string | null; status: string;
  deleted_at?: string | null; deposit_required_flag?: boolean | null;
  accepted_snapshot: { total?: number; deposit_amount?: number } | null;
  businesses?: { shortcode?: string } | null;
};
export type DepositInvoice = {
  id: string; quote_id?: string | null; business_id: string; customer_id?: string | null;
  status: string; deleted_at?: string | null; total?: number | string | null;
  balance_due?: number | string | null; amount_paid?: number | string | null;
  deposit_required?: boolean; deposit_paid?: boolean; deposit_amount?: number | string | null;
};
export type DepositTarget = { invoiceId: string; chargeCents: number; quote: DepositQuote };
const cents = (value: unknown) => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;

export function eligibleDepositQuote(quote: DepositQuote): boolean {
  const total = cents(quote.accepted_snapshot?.total);
  const deposit = cents(quote.accepted_snapshot?.deposit_amount);
  return !quote.deleted_at && !!quote.customer_id && quote.businesses?.shortcode?.toUpperCase() === "PPS"
    && ["approved", "accepted", "won", "converted"].includes(quote.status)
    && quote.deposit_required_flag === true && !!quote.accepted_snapshot
    && total > 0 && deposit > 0 && deposit <= total;
}

/** Only a service-RPC-selected full invoice can bypass the public draft prohibition. */
export function validatedDepositCharge(invoice: DepositInvoice, target: DepositTarget): number | null {
  const quote = target.quote;
  if (!eligibleDepositQuote(quote) || invoice.id !== target.invoiceId || invoice.quote_id !== quote.id
    || invoice.business_id !== quote.business_id || invoice.customer_id !== quote.customer_id
    || invoice.deleted_at || !["draft", "sent", "viewed", "partial", "overdue"].includes(invoice.status)
    || !invoice.deposit_required || invoice.deposit_paid
    || cents(invoice.total) !== cents(quote.accepted_snapshot?.total)
    || cents(invoice.deposit_amount) !== cents(quote.accepted_snapshot?.deposit_amount)) return null;
  const owed = cents(quote.accepted_snapshot?.deposit_amount) - cents(invoice.amount_paid);
  if (owed <= 0 || !Number.isInteger(target.chargeCents) || target.chargeCents !== owed) return null;
  const charge = Math.min(owed, paymentBalance(invoice));
  return charge > 0 ? charge : null;
}