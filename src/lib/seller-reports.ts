import type { Order, ReturnCase } from "./prototype-data";
import { getProduct } from "./store-data";
import { isPickupOrder, refundSellerDeduction, sellerEarning } from "./workflow";
/** Paid invoice basis; original quantities stay gross and refund cases remain separate. */
export function sellerReport(
  orders: Order[],
  returns: ReturnCase[],
  from = "",
  to = "",
  status = "Semua",
) {
  const rows = orders
    .filter(
      (o) =>
        !!o.paidAt &&
        (!from || o.paidAt.slice(0, 10) >= from) &&
        (!to || o.paidAt.slice(0, 10) <= to) &&
        (status === "Semua" || o.status === status),
    )
    .map((o) => {
      const gross = (o.unitPrice ?? getProduct(o.productId)?.price ?? 0) * o.qty;
      const returned = returns.find((r) => r.orderId === o.id && r.status === "Direfund");
      const refund = returned
        ? Math.min(gross, returned.refund ?? gross)
        : o.status === "Dibatalkan"
          ? gross
          : 0;
      const net =
        sellerEarning(gross, isPickupOrder(o)) -
        refundSellerDeduction(refund, gross, isPickupOrder(o));
      return { order: o, gross, refund, net, fee: gross - refund - net };
    });
  return {
    rows,
    gross: rows.reduce((n, r) => n + r.gross, 0),
    net: rows.reduce((n, r) => n + r.net, 0),
    invoices: new Set(rows.map((r) => r.order.invoiceId ?? r.order.id)).size,
    qty: rows.reduce((n, r) => n + r.order.qty, 0),
    refund: rows.reduce((n, r) => n + r.refund, 0),
    refundCases: rows.filter((r) => r.refund > 0).length,
  };
}
