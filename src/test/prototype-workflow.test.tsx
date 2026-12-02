import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { CartProvider, useCart } from "@/lib/cart";
import { SAMPLE_ORDERS, SAMPLE_SHOPS } from "@/lib/prototype-data";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>
    <CartProvider>{children}</CartProvider>
  </PrototypeProvider>
);
const setup = () => renderHook(() => ({ p: usePrototype(), c: useCart() }), { wrapper });
const create = (h: ReturnType<typeof setup>, type: "online" | "pickup" | "preorder" = "online") => {
  let ids: string[] | null = null;
  act(() => {
    h.result.current.p.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true });
    ids = h.result.current.p.placeOrders([
      {
        buyer: "Dewa",
        buyerPhone: "081234567890",
        productId: "bor-500w",
        variant: "500W",
        qty: 1,
        unitPrice: 485000,
        totalPaid: 508000,
        type,
        courier: "JNE",
        payDeadline: "2026-12-15T12:00:00Z",
        ...(type === "preorder" ? { poDays: 7 } : {}),
      },
    ]);
  });
  // Pickup is legacy-only: insert an explicit historical fixture, never a new checkout.
  if (type === "pickup") {
    const id = "LEGACY-PICKUP";
    act(() => h.result.current.p.setOrders(os => [...os, { id, buyer: "Dewa", buyerPhone: "081234567890", productId: "bor-500w", variant: "500W", qty: 1, unitPrice: 485000, totalPaid: 508000, type: "pickup", status: "Belum bayar", courier: "Ambil di toko", tracking: "", paidAt: "", managed: true }]));
    return id;
  }
  const first = (ids as string[] | null)?.[0];
  if (!first) throw new Error("Expected created order");
  return first;
};
describe("Connected workflow state", () => {
  it("pickup auto-completes exactly after three days and credits without 5%", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-25T10:00:00Z"));
    const h = setup();
    const id = create(h, "pickup");
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => h.result.current.p.advanceOrder(id, "siap-diambil"));
    act(() => h.result.current.p.setNow("2026-11-28T09:59:59Z"));
    expect(h.result.current.p.orders.find((o) => o.id === id)?.status).toBe("Siap diambil");
    act(() => h.result.current.p.setNow("2026-11-28T10:00:00Z"));
    expect(h.result.current.p.orders.find((o) => o.id === id)?.status).toBe("Selesai");
    expect(h.result.current.p.available).toBe(850000);
  });
  it("unanswered paid online order cancels after two business days and refunds all charges", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-20T10:00:00Z"));
    const h = setup();
    const id = create(h);
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => h.result.current.p.setNow("2026-11-24T09:59:59Z"));
    expect(h.result.current.p.orders.find((o) => o.id === id)?.status).toBe("Dibayar");
    act(() => h.result.current.p.setNow("2026-11-24T10:00:00Z"));
    expect(h.result.current.p.orders.find((o) => o.id === id)?.status).toBe("Dibatalkan");
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment?.amount).toBe(508000);
  });
  it("simultaneous duplicate rejection cannot double-refund", () => {
    const h = setup();
    const id = create(h);
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "tolak", { reason: "Rusak" })).toBe(true);
      expect(h.result.current.p.advanceOrder(id, "tolak", { reason: "Rusak" })).toBe(false);
    });
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment?.amount).toBe(508000);
  });
  it("new shop stays unpublished until profile, documents, approval, bank, Sub ID and live photo exist", () => {
    const h = setup();
    const shop = {
      id: "toko-baru",
      name: "Toko Baru",
      owner: "Dewa",
      email: "dewa@example.com",
      city: "",
      description: "",
      status: "Undangan terkirim" as const,
      businessType: "Perorangan" as const,
      legalName: "",
      npwp: "",
      documents: [],
      profileComplete: false,
      midtransSubId: "",
    };
    act(() => {
      h.result.current.p.setShops((ss) => [...ss, shop]);
      h.result.current.p.setActiveShopId(shop.id);
    });
    expect(h.result.current.p.storefrontLive).toBe(false);
    expect(h.result.current.p.available).toBe(0);
    act(() =>
      h.result.current.p.setShops((ss) =>
        ss.map((s) =>
          s.id === shop.id
            ? {
                ...s,
                status: "Terverifikasi",
                profileComplete: true,
                documents: ["KTP pemilik", "NPWP"],
                midtransSubId: "SUB-NEW",
              }
            : s,
        ),
      ),
    );
    expect(h.result.current.p.storefrontLive).toBe(false);
    act(() =>
      h.result.current.p.setAccounts((as) => [
        ...as,
        {
          id: "AC-NEW",
          shop: shop.name,
          shopId: shop.id,
          bank: "BCA",
          name: "Dewa",
          number: "12345",
          status: "Terverifikasi",
          primary: true,
          nameMismatch: false,
          proof: "bank.jpg",
        },
      ]),
    );
    expect(h.result.current.p.storefrontLive).toBe(false);
    const source = h.result.current.p.catalog[0];
    if (!source) throw new Error("Expected sample product");
    act(() =>
      h.result.current.p.setCatalog((cs) => [
        ...cs,
        {
          ...source,
          id: "new-product",
          shopId: shop.id,
          photo: "data:image/png;base64,test",
          status: "Live",
        },
      ]),
    );
    expect(h.result.current.p.shop?.status).toBe("Aktif");
    expect(h.result.current.p.storefrontLive).toBe(true);
    act(() =>
      h.result.current.p.setShops((ss) =>
        ss.map((s) => (s.id === shop.id ? { ...s, status: "Ditangguhkan", reason: "Audit" } : s)),
      ),
    );
    expect(h.result.current.p.storefrontLive).toBe(false);
  });
  it("cart remains while awaiting payment, then clears only paid lines", () => {
    const h = setup();
    act(() => h.result.current.c.add("bor-500w", "500W", 1));
    const id = create(h);
    expect(h.result.current.c.count).toBe(1);
    expect(h.result.current.p.myCatalog.find((p) => p.id === "bor-500w")?.stock).toBe(11);
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "bayar")).toBe(true);
    });
    expect(h.result.current.c.count).toBe(0);
    expect(h.result.current.p.orders.find((o) => o.id === id)?.status).toBe("Dibayar");
  });
  it("unpaid cancellation restores reserved stock and never refunds money that was not paid", () => {
    const h = setup();
    const id = create(h);
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "batal-pembeli")).toBe(true);
    });
    expect(h.result.current.p.myCatalog.find((p) => p.id === "bor-500w")?.stock).toBe(12);
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment).toBeUndefined();
  });
  it("seller rejection refunds all paid charges exactly once and restores stock", () => {
    const h = setup();
    const id = create(h);
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "tolak", { reason: "Stok rusak" })).toBe(true);
    });
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment?.amount).toBe(508000);
    expect(h.result.current.p.available).toBe(365000);
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "tolak", { reason: "Ulang" })).toBe(false);
    });
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment?.amount).toBe(508000);
  });
  it("pickup checks the buyer code and credits subtotal with zero platform fee", () => {
    const h = setup();
    const id = create(h, "pickup");
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => h.result.current.p.advanceOrder(id, "siap-diambil"));
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "serahkan", { pickupCode: "wrong" })).toBe(false);
    });
    const code = h.result.current.p.orders.find((o) => o.id === id)?.pickupCode;
    if (!code) throw new Error("Expected pickup code");
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "serahkan", { pickupCode: code })).toBe(true);
    });
    expect(h.result.current.p.available).toBe(850000);
  });
  it("new orders auto-complete on arrival + 3 days without modifying historical samples", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-25T10:00:00Z"));
    const h = setup();
    const id = create(h);
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => h.result.current.p.advanceOrder(id, "terima"));
    act(() => {
      expect(h.result.current.p.advanceOrder(id, "kirim")).toBe(false);
      h.result.current.p.advanceOrder(id, "kirim", { tracking: "JN123" });
    });
    act(() => h.result.current.p.advanceOrder(id, "tandai-sampai"));
    act(() => h.result.current.p.setNow("2026-11-28T10:00:00Z"));
    expect(h.result.current.p.orders.find((o) => o.id === id)?.status).toBe("Selesai");
    expect(h.result.current.p.available).toBe(825750);
    expect(
      h.result.current.p.orders.filter((o) => SAMPLE_ORDERS.some((s) => s.id === o.id)),
    ).toEqual(SAMPLE_ORDERS);
    expect(h.result.current.p.shops).toEqual(SAMPLE_SHOPS);
  });
  it("paid arrival return holds funds, requires actual video, tracks return and refunds without double credit", () => {
    const h = setup();
    const id = create(h);
    act(() => h.result.current.p.advanceOrder(id, "bayar"));
    act(() => h.result.current.p.advanceOrder(id, "terima"));
    act(() => h.result.current.p.advanceOrder(id, "kirim", { tracking: "JN123" }));
    act(() => h.result.current.p.advanceOrder(id, "tandai-sampai"));
    const createURL = vi.fn(() => "blob:test-video");
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL: createURL, revokeObjectURL: vi.fn() }),
    );
    act(() => {
      expect(
        h.result.current.p.requestReturn(id, {
          reason: "Rusak",
          video: new File(["video"], "unboxing.mp4", { type: "video/mp4" }),
          uncut: true,
        }),
      ).toBeNull();
    });
    expect(h.result.current.p.available).toBe(365000);
    const r = h.result.current.p.returns.find((r) => r.orderId === id);
    if (!r) throw new Error("Expected return");
    act(() => {
      expect(
        h.result.current.p.advanceReturn(r.id, "setujui", { returnShippingPayer: "seller" }),
      ).toBe(true);
    });
    act(() => {
      expect(h.result.current.p.advanceReturn(r.id, "kirim-balik")).toBe(false);
    });
    act(() => h.result.current.p.advanceReturn(r.id, "kirim-balik", { tracking: "RET123" }));
    act(() => {
      expect(
        h.result.current.p.advanceReturn(r.id, "terima-barang", {
          refund: 200000,
          decision: "Cacat sebagian",
        }),
      ).toBe(true);
    });
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment?.amount).toBe(200000);
    expect(h.result.current.p.available).toBe(635750);
    act(() => {
      expect(
        h.result.current.p.advanceReturn(r.id, "terima-barang", {
          refund: 200000,
          decision: "Ulang",
        }),
      ).toBe(false);
    });
    expect(h.result.current.p.orders.find(o => o.id === id)?.refundPayment?.amount).toBe(200000);
  });
});
