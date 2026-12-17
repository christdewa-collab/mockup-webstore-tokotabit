import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { parseProductCsv, PRODUCT_CSV_TEMPLATE } from "@/lib/product-import";
import { activeStock, allocateProductStock, type Warehouse } from "@/lib/warehouses";
import {
  PHONE_REVEAL_REASONS,
  phoneDecisionBlocker,
  phoneRevealBlocker,
  sellerCanSeePhone,
  validatePhoneRevealInput,
  type PhoneRevealRequest,
} from "@/lib/workflow";
afterEach(cleanup);
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
const order = { id: "TB-1", shopId: "teknik-jaya", status: "Dikirim" as const };
const req = (status: PhoneRevealRequest["status"]): PhoneRevealRequest => ({
  id: "HP-1",
  orderId: "TB-1",
  shopId: "teknik-jaya",
  reason: PHONE_REVEAL_REASONS[0],
  note: "Kurir tidak menemukan rumah",
  status,
  requestedAt: "2026-12-01",
});
const reason = PHONE_REVEAL_REASONS[0];

describe("Seller request to reveal buyer phone", () => {
  it("stays masked until Webmaster approves", () => {
    expect(sellerCanSeePhone(order, [])).toBe(false);
    expect(sellerCanSeePhone(order, [req("Menunggu")])).toBe(false);
    expect(sellerCanSeePhone(order, [req("Ditolak")])).toBe(false);
    expect(sellerCanSeePhone(order, [req("Disetujui")])).toBe(true);
  });
  it("hides the number again once the order is no longer active", () => {
    expect(sellerCanSeePhone({ ...order, status: "Selesai" }, [req("Disetujui")])).toBe(false);
  });
  it("requires a shipping reason and an explanation", () => {
    expect(validatePhoneRevealInput("lainnya", "Kurir tidak menemukan rumah")).not.toBeNull();
    expect(validatePhoneRevealInput(reason, "pendek")).not.toBeNull();
    expect(validatePhoneRevealInput(reason, "Kurir tidak menemukan rumah")).toBeNull();
  });
  it("only allows one open request per active order of the seller's own shop", () => {
    expect(phoneRevealBlocker(order, [], "teknik-jaya")).toBeNull();
    expect(phoneRevealBlocker(order, [], "audio-kita")).not.toBeNull();
    expect(
      phoneRevealBlocker({ ...order, status: "Belum bayar" }, [], "teknik-jaya"),
    ).not.toBeNull();
    expect(phoneRevealBlocker(order, [req("Menunggu")], "teknik-jaya")).not.toBeNull();
    expect(phoneRevealBlocker(order, [req("Ditolak")], "teknik-jaya")).toBeNull();
  });
  it("rejection needs a note and a decided request cannot be decided again", () => {
    expect(phoneDecisionBlocker(req("Menunggu"), false, "", order)).not.toBeNull();
    expect(phoneDecisionBlocker(req("Menunggu"), true, "", order)).toBeNull();
    expect(phoneDecisionBlocker(req("Disetujui"), true, "", order)).not.toBeNull();
  });
  it("seller request then Webmaster approval opens the number for that order only", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() =>
      expect(
        h.result.current.requestPhoneReveal("TB-1030", reason, "Kurir tidak menemukan rumah"),
      ).toBeNull(),
    );
    act(() =>
      expect(
        h.result.current.requestPhoneReveal("TB-1030", reason, "Kurir tidak menemukan rumah"),
      ).not.toBeNull(),
    );
    const id = h.result.current.phoneRequests[0]?.id ?? "";
    act(() => expect(h.result.current.decidePhoneReveal(id, true, "")).toBeNull());
    const o = h.result.current.orders.find((x) => x.id === "TB-1030");
    const other = h.result.current.orders.find((x) => x.id === "TB-1029");
    if (!o || !other) throw new Error("Missing sample orders");
    expect(sellerCanSeePhone(o, h.result.current.phoneRequests)).toBe(true);
    expect(sellerCanSeePhone(other, h.result.current.phoneRequests)).toBe(false);
  });
});

const wh = (id: string, primary: boolean, stock: number): Warehouse => ({
  id,
  shopId: "teknik-jaya",
  name: id,
  address: "Jl. A",
  city: "Jakarta",
  phone: "081234567890",
  active: true,
  primary,
  stocks: { bor: stock },
});
describe("Product stock allocated per warehouse", () => {
  it("total product stock is the sum of active warehouses", () => {
    const plan = allocateProductStock(
      [
        wh("jakarta", true, 0),
        wh("surabaya", false, 0),
        { ...wh("lama", false, 5), active: false },
      ],
      "teknik-jaya",
      "bor",
      { jakarta: 20, surabaya: 10 },
    );
    expect(plan.error).toBeNull();
    expect(plan.total).toBe(30);
    expect(activeStock(plan.warehouses, "teknik-jaya", "bor")).toBe(30);
  });
  it("rejects negative or fractional quantities and inactive warehouses", () => {
    const ws = [wh("jakarta", true, 0), { ...wh("lama", false, 0), active: false }];
    expect(allocateProductStock(ws, "teknik-jaya", "bor", { jakarta: -1 }).error).not.toBeNull();
    expect(allocateProductStock(ws, "teknik-jaya", "bor", { jakarta: 1.5 }).error).not.toBeNull();
    expect(allocateProductStock(ws, "teknik-jaya", "bor", { lama: 3 }).error).not.toBeNull();
  });
  it("locks a warehouse's stock while it has active reservations for the product", () => {
    const ws = [wh("jakarta", true, 4), wh("surabaya", false, 2)];
    expect(
      allocateProductStock(ws, "teknik-jaya", "bor", { jakarta: 9, surabaya: 2 }, ["jakarta"])
        .error,
    ).not.toBeNull();
    expect(
      allocateProductStock(ws, "teknik-jaya", "bor", { jakarta: 4, surabaya: 8 }, ["jakarta"])
        .total,
    ).toBe(12);
  });
  it("new product form stock fills each warehouse and the catalog shows the total", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    const primary = h.result.current.myWarehouses[0];
    if (!primary) throw new Error("Missing primary warehouse");
    act(() =>
      expect(
        h.result.current.saveWarehouse({
          ...primary,
          id: "WH-surabaya",
          name: "Gudang Cabang",
          city: "Surabaya",
          phone: "081234567890",
          primary: false,
          stocks: {},
        }),
      ).toBeNull(),
    );
    const item = parseProductCsv(
      PRODUCT_CSV_TEMPLATE +
        'Bor,485000,12,listrik,1,1,12,0,Live,500W|710W,"Bor, lengkap",bor.jpg|bor2.jpg|bor3.jpg\n',
      { "bor.jpg": "blob:bor", "bor2.jpg": "blob:bor2", "bor3.jpg": "blob:bor3" },
      "teknik-jaya",
      "Jakarta",
    ).rows[0]?.item;
    if (!item) throw new Error("Expected parsed product");
    act(() =>
      expect(
        h.result.current.saveCatalogItems([item], undefined, {
          [primary.id]: 20,
          "WH-surabaya": 10,
        }),
      ).toBeNull(),
    );
    expect(h.result.current.myCatalog.find((p) => p.id === item.id)?.stock).toBe(30);
    const stocks = h.result.current.myWarehouses.map((w) => w.stocks[item.id]);
    expect(stocks).toEqual([20, 10]);
  });
});
