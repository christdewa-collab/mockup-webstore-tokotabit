import type { Order } from "./prototype-data";
import { getProduct } from "./store-data";
import { isPickupOrder, orderSettlement, type SalesEntity } from "./workflow";

export type DigitalInvoice = {
  id: string;
  paymentId: string;
  entity: SalesEntity | null;
  orders: Order[];
  goods: number;
  discount: number;
  total: number;
  goodsAfterDiscount: number;
  refunded: number;
  sellerNet: number;
  paid: boolean;
};
/** One payment may contain several entity invoices. Never duplicate allocated buyer fees. */
export function buildDigitalInvoices(orders: Order[]): DigitalInvoice[] {
  const groups = new Map<string, Order[]>();
  for (const o of orders) {
    const id = `${o.invoiceId ?? o.id}-${o.entitySnapshot?.key ?? "A"}`;
    groups.set(id, [...(groups.get(id) ?? []), o]);
  }
  return Array.from(groups, ([id, lines]) => {
    const goodsOf = (o: Order) => (o.unitPrice ?? getProduct(o.productId)?.price ?? 0) * o.qty;
    return {
      id,
      paymentId: lines[0]?.invoiceId ?? lines[0]?.id ?? id,
      entity: lines[0]?.entitySnapshot ?? null,
      orders: lines,
      goods: lines.reduce((n, o) => n + goodsOf(o), 0),
      discount: lines.reduce((n, o) => n + (o.voucherDiscount ?? 0), 0),
      goodsAfterDiscount: lines.reduce(
        (n, o) => n + Math.max(0, goodsOf(o) - (o.voucherDiscount ?? 0)),
        0,
      ),
      total: lines.reduce((n, o) => n + (o.totalPaid ?? goodsOf(o)), 0),
      refunded: lines.reduce((n, o) => n + (o.refundPayment?.amount ?? 0), 0),
      sellerNet: lines.reduce(
        (n, o) =>
          n +
          (o.status === "Dibatalkan"
            ? 0
            : orderSettlement({
                goods: goodsOf(o),
                sellerDiscount: o.voucherDiscount ?? 0,
                shippingDiscount: o.shippingDiscount ?? 0,
                pickup: isPickupOrder(o) && !o.standardPlatformFee,
              }).net),
        0,
      ),
      paid: lines.every((o) => !!o.paidAt),
    };
  });
}
