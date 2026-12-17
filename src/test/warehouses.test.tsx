import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { planWarehouses, type Warehouse } from "@/lib/warehouses";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { sellerReport } from "@/lib/seller-reports";
afterEach(cleanup);
const w: Warehouse = {
  id: "a",
  shopId: "teknik-jaya",
  name: "Gudang A",
  address: "Jl. A",
  city: "Surabaya",
  phone: "081234567890",
  active: true,
  primary: true,
  stocks: { "bor-500w": 2 },
};
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
describe("Multiwarehouse split", () => {
  it("prefers one active warehouse able to supply the whole cart", () => {
    const plan = planWarehouses(
      [w, { ...w, id: "b", primary: false, stocks: { "bor-500w": 5 } }],
      w.shopId,
      [{ index: 0, productId: "bor-500w", qty: 4, weightKg: 1 }],
    );
    expect(plan.parcels).toHaveLength(1);
    expect(plan.parcels[0]?.warehouse.id).toBe("b");
  });
  it("splits required stock into separate parcels and rounds each parcel weight", () => {
    const plan = planWarehouses([w, { ...w, id: "b", primary: false }], w.shopId, [
      { index: 0, productId: "bor-500w", qty: 3, weightKg: 0.6 },
    ]);
    expect(plan.error).toBeNull();
    expect(plan.parcels.map((p) => p.lines[0]?.qty)).toEqual([2, 1]);
    expect(plan.parcels.map((p) => p.weightKg)).toEqual([2, 1]);
  });
  it("never uses inactive or another shop's warehouse", () => {
    const plan = planWarehouses(
      [
        { ...w, active: false },
        { ...w, id: "b", shopId: "other" },
      ],
      w.shopId,
      [{ index: 0, productId: "bor-500w", qty: 1, weightKg: 1 }],
    );
    expect(plan.error).not.toBeNull();
    expect(plan.parcels).toEqual([]);
  });
  it("cannot allocate shared stock twice across variants", () => {
    const plan = planWarehouses([w], w.shopId, [
      { index: 0, productId: "bor-500w", qty: 2, weightKg: 1 },
      { index: 1, productId: "bor-500w", qty: 1, weightKg: 1 },
    ]);
    expect(plan.error).not.toBeNull();
  });
  it("reserves per origin, keeps one paid invoice, and restores only the cancelled origin", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    const primary = h.result.current.myWarehouses[0];
    if (!primary) throw new Error("Missing primary");
    act(() =>
      expect(
        h.result.current.saveWarehouse({
          ...primary,
          phone: w.phone,
          stocks: { ...primary.stocks, "bor-500w": 2 },
        }),
      ).toBeNull(),
    );
    act(() =>
      expect(
        h.result.current.saveWarehouse({
          ...w,
          id: "second",
          primary: false,
          stocks: { "bor-500w": 2 },
        }),
      ).toBeNull(),
    );
    act(() => h.result.current.setBuyer({ name: "Dewa", phone: w.phone, simulated: true }));
    let ids: string[] | null = null;
    act(() => {
      ids = h.result.current.placeOrders([
        {
          buyer: "Dewa",
          buyerPhone: w.phone,
          productId: "bor-500w",
          variant: "500W",
          qty: 3,
          unitPrice: 485000,
          totalPaid: 1500000,
          type: "online",
          courier: "JNE Reguler",
          parcelCouriers: { [primary.id]: "JNE Reguler", second: "J&T Express EZ" },
          payDeadline: "2099-12-01",
        },
      ]);
    });
    const created = h.result.current.orders.filter((o) => o.managed);
    expect(ids).toHaveLength(2);
    expect(new Set(created.map((o) => o.invoiceId)).size).toBe(1);
    expect(new Set(created.map((o) => o.shipmentId)).size).toBe(2);
    expect(created.reduce((n, o) => n + (o.totalPaid ?? 0), 0)).toBe(1500000);
    expect(created.map((o) => o.shippingCost)).toEqual([36000, 17000]);
    expect(h.result.current.myWarehouses.find((x) => x.id === primary.id)?.stocks["bor-500w"]).toBe(
      0,
    );
    expect(h.result.current.myWarehouses.find((x) => x.id === "second")?.stocks["bor-500w"]).toBe(
      1,
    );
    const first = created.find((o) => o.warehouseId === primary.id);
    if (!first) throw new Error("Missing split order");
    act(() => expect(h.result.current.advanceOrder(first.id, "bayar")).toBe(true));
    expect(
      h.result.current.orders.filter((o) => o.managed).every((o) => o.status === "Dibayar"),
    ).toBe(true);
    expect(sellerReport(h.result.current.orders, h.result.current.returns).invoices).toBe(9);
    act(() =>
      expect(h.result.current.advanceOrder(first.id, "tolak", { reason: "Rusak" })).toBe(true),
    );
    expect(h.result.current.myWarehouses.find((x) => x.id === primary.id)?.stocks["bor-500w"]).toBe(
      2,
    );
    expect(h.result.current.myWarehouses.find((x) => x.id === "second")?.stocks["bor-500w"]).toBe(
      1,
    );
  });
  it("warehouse edits cannot overwrite stock reservations on active orders", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => h.result.current.setBuyer({ name: "Dewa", phone: w.phone, simulated: true }));
    act(() =>
      h.result.current.placeOrders([
        {
          buyer: "Dewa",
          buyerPhone: w.phone,
          productId: "bor-500w",
          variant: "500W",
          qty: 1,
          unitPrice: 485000,
          totalPaid: 500000,
          type: "online",
          courier: "JNE",
          payDeadline: "2099-12-01",
        },
      ]),
    );
    const primary = h.result.current.myWarehouses[0];
    if (!primary) throw new Error("Missing warehouse");
    act(() =>
      expect(
        h.result.current.saveWarehouse({
          ...primary,
          phone: w.phone,
          stocks: { ...primary.stocks, "bor-500w": 100 },
        }),
      ).not.toBeNull(),
    );
    expect(h.result.current.myCatalog.find((p) => p.id === "bor-500w")?.stock).toBe(11);
  });
});
