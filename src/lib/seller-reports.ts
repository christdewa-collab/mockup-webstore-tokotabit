import type { Order, ReturnCase } from "./prototype-data";
import { getProduct } from "./store-data";
import { isPickupOrder, orderSettlement } from "./workflow";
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
      const voucher = o.voucherDiscount ?? 0;
      const paidGoods = Math.max(0, gross - voucher);
      const returned = returns.find((r) => r.orderId === o.id && r.status === "Direfund");
      const cancelled = !returned && o.status === "Dibatalkan";
      const s = orderSettlement({
        goods: gross,
        sellerDiscount: voucher,
        shippingDiscount: cancelled ? 0 : (o.shippingDiscount ?? 0),
        refund: returned ? (returned.refund ?? paidGoods) : cancelled ? paidGoods : 0,
        pickup: isPickupOrder(o) && !o.standardPlatformFee,
      });
      return {
        order: o,
        gross,
        voucher,
        shippingVoucher: s.shippingDiscount,
        refund: s.refund,
        net: s.net,
        fee: s.fee,
      };
    });
  return {
    rows,
    gross: rows.reduce((n, r) => n + r.gross, 0),
    net: rows.reduce((n, r) => n + r.net, 0),
    voucher: rows.reduce((n, r) => n + r.voucher + r.shippingVoucher, 0),
    invoices: new Set(rows.map((r) => r.order.invoiceId ?? r.order.id)).size,
    qty: rows.reduce((n, r) => n + r.order.qty, 0),
    refund: rows.reduce((n, r) => n + r.refund, 0),
    refundCases: rows.filter((r) => r.refund > 0).length,
  };
}
