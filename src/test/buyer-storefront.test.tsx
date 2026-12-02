import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buyerDestination, filterStorefrontProducts } from "@/lib/buyer-storefront";
import {
  buyerMatchesOrder,
  belongsToShop,
  checkoutBuyerIdentity,
  matchesBuyerOrderTab,
  type OrderStatus,
} from "@/lib/workflow";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { SAMPLE_CATALOG } from "@/lib/prototype-data";

afterEach(cleanup);
describe("Buyer order status segments", () => {
  it.each([
    ["Belum bayar", "unpaid"],
    ["Dibayar", "paid"],
    ["Diproses", "processing"],
    ["Dikirim", "shipping"],
    ["Sampai", "delivered"],
    ["Selesai", "completed"],
    ["Pengembalian", "refund"],
    ["Dibatalkan", "cancelled"],
  ] as const)("maps %s to the expected buyer segment %s", (status, tab) => {
    expect(matchesBuyerOrderTab({ status, paidAt: "2026-11-25" }, tab)).toBe(true);
    expect(
      matchesBuyerOrderTab(
        { status, paidAt: "2026-11-25" },
        tab === "unpaid" ? "completed" : "unpaid",
      ),
    ).toBe(false);
  });
  it("unpaid cancellations have no refund; paid cancellations retain both histories", () => {
    expect(matchesBuyerOrderTab({ status: "Dibatalkan", paidAt: "" }, "refund")).toBe(false);
    expect(matchesBuyerOrderTab({ status: "Dibatalkan", paidAt: "2026-11-25" }, "refund")).toBe(
      true,
    );
    expect(matchesBuyerOrderTab({ status: "Dibatalkan", paidAt: "2026-11-25" }, "cancelled")).toBe(
      true,
    );
  });
  it("a partial refund remains visible after the order completes, unlike a rejected return", () => {
    expect(
      matchesBuyerOrderTab({ status: "Selesai", paidAt: "2026-11-25" }, "refund", {
        status: "Direfund",
      }),
    ).toBe(true);
    expect(
      matchesBuyerOrderTab({ status: "Selesai", paidAt: "2026-11-25" }, "refund", {
        status: "Ditolak",
      }),
    ).toBe(false);
  });
  it("all includes every existing workflow status without changing a record", () => {
    const statuses: OrderStatus[] = [
      "Belum bayar",
      "Dibayar",
      "Diproses",
      "Siap diambil",
      "Dikirim",
      "Sampai",
      "Selesai",
      "Pengembalian",
      "Dibatalkan",
    ];
    const records = statuses.map((status) => ({ status, paidAt: "2026-11-25" }));
    const before = structuredClone(records);
    expect(records.filter((o) => matchesBuyerOrderTab(o, "all"))).toHaveLength(9);
    expect(records).toEqual(before);
  });
});

describe("Single-store buyer browsing and identity", () => {
  it("search really filters live catalog products, independent of product presentation", () => {
    expect(
      filterStorefrontProducts(SAMPLE_CATALOG, "  BOR listrik  ", "").map((p) => p.id),
    ).toEqual(["bor-500w"]);
    expect(filterStorefrontProducts(SAMPLE_CATALOG, "not-a-product", "")).toHaveLength(0);
    expect(
      filterStorefrontProducts(
        SAMPLE_CATALOG.map((p) => ({ ...p, status: "Draft" })),
        "",
        "",
      ),
    ).toHaveLength(0);
  });
  it("categories filter the same catalog, not another shop or all products", () => {
    expect(filterStorefrontProducts(SAMPLE_CATALOG, "", "elektronik").map((p) => p.id)).toEqual([
      "kipas",
      "headset",
    ]);
    expect(filterStorefrontProducts(SAMPLE_CATALOG, "", "rumah").map((p) => p.id)).toEqual([
      "blender",
      "lampu",
    ]);
    expect(filterStorefrontProducts(SAMPLE_CATALOG, "bor", "elektronik")).toHaveLength(0);
    expect(
      filterStorefrontProducts(SAMPLE_CATALOG, "", "perkakas-pilihan").map((p) => p.id),
    ).toContain("bor-500w");
  });
  it("account access returns to buyer orders or checkout, never seller onboarding or an external URL", () => {
    expect(buyerDestination(undefined)).toBe("/pesanan");
    expect(buyerDestination("/checkout")).toBe("/checkout");
    expect(buyerDestination("/seller")).toBe("/pesanan");
    expect(buyerDestination("https://example.com")).toBe("/pesanan");
  });
  it("changing a shipping recipient cannot change the simulated account owner", () => {
    const buyer = {
      name: "Dewa",
      phone: "081234567890",
      email: "dewa@example.com",
      simulated: true,
    };
    const identity = checkoutBuyerIdentity(buyer, { name: "Penerima Lain", phone: "089999999999" });
    if (!identity) throw new Error("Expected account identity");
    expect(identity).toEqual(buyer);
    expect(buyerMatchesOrder(buyer, { buyer: identity.name, buyerPhone: identity.phone })).toBe(
      true,
    );
    expect(checkoutBuyerIdentity(null, { name: " Tamu ", phone: "0812 3456 7890" })).toBeNull();
  });
  it("order segments contain only this buyer and this shop, even for identical display names", () => {
    const buyer = { name: "Dewa", phone: "081234567890" };
    const records = [
      { id: "mine", buyer: "Dewa", buyerPhone: buyer.phone, shopId: "teknik-jaya" },
      { id: "other-buyer", buyer: "Dewa", buyerPhone: "089999999999", shopId: "teknik-jaya" },
      { id: "other-shop", buyer: "Dewa", buyerPhone: buyer.phone, shopId: "rumah-ceria" },
    ];
    expect(
      records
        .filter((o) => belongsToShop(o, "teknik-jaya") && buyerMatchesOrder(buyer, o))
        .map((o) => o.id),
    ).toEqual(["mine"]);
  });
  it("a new cancelled unpaid checkout moves segments without inventing a refund or rewriting samples", () => {
    const h = renderHook(() => usePrototype(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <PrototypeProvider>{children}</PrototypeProvider>
      ),
    });
    const samples = structuredClone(h.result.current.orders);
    let id = "";
    act(() => {
      h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true });
      id =
        h.result.current.placeOrders([
          {
            buyer: "Dewa",
            buyerPhone: "081234567890",
            productId: "bor-500w",
            variant: "500W",
            qty: 1,
            unitPrice: 485000,
            totalPaid: 490000,
            type: "online",
            courier: "JNE",
            payDeadline: "2099-12-01T00:00:00Z",
          },
        ])?.[0] ?? "";
    });
    const unpaid = h.result.current.orders.find((o) => o.id === id);
    if (!unpaid) throw new Error("Expected new unpaid order");
    expect(matchesBuyerOrderTab(unpaid, "unpaid")).toBe(true);
    act(() => expect(h.result.current.advanceOrder(id, "batal-pembeli")).toBe(true));
    const cancelled = h.result.current.orders.find((o) => o.id === id);
    if (!cancelled) throw new Error("Expected cancellation");
    expect(matchesBuyerOrderTab(cancelled, "cancelled")).toBe(true);
    expect(matchesBuyerOrderTab(cancelled, "unpaid")).toBe(false);
    expect(matchesBuyerOrderTab(cancelled, "refund")).toBe(false);
    expect(h.result.current.orders.find(o => o.id === id)?.refundPayment).toBeUndefined();
    expect(h.result.current.orders.filter((o) => o.id !== id)).toEqual(samples);
  });
  it("a new checkout retains its recipient separately from the buyer for seller and buyer details", () => {
    const h = renderHook(() => usePrototype(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <PrototypeProvider>{children}</PrototypeProvider>
      ),
    });
    const recipient = {
      name: "Penerima Lain",
      phone: "089999999999",
      address: "Jl. Mawar 1, Surabaya",
    };
    let id = "";
    act(() => {
      h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true });
      id =
        h.result.current.placeOrders([
          {
            buyer: "Dewa",
            buyerPhone: "081234567890",
            recipient,
            paymentMethod: "qris",
            productId: "bor-500w",
            variant: "500W",
            qty: 1,
            unitPrice: 485000,
            totalPaid: 490000,
            type: "online",
            courier: "JNE",
            payDeadline: "2099-12-01T00:00:00Z",
          },
        ])?.[0] ?? "";
    });
    const order = h.result.current.orders.find((o) => o.id === id);
    expect(order?.recipient).toEqual(recipient);
    expect(order?.buyerPhone).toBe("081234567890");
    expect(order?.paymentMethod).toBe("qris");
  });
});
