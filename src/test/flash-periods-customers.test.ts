import { describe, expect, it } from "vitest";
import {
  activeFlashSession,
  effectiveCatalog,
  flashSessionsError,
} from "@/lib/storefront-settings";
import { shopCustomers, visibleSellerSections } from "@/lib/customers";
import { SAMPLE_CATALOG, SAMPLE_SHOPS, type Order } from "@/lib/prototype-data";

const shop = SAMPLE_SHOPS[0];
const a = SAMPLE_CATALOG[0];
const b = SAMPLE_CATALOG[1];
if (!shop || !a || !b) throw new Error("Missing sample fixtures");
const at = (time: string) => Date.parse(`2026-12-11T${time}:00Z`);
const decoration = {
  cover: "",
  headline: "",
  showEditorial: true,
  showFlashSale: true,
  flashSessions: [
    {
      id: "siang",
      start: "2026-12-11T05:00:00Z",
      end: "2026-12-11T08:00:00Z",
      prices: { [a.id]: a.price - 1000 },
    },
    {
      id: "malam",
      start: "2026-12-11T12:00:00Z",
      end: "2026-12-11T15:00:00Z",
      prices: { [b.id]: b.price - 2000 },
    },
  ],
};

describe("Flash Sale with many periods", () => {
  it("applies each period's own products and prices only inside that period", () => {
    const price = (time: string) =>
      effectiveCatalog([a, b], { ...shop, decoration }, at(time)).map((p) => p.price);
    expect(price("06:00")).toEqual([a.price - 1000, b.price]);
    expect(price("10:00")).toEqual([a.price, b.price]);
    expect(price("13:00")).toEqual([a.price, b.price - 2000]);
    expect(activeFlashSession(decoration, at("13:00"))?.id).toBe("malam");
    expect(activeFlashSession(decoration, at("15:00"))).toBeUndefined();
  });
  it("turns every period off when Flash Sale is switched off", () => {
    expect(
      activeFlashSession({ ...decoration, showFlashSale: false }, at("06:00")),
    ).toBeUndefined();
  });
  it("accepts separate periods and rejects overlapping ones", () => {
    expect(flashSessionsError(decoration.flashSessions, [a, b])).toBeNull();
    expect(
      flashSessionsError(
        [
          decoration.flashSessions[0]!,
          { ...decoration.flashSessions[1]!, start: "2026-12-11T07:00:00Z" },
        ],
        [a, b],
      ),
    ).toBe("Periode flash sale tidak boleh bertumpuk.");
  });
  it("rejects an emptied promo price, a price not below normal, and a period without products", () => {
    const session = { start: "2026-12-11T05:00:00Z", end: "2026-12-11T08:00:00Z" };
    expect(flashSessionsError([{ ...session, prices: { [a.id]: null } }], [a])).toMatch(
      /harga promo/,
    );
    expect(flashSessionsError([{ ...session, prices: { [a.id]: a.price } }], [a])).toMatch(
      /harga promo/,
    );
    expect(flashSessionsError([{ ...session, prices: {} }], [a])).toMatch(/minimal satu produk/);
    expect(
      flashSessionsError([{ ...session, end: session.start, prices: { [a.id]: 1 } }], [a]),
    ).toMatch(/akhir harus setelah/);
  });
});

describe("Customers menu access", () => {
  const ids = (s: { customersEnabled?: boolean } | undefined) =>
    visibleSellerSections(s).map((x) => x.id);
  it("hides Customers until Webmaster opens it for the shop", () => {
    expect(ids(undefined)).not.toContain("customers");
    expect(ids({})).not.toContain("customers");
    expect(ids({ customersEnabled: false })).not.toContain("customers");
    expect(ids({ customersEnabled: true })).toContain("customers");
  });
  it("lists paid buyers of the shop only", () => {
    const order: Order = {
      id: "INV-1",
      buyer: "Dewa",
      buyerEmail: "dewa@example.com",
      buyerPhone: "081234567890",
      productId: a.id,
      unitPrice: 100000,
      qty: 2,
      type: "online",
      status: "Dibayar",
      paidAt: "2026-12-02T03:00:00Z",
      courier: "JNE",
      tracking: "",
      shopId: "toko-a",
    };
    const rows = shopCustomers(
      [
        order,
        { ...order, id: "INV-2", qty: 1, paidAt: "2026-12-05T03:00:00Z" },
        { ...order, id: "INV-3", status: "Belum bayar", paidAt: "" },
        { ...order, id: "INV-4", shopId: "toko-b" },
      ],
      [],
      "toko-a",
    );
    expect(rows).toEqual([
      {
        key: "dewa@example.com",
        name: "Dewa",
        phone: "081234567890",
        invoices: 2,
        spent: 300000,
        last: "2026-12-05T03:00:00Z",
      },
    ]);
  });
});
