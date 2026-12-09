import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canSubmitBusiness, buyerMatchesOrder } from "@/lib/workflow";
import { CartProvider, useCart } from "@/lib/cart";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const setup = () => {
  const h = renderHook(() => usePrototype(), { wrapper });
  act(() => h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true }));
  return h;
};
const item = {
  buyer: "Dewa",
  buyerPhone: "081234567890",
  productId: "bor-500w",
  variant: "500W",
  qty: 1,
  unitPrice: 485000,
  totalPaid: 508000,
  type: "online" as const,
  courier: "JNE",
  payDeadline: "2026-12-15T12:00:00Z",
};
function create(h: ReturnType<typeof setup>) {
  let id = "";
  act(() => {
    id = h.result.current.placeOrders([item])?.[0] ?? "";
  });
  if (!id) throw new Error("Expected new order");
  return id;
}
describe("Pre-repository state regressions", () => {
  it("an invitation can only be accepted once, never returning to unaccepted state", () => {
    const h = setup();
    const s = h.result.current.shops[2];
    if (!s) throw new Error("Expected setup shop");
    act(() =>
      h.result.current.setShops((ss) => [
        ...ss,
        { ...s, id: "new-invitation", status: "Undangan terkirim", invitationAccepted: false },
      ]),
    );
    act(() => {
      expect(
        h.result.current.acceptInvitation("new-invitation", "password123", "password123"),
      ).toBe(true);
      expect(
        h.result.current.acceptInvitation("new-invitation", "password123", "password123"),
      ).toBe(false);
    });
    expect(h.result.current.shops.find((s) => s.id === "new-invitation")?.status).toBe(
      "Menyiapkan toko",
    );
  });
  it("business uploads cannot submit an unaccepted, suspended, or already queued shop", () => {
    expect(canSubmitBusiness("Undangan terkirim")).toBe(false);
    expect(canSubmitBusiness("Ditangguhkan")).toBe(false);
    expect(canSubmitBusiness("Menunggu verifikasi")).toBe(false);
    expect(canSubmitBusiness("Perlu revisi")).toBe(true);
  });
  it("cannot approve extension after the pre-order has already shipped", () => {
    const h = setup();
    act(() => expect(h.result.current.requestExtension("TB-1030", 2)).toBe(true));
    act(() =>
      expect(h.result.current.advanceOrder("TB-1030", "kirim", { tracking: "PO123" })).toBe(true),
    );
    const shipped = h.result.current.orders.find((o) => o.id === "TB-1030");
    act(() => {
      expect(h.result.current.decideExtension("TB-1030", true)).toBe(false);
      expect(h.result.current.decideExtension("TB-1030", false)).toBe(false);
    });
    expect(h.result.current.orders.find((o) => o.id === "TB-1030")).toEqual(shipped);
    expect(h.result.current.orders.some(o => o.refundPayment)).toBe(false);
  });
  it("one withdrawal can only lock Rp50.000 once and cannot be changed after payout", () => {
    const h = setup();
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: vi.fn(() => "blob:transfer"),
        revokeObjectURL: vi.fn(),
      }),
    );
    act(() => {
      expect(h.result.current.submitWithdrawal(50000, "AC-1001", "simulasi")).toBeNull();
      expect(h.result.current.submitWithdrawal(50000, "AC-1001", "simulasi")).not.toBeNull();
    });
    expect(h.result.current.locked).toBe(50000);
    expect(h.result.current.available).toBe(315000);
    const w = h.result.current.withdrawals[0];
    if (!w) throw new Error("Expected withdrawal");
    act(() =>
      expect(
        h.result.current.finishWithdrawal(w.id, {
          paid: true,
          ref: "REF-1",
          file: new File(["proof"], "proof.pdf", { type: "application/pdf" }),
        }),
      ).toBeNull(),
    );
    const paid = h.result.current.withdrawals.find((x) => x.id === w.id);
    act(() => {
      expect(
        h.result.current.finishWithdrawal(w.id, { paid: false, reason: "late rejection" }),
      ).not.toBeNull();
      expect(
        h.result.current.finishWithdrawal(w.id, {
          paid: true,
          ref: "REF-2",
          file: new File(["proof"], "proof.pdf"),
        }),
      ).not.toBeNull();
    });
    expect(h.result.current.withdrawals.find((x) => x.id === w.id)).toEqual(paid);
    expect(h.result.current.available).toBe(315000);
    expect(h.result.current.locked).toBe(0);
    expect(h.result.current.mutations.filter((m) => m.type === "Penarikan")).toHaveLength(1);
  });
  it("buyer identity matches guest orders by phone or email without linking unrelated same-name buyers", () => {
    expect(buyerMatchesOrder({ name: "Dewa Baru", phone: "081234567890" }, item)).toBe(true);
    expect(buyerMatchesOrder({ name: "Dewa", phone: "089999999999" }, item)).toBe(false);
    expect(
      buyerMatchesOrder(
        { name: "Dewa", phone: "", email: "DEWA@example.com" },
        { buyer: "D", buyerEmail: "dewa@example.com" },
      ),
    ).toBe(true);
  });
  it("switching simulated shops keeps each single-store cart separate, without losing the original", () => {
    const h = renderHook(() => ({ p: usePrototype(), c: useCart() }), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <PrototypeProvider>
          <CartProvider>{children}</CartProvider>
        </PrototypeProvider>
      ),
    });
    act(() => h.result.current.c.add("bor-500w", "500W", 1));
    act(() => h.result.current.p.setActiveShopId("rumah-ceria"));
    expect(h.result.current.c.count).toBe(0);
    act(() => h.result.current.p.setActiveShopId("teknik-jaya"));
    expect(h.result.current.c.count).toBe(1);
    expect(h.result.current.c.total).toBe(485000);
  });
  it("rapid cart additions cannot exceed total stock shared by all variants", () => {
    const h = renderHook(() => ({ p: usePrototype(), c: useCart() }), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <PrototypeProvider>
          <CartProvider>{children}</CartProvider>
        </PrototypeProvider>
      ),
    });
    act(() => {
      expect(h.result.current.c.add("bor-500w", "500W", 7)).toBeNull();
      expect(h.result.current.c.add("bor-500w", "710W", 6)).not.toBeNull();
    });
    expect(h.result.current.c.count).toBe(7);
  });
  it("cannot accept and reject the same paid state concurrently, or refund a newly accepted order", () => {
    const h = setup();
    const id = create(h);
    act(() => h.result.current.advanceOrder(id, "bayar"));
    act(() => {
      expect(h.result.current.advanceOrder(id, "terima")).toBe(true);
      expect(h.result.current.advanceOrder(id, "tolak", { reason: "double action" })).toBe(false);
    });
    expect(h.result.current.orders.find((o) => o.id === id)?.status).toBe("Diproses");
    expect(h.result.current.orders.some(o => o.refundPayment)).toBe(false);
  });
  it("rejects a repeated checkout for the same buyer while payment is pending, even before rerender", () => {
    const h = setup();
    act(() => {
      expect(h.result.current.placeOrders([item])).toHaveLength(1);
      expect(h.result.current.placeOrders([item])).toBeNull();
    });
    expect(h.result.current.orders.filter((o) => o.managed)).toHaveLength(1);
    expect(h.result.current.catalog.find((p) => p.id === "bor-500w")?.stock).toBe(11);
  });
  it("cannot invent a completed paid order from an unpaid arrival record", () => {
    const h = setup();
    const id = create(h);
    act(() =>
      h.result.current.setOrders((os) =>
        os.map((o) =>
          o.id === id ? { ...o, status: "Sampai", paidAt: "", arrivedAt: "2026-11-25" } : o,
        ),
      ),
    );
    act(() => expect(h.result.current.advanceOrder(id, "selesai")).toBe(false));
    expect(h.result.current.available).toBe(365000);
  });
});
