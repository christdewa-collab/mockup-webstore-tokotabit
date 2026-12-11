import { describe, expect, it } from "vitest";
import {
  effectiveCatalog,
  flashActive,
  productReviews,
  reviewBlocker,
} from "@/lib/storefront-settings";
import { SAMPLE_CATALOG, SAMPLE_SHOPS, SAMPLE_ORDERS } from "@/lib/prototype-data";
import { DEFAULT_SHOP_ID, orderSettlement } from "@/lib/workflow";
import { coordinateError } from "@/lib/warehouses";
import { buildDigitalInvoices } from "@/lib/invoices";
describe("Editable storefront commerce rules", () => {
  const base = SAMPLE_SHOPS[0];
  const product = SAMPLE_CATALOG[0];
  const order = SAMPLE_ORDERS[0];
  if (!base || !product || !order) throw new Error("Missing sample fixtures");
  const decoration = {
    cover: "",
    headline: "",
    showEditorial: true,
    showFlashSale: true,
    flashStart: "2026-12-11T01:00:00Z",
    flashEnd: "2026-12-11T02:00:00Z",
    flashProductIds: [product.id],
    flashPrices: { [product.id]: 100000 },
  };
  it("starts at the configured time and stops exactly at end", () => {
    expect(flashActive(decoration, Date.parse("2026-12-11T00:59:59Z"))).toBe(false);
    expect(flashActive(decoration, Date.parse("2026-12-11T01:00:00Z"))).toBe(true);
    expect(flashActive(decoration, Date.parse("2026-12-11T02:00:00Z"))).toBe(false);
  });
  it("uses promotional price only during the configured sale", () => {
    expect(
      effectiveCatalog([product], { ...base, decoration }, Date.parse("2026-12-11T01:30:00Z"))[0]
        ?.price,
    ).toBe(100000);
    expect(
      effectiveCatalog([product], { ...base, decoration }, Date.parse("2026-12-11T02:00:00Z"))[0]
        ?.price,
    ).toBe(product.price);
  });
  it("accepts reviews only for paid completed owned orders", () => {
    expect(
      reviewBlocker(
        { ...order, shopId: DEFAULT_SHOP_ID, status: "Selesai", paidAt: "2026-12-11" },
        DEFAULT_SHOP_ID,
        true,
        5,
        "Bagus",
      ),
    ).toBeNull();
    expect(
      reviewBlocker({ ...order, status: "Diproses" }, DEFAULT_SHOP_ID, true, 5, "Bagus"),
    ).not.toBeNull();
    expect(reviewBlocker(order, DEFAULT_SHOP_ID, false, 5, "Bagus")).not.toBeNull();
  });
  it("prevents duplicate and invalid ratings", () => {
    const done = {
      ...order,
      shopId: DEFAULT_SHOP_ID,
      status: "Selesai" as const,
      paidAt: "2026-12-11",
    };
    expect(
      reviewBlocker(
        { ...done, review: { rating: 5, text: "Bagus" } },
        DEFAULT_SHOP_ID,
        true,
        4,
        "Ulang",
      ),
    ).not.toBeNull();
    expect(reviewBlocker(done, DEFAULT_SHOP_ID, true, 6, "Bagus")).not.toBeNull();
  });
  it("isolates product review averages by shop", () => {
    const reviews = productReviews(
      [
        {
          ...order,
          shopId: DEFAULT_SHOP_ID,
          status: "Selesai",
          review: { rating: 5, text: "Bagus" },
        },
        {
          ...order,
          id: "other",
          shopId: "other",
          status: "Selesai",
          review: { rating: 1, text: "Buruk" },
        },
      ],
      DEFAULT_SHOP_ID,
      order.productId,
    );
    expect(reviews.average).toBe(5);
    expect(reviews.reviews).toHaveLength(1);
  });
  it("validates geographic coordinate ranges", () => {
    expect(coordinateError(-7.2575, 112.7521)).toBeNull();
    expect(coordinateError(91, 112)).not.toBeNull();
    expect(coordinateError(-7, 181)).not.toBeNull();
  });
  it("excludes shipping from entity goods reference and 5% payout", () => {
    const invoice = buildDigitalInvoices([
      {
        ...order,
        unitPrice: 200000,
        qty: 1,
        voucherDiscount: 20000,
        shippingCost: 30000,
        totalPaid: 211000,
      },
    ])[0];
    expect(invoice?.goodsAfterDiscount).toBe(180000);
    expect(orderSettlement({ goods: 200000, sellerDiscount: 20000, pickup: false }).net).toBe(
      171000,
    );
  });
});
