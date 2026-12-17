import { describe, expect, it } from "vitest";
import { sellerReport } from "@/lib/seller-reports";
import type { Order } from "@/lib/prototype-data";
const base: Order = {
  id: "INV-1",
  buyer: "Dewa",
  productId: "bor-500w",
  unitPrice: 100000,
  qty: 2,
  type: "online",
  status: "Dibayar",
  paidAt: "2026-12-02T03:00:00Z",
  courier: "JNE",
  tracking: "",
};
describe("Seller report paid invoice basis", () => {
  it("includes paid processing/shipping invoices but never unpaid invoices", () => {
    const report = sellerReport(
      [
        base,
        { ...base, id: "INV-2", status: "Diproses", qty: 3 },
        { ...base, id: "INV-3", status: "Dikirim", qty: 1 },
        { ...base, id: "INV-4", status: "Belum bayar", paidAt: "", qty: 100 },
      ],
      [],
    );
    expect(report.gross).toBe(600000);
    expect(report.net).toBe(570000);
    expect(report.invoices).toBe(3);
    expect(report.qty).toBe(6);
  });
  it("net deducts refunded goods and 5% platform fee while quantities remain gross", () => {
    const report = sellerReport(
      [base],
      [
        {
          id: "RT-1",
          orderId: base.id,
          status: "Direfund",
          reason: "Cacat",
          evidence: "video.mp4",
          refund: 100000,
        },
      ],
    );
    expect(report.gross).toBe(200000);
    expect(report.net).toBe(95000);
    expect(report.refund).toBe(100000);
    expect(report.qty).toBe(2);
    expect(report.refundCases).toBe(1);
  });
  it("paid cancellation keeps gross invoice history but contributes zero net", () => {
    const r = sellerReport([{ ...base, status: "Dibatalkan" }], []);
    expect(r.gross).toBe(200000);
    expect(r.net).toBe(0);
    expect(r.refund).toBe(200000);
  });
  it("period and status filters apply to all metrics", () => {
    const r = sellerReport(
      [base, { ...base, id: "INV-2", paidAt: "2026-12-01", status: "Dikirim" }],
      [],
      "2026-12-02",
      "2026-12-02",
      "Dibayar",
    );
    expect(r.invoices).toBe(1);
    expect(r.qty).toBe(2);
    expect(r.gross).toBe(200000);
  });
});
