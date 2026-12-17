import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { orderSettlement } from "@/lib/workflow";
import { quoteVoucher, validateVoucherInput, type Voucher } from "@/lib/vouchers";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";

afterEach(cleanup);
const base: Voucher = {
  id: "v",
  shopId: "teknik-jaya",
  name: "Tes",
  code: "TES10",
  kind: "persen",
  value: 10,
  maxDiscount: 50000,
  minSpend: 0,
  scope: "semua",
  targetIds: [],
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  quota: 10,
  singleUse: false,
  onePerBuyer: false,
  showAtCheckout: true,
  active: true,
};
const line = (productId: string, category: string, goods: number) => ({
  productId,
  category,
  collectionIds: [],
  goods,
});
const ctx = { shipping: 20000, today: "2026-12-02", usage: { total: 0, byBuyer: 0 } };

describe("Tabyte fee basis", () => {
  it("is harga jual minus the seller voucher, never harga coret or ongkir (user's example)", () => {
    // harga coret 250.000, harga jual 200.000, voucher toko 20.000 → dasar 180.000
    const s = orderSettlement({ goods: 200000, sellerDiscount: 20000, pickup: false });
    expect(s.basis).toBe(180000);
    expect(s.fee).toBe(9000);
    expect(s.net).toBe(171000);
  });
  it("a seller-funded ongkir voucher is paid from the payout but does not change the fee", () => {
    const s = orderSettlement({ goods: 200000, shippingDiscount: 15000, pickup: false });
    expect(s.fee).toBe(10000);
    expect(s.net).toBe(175000);
  });
});

describe("Shop voucher rules", () => {
  it("percent discount is capped at maksimal potongan", () => {
    const q = quoteVoucher(base, { ...ctx, lines: [line("a", "x", 1000000)] });
    expect(q.error === null && q.productDiscount).toBe(50000);
  });
  it("minimal belanja and discount count only eligible categories", () => {
    const v = { ...base, scope: "kategori" as const, targetIds: ["listrik"], minSpend: 100000 };
    const q = quoteVoucher(v, {
      ...ctx,
      lines: [line("a", "rumah", 500000), line("b", "listrik", 50000)],
    });
    expect(q.error).toMatch(/Minimal belanja/);
    const ok = quoteVoucher(v, {
      ...ctx,
      lines: [line("a", "rumah", 500000), line("b", "listrik", 200000)],
    });
    expect(ok.error === null && ok.lineDiscounts).toEqual([0, 20000]);
  });
  it("ongkir voucher is capped by its maximum and by the actual ongkir", () => {
    const v = { ...base, kind: "ongkir" as const, value: 0, maxDiscount: 15000 };
    const q = quoteVoucher(v, { ...ctx, lines: [line("a", "x", 100000)] });
    expect(q.error === null && [q.productDiscount, q.shippingDiscount]).toEqual([0, 15000]);
    const low = quoteVoucher(v, { ...ctx, shipping: 9000, lines: [line("a", "x", 100000)] });
    expect(low.error === null && low.shippingDiscount).toBe(9000);
  });
  it("rejects outside the period, after the quota, and a second use by the same buyer", () => {
    const lines = [line("a", "x", 100000)];
    expect(quoteVoucher(base, { ...ctx, today: "2027-01-01", lines }).error).toMatch(/berakhir/);
    expect(quoteVoucher(base, { ...ctx, usage: { total: 10, byBuyer: 0 }, lines }).error).toMatch(
      /Kuota/,
    );
    expect(
      quoteVoucher(
        { ...base, onePerBuyer: true },
        { ...ctx, usage: { total: 1, byBuyer: 1 }, lines },
      ).error,
    ).toMatch(/sudah pernah/);
  });
  it("single-use codes must have quota 1 and codes are unique per shop", () => {
    expect(validateVoucherInput({ ...base, singleUse: true, quota: 5 }, [])).toMatch(
      /sekali pakai/,
    );
    expect(validateVoucherInput(base, ["tes10"])).toMatch(/sudah dipakai/);
    expect(validateVoucherInput({ ...base, scope: "produk" }, [])).toMatch(/Pilih minimal/);
  });
});

describe("Voucher redemption in orders", () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <PrototypeProvider>{children}</PrototypeProvider>
  );
  const item = (phone: string, courier = "JNE") => ({
    buyer: "Dewa",
    buyerPhone: phone,
    productId: "bor-500w",
    variant: "500W",
    qty: 1,
    unitPrice: 485000,
    totalPaid: 470000,
    type: "online" as const,
    courier,
    payDeadline: "2099-12-01T00:00:00Z",
  });
  it("records the seller voucher and computes the 5% fee after the voucher", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    let id = "";
    act(() => {
      h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true });
      id = h.result.current.placeOrders([item("081234567890")], "hemat10")?.[0] ?? "";
    });
    const o = h.result.current.orders.find((x) => x.id === id);
    expect(o?.voucherDiscount).toBe(48500);
    const before = h.result.current.held;
    act(() => void h.result.current.advanceOrder(id, "bayar"));
    expect(h.result.current.held - before).toBe(Math.round((485000 - 48500) * 0.95));
    // 1 pembeli 1 voucher
    expect(h.result.current.voucherUsage("VC-HEMAT10", "081234567890").byBuyer).toBe(1);
    act(() => void h.result.current.advanceOrder(id, "batal-pembeli"));
    act(() => {
      expect(h.result.current.placeOrders([item("081234567890")], "HEMAT10")).toBeNull();
    });
  });
  it("ongkir voucher reduces the seller payout, not the fee basis", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    let id = "";
    act(() => {
      h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true });
      id =
        h.result.current.placeOrders(
          [{ ...item("081234567890", "JNE Reguler"), totalPaid: 490000 }],
          "ONGKIR20",
        )?.[0] ?? "";
    });
    expect(h.result.current.orders.find((x) => x.id === id)?.shippingDiscount).toBe(18000);
    const before = h.result.current.held;
    act(() => void h.result.current.advanceOrder(id, "bayar"));
    expect(h.result.current.held - before).toBe(Math.round(485000 * 0.95) - 18000);
  });
  it("a single-use code works once; an unpaid cancellation releases it", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => {
      expect(
        h.result.current.saveVoucher({
          ...base,
          id: "single",
          code: "UNIK1234",
          singleUse: true,
          quota: 1,
          endDate: "2099-12-31",
        }),
      ).toBeNull();
    });
    let id = "";
    act(() => {
      h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true });
      id = h.result.current.placeOrders([item("081234567890")], "UNIK1234")?.[0] ?? "";
    });
    expect(id).not.toBe("");
    act(() => {
      h.result.current.setBuyer({ name: "Sari", phone: "081111111111", simulated: true });
      expect(
        h.result.current.placeOrders([{ ...item("081111111111"), buyer: "Sari" }], "UNIK1234"),
      ).toBeNull();
    });
    act(() => void h.result.current.advanceOrder(id, "batal-pembeli"));
    act(() => {
      expect(
        h.result.current.placeOrders([{ ...item("081111111111"), buyer: "Sari" }], "UNIK1234"),
      ).toHaveLength(1);
    });
  });
});
