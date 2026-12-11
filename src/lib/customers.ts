import { sellerSections, type Order, type ReturnCase, type Shop } from "./prototype-data";
import { sellerReport } from "./seller-reports";
import { belongsToShop } from "./workflow";
/** One row per buyer of a shop, on the paid-invoice basis the seller reports use. */
export function shopCustomers(orders: Order[], returns: ReturnCase[], shopId: string) {
  const rows = sellerReport(
    orders.filter((o) => belongsToShop(o, shopId)),
    returns,
  ).rows;
  const map = new Map<
    string,
    { key: string; name: string; phone: string; invoices: Set<string>; spent: number; last: string }
  >();
  for (const r of rows) {
    const o = r.order;
    const key = (o.buyerEmail ?? o.buyer).trim().toLowerCase();
    const c = map.get(key) ?? {
      key,
      name: o.buyer,
      phone: "",
      invoices: new Set<string>(),
      spent: 0,
      last: "",
    };
    c.invoices.add(o.invoiceId ?? o.id);
    c.spent += r.gross - r.voucher - r.refund;
    if (o.paidAt > c.last) c.last = o.paidAt;
    if (o.buyerPhone) c.phone = o.buyerPhone;
    map.set(key, c);
  }
  return [...map.values()]
    .map(({ invoices, ...c }) => ({ ...c, invoices: invoices.size }))
    .sort((a, b) => b.spent - a.spent);
}
/** Customers stays out of the seller menu until Webmaster opens it for the shop. */
export const visibleSellerSections = (shop: Pick<Shop, "customersEnabled"> | undefined) =>
  sellerSections.filter((s) => s.id !== "customers" || !!shop?.customersEnabled);
