import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  catalogPage,
  containsPhone,
  maskPhone,
  saveAddress,
  validateOpening,
} from "@/lib/commerce";
import { catalogSchema } from "@/lib/product-import";
import { accountStatement } from "@/lib/account-statement";
import { useBuyerAccounts } from "@/lib/buyer-accounts";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { nextStatus, orderDeadlineAction } from "@/lib/workflow";
import { webcrypto } from "node:crypto";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
const product = {
  name: "Bor",
  price: 100000,
  stock: 10,
  category: "listrik",
  weightKg: 1,
  minBuy: 1,
  maxBuy: 10,
  poDays: 0,
  status: "Live",
  photo: "blob:1",
  photos: ["blob:1", "blob:2", "blob:3"],
  variants: ["Standar"],
  desc: "Bor listrik",
};
describe("Approved commerce rules", () => {
  it("operating days and opening/closing times must be valid choices", () => {
    expect(validateOpening(["Senin"], "09:00", "17:00")).toBe(true);
    expect(validateOpening([], "09:00", "17:00")).toBe(false);
    expect(validateOpening(["Senin"], "17:00", "09:00")).toBe(false);
    expect(validateOpening(["Senin"], "09:13", "17:00")).toBe(false);
  });
  it("caps every catalog page at 26 products", () => {
    const all = Array.from({ length: 80 }, (_, i) => i);
    expect(catalogPage(all, 1).items).toHaveLength(26);
    expect(catalogPage(all, 2).items[0]).toBe(26);
    expect(catalogPage(all, 3).items).toHaveLength(26);
    expect(catalogPage(all, 4).items).toEqual([78, 79]);
  });
  it("requires at least 3 photos", () => {
    expect(catalogSchema.safeParse(product).success).toBe(true);
    expect(catalogSchema.safeParse({ ...product, photos: ["blob:1", "blob:2"] }).success).toBe(
      false,
    );
  });
  it("makes photo 1 the primary image", () => {
    expect(catalogSchema.safeParse({ ...product, photo: "blob:2" }).success).toBe(false);
  });
  it("ready stock uses zero PO days and PO requires 3–14 days", () => {
    for (const days of [0, 3, 14])
      expect(catalogSchema.safeParse({ ...product, poDays: days }).success).toBe(true);
    for (const days of [1, 2, 15])
      expect(catalogSchema.safeParse({ ...product, poDays: days }).success).toBe(false);
  });
  it("masks phone numbers for seller views", () => {
    expect(maskPhone("081234567890")).not.toContain("081234567890");
    expect(maskPhone("081234567890")).toMatch(/^081•+90$/);
  });
  it("blocks phone numbers, separated digits, written numbers and WhatsApp links", () => {
    for (const text of [
      "WA 081234567890",
      "+62 812-3456-7890",
      "nol delapan satu dua tiga empat lima enam tujuh delapan sembilan nol",
      "wa.me/628123456789",
    ])
      expect(containsPhone(text)).toBe(true);
    expect(containsPhone("Pesanan 2 produk sudah dikirim")).toBe(false);
  });
  it("keeps exactly one primary address", () => {
    const a = {
      id: "1",
      label: "Rumah",
      name: "Dewa",
      phone: "081234567890",
      address: "Jl. Mawar 1",
      primary: false,
    };
    const rows = saveAddress(saveAddress([], a), { ...a, id: "2", primary: true });
    expect(rows.filter((x) => x.primary).map((x) => x.id)).toEqual(["2"]);
  });
  it("payment confirmation always creates Dibayar before seller processing", () => {
    expect(nextStatus("online", "Belum bayar", "bayar")).toBe("Dibayar");
    expect(nextStatus("preorder", "Belum bayar", "bayar")).toBe("Dibayar");
    expect(nextStatus("online", "Dibayar", "kirim")).toBeNull();
  });
  it("shipping becomes Terkirim and completes at exactly 3 days without complaint", () => {
    expect(nextStatus("online", "Dikirim", "tandai-sampai")).toBe("Terkirim");
    const o = {
      type: "online" as const,
      status: "Terkirim" as const,
      paidAt: "2026-12-01T10:00:00Z",
      arrivedAt: "2026-12-02T10:00:00Z",
    };
    expect(orderDeadlineAction(o, "2026-12-05T09:59:59Z")).toBeNull();
    expect(orderDeadlineAction(o, "2026-12-05T10:00:00Z")).toBe("selesai");
    expect(orderDeadlineAction({ ...o, complaint: true }, "2026-12-06")).toBeNull();
  });
  it("permits new pickup orders without creating a buyer wallet", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => h.result.current.setBuyer({ name: "Dewa", phone: "081234567890", simulated: true }));
    act(() =>
      expect(
        h.result.current.placeOrders([
          {
            buyer: "Dewa",
            buyerPhone: "081234567890",
            productId: "bor-500w",
            variant: "500W",
            qty: 1,
            type: "pickup",
            courier: "",
            totalPaid: 500000,
          },
        ]),
      ).toHaveLength(1),
    );
    expect(h.result.current).not.toHaveProperty("buyerBalance");
  });
  it("blocks unsafe messages in the common seller and buyer mutation", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => {
      expect(h.result.current.sendMessage("Rina Putri", "081234567890", "seller")).not.toBeNull();
      expect(h.result.current.sendMessage("Rina Putri", "081234567890", "buyer")).not.toBeNull();
    });
    expect(h.result.current.messages).toHaveLength(0);
  });
  it("captures withdrawal bank/company and separates requested/completed timestamps", () => {
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL: vi.fn(() => "blob:proof"), revokeObjectURL: vi.fn() }),
    );
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => {
      h.result.current.setNow("2026-12-02T03:00:00Z");
    });
    act(() => expect(h.result.current.submitWithdrawal(50000, "AC-1001", "simulasi")).toBeNull());
    const w = h.result.current.withdrawals[0];
    if (!w) throw new Error("Missing withdrawal");
    expect(w.requestedAt).toBe("2026-12-02T03:00:00Z");
    expect(w.completedAt).toBeUndefined();
    expect(w.bankSnapshot?.bank).toBe("BCA");
    expect(w.legalName).toBeTruthy();
    act(() => h.result.current.setNow("2026-12-02T04:00:00Z"));
    act(() =>
      expect(
        h.result.current.finishWithdrawal(w.id, {
          paid: true,
          ref: "REF-1",
          file: new File(["proof"], "proof.png", { type: "image/png" }),
        }),
      ).toBeNull(),
    );
    expect(h.result.current.withdrawals[0]?.completedAt).toBe("2026-12-02T04:00:00Z");
  });
  it("statement never mixes bank accounts and includes opening movements in running balance", () => {
    const rows = accountStatement(
      [
        { id: "1", accountId: "a", at: "2026-12-01", type: "Penarikan", amount: -50000, note: "" },
        { id: "2", accountId: "b", at: "2026-12-02", type: "Penarikan", amount: -90000, note: "" },
        { id: "3", accountId: "a", at: "2026-12-03", type: "Penarikan", amount: -60000, note: "" },
      ],
      "a",
      "2026-12-02",
      "2026-12-03",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.saldo_berjalan).toBe(-110000);
  });
  it("addresses belong to the current account and survive logout/login within the session", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const h = renderHook(({ shop }) => useBuyerAccounts(shop), {
      initialProps: { shop: "teknik-jaya" },
    });
    const registration = {
      name: "Dewa",
      phone: "081234567890",
      email: "dewa@example.com",
      password: "password123",
      confirm: "password123",
      privacy: true,
    };
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    act(() =>
      expect(
        h.result.current.saveBuyerAddress({
          id: "a",
          label: "Rumah",
          name: "Dewa",
          phone: registration.phone,
          address: "Jl. Mawar",
          primary: true,
        }),
      ).toBeNull(),
    );
    h.rerender({ shop: "other" });
    expect(h.result.current.addresses).toEqual([]);
    h.rerender({ shop: "teknik-jaya" });
    act(() => h.result.current.setBuyer(null));
    expect(h.result.current.addresses).toEqual([]);
    await act(async () =>
      expect(
        await h.result.current.loginBuyer({
          identifier: registration.email,
          password: registration.password,
        }),
      ).toBeNull(),
    );
    expect(h.result.current.addresses[0]?.id).toBe("a");
  });
});
