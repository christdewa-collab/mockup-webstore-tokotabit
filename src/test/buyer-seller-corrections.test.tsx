import { webcrypto } from "node:crypto";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buyerLoginSchema, buyerSignupSchema, useBuyerAccounts } from "@/lib/buyer-accounts";
import {
  canAccessSellerCenter,
  canBuyerCheckout,
  checkoutBuyerIdentity,
  goLiveMissing,
} from "@/lib/workflow";
import { parseProductCsv, PRODUCT_CSV_TEMPLATE } from "@/lib/product-import";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { SAMPLE_CATALOG, SAMPLE_ORDERS } from "@/lib/prototype-data";

beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const registration = {
  name: "Dewa",
  phone: "081234567890",
  email: "dewa@example.com",
  password: "password123",
  confirm: "password123",
  privacy: true,
};
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
const order = {
  buyer: "Dewa",
  buyerPhone: "081234567890",
  productId: "bor-500w",
  variant: "500W",
  qty: 1,
  unitPrice: 485000,
  totalPaid: 508000,
  type: "online" as const,
  courier: "JNE",
  payDeadline: "2099-12-15T12:00:00Z",
};
const csv = (line: string) => PRODUCT_CSV_TEMPLATE + line + "\n";
const validLine =
  'Bor,485000,12,listrik,1,1,12,0,Live,500W|710W,"Bor, lengkap",bor.jpg|bor2.jpg|bor3.jpg';

describe("Buyer account requirement", () => {
  it("anonymous browsing does not grant checkout, and recipient data cannot create an account", () => {
    expect(canBuyerCheckout(null)).toBe(false);
    expect(canBuyerCheckout({ simulated: false })).toBe(false);
    expect(canBuyerCheckout({ simulated: true })).toBe(true);
    expect(checkoutBuyerIdentity(null, { name: "Tamu", phone: "081234567890" })).toBeNull();
  });
  it("rejects direct guest order creation without reserving stock or changing historical records", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => expect(h.result.current.placeOrders([order])).toBeNull());
    expect(h.result.current.orders).toEqual(SAMPLE_ORDERS);
    expect(h.result.current.catalog).toEqual(SAMPLE_CATALOG);
  });
  it("login uses email or phone, never an invented name-based account", () => {
    expect(
      buyerLoginSchema.safeParse({ identifier: "dewa@example.com", password: "password123" })
        .success,
    ).toBe(true);
    expect(
      buyerLoginSchema.safeParse({ identifier: "081234567890", password: "password123" }).success,
    ).toBe(true);
    expect(
      buyerLoginSchema.safeParse({ identifier: "Dewa", password: "password123" }).success,
    ).toBe(false);
  });
  it("signup requires name, phone, email and a password of at least eight characters without an address", () => {
    expect(buyerSignupSchema.safeParse(registration).success).toBe(true);
    expect(buyerSignupSchema.safeParse({ ...registration, name: "" }).success).toBe(false);
    expect(buyerSignupSchema.safeParse({ ...registration, phone: "" }).success).toBe(false);
    expect(buyerSignupSchema.safeParse({ ...registration, email: "" }).success).toBe(false);
    expect(
      buyerSignupSchema.safeParse({ ...registration, password: "1234567", confirm: "1234567" })
        .success,
    ).toBe(false);
    expect(buyerSignupSchema.safeParse({ ...registration, confirm: "different" }).success).toBe(
      false,
    );
    expect(buyerSignupSchema.safeParse({ ...registration, privacy: false }).success).toBe(false);
  });
  it("signup then logout permits login by email and by phone with the same identity", async () => {
    const h = renderHook(() => useBuyerAccounts("teknik-jaya"));
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    const accountId = h.result.current.buyer?.id;
    act(() => h.result.current.setBuyer(null));
    await act(async () =>
      expect(
        await h.result.current.loginBuyer({ identifier: "DEWA@example.com", password: "wrong" }),
      ).not.toBeNull(),
    );
    expect(h.result.current.buyer).toBeNull();
    await act(async () =>
      expect(
        await h.result.current.loginBuyer({
          identifier: "DEWA@example.com",
          password: registration.password,
        }),
      ).toBeNull(),
    );
    expect(h.result.current.buyer?.id).toBe(accountId);
    act(() => h.result.current.setBuyer(null));
    await act(async () =>
      expect(
        await h.result.current.loginBuyer({
          identifier: "+62 812 3456 7890",
          password: registration.password,
        }),
      ).toBeNull(),
    );
    expect(h.result.current.buyer?.id).toBe(accountId);
  });
  it("accounts and active sessions belong to one shop and duplicates are rejected within that shop", async () => {
    const h = renderHook(({ shopId }) => useBuyerAccounts(shopId), {
      initialProps: { shopId: "teknik-jaya" },
    });
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    await act(async () => expect(await h.result.current.signupBuyer(registration)).not.toBeNull());
    h.rerender({ shopId: "rumah-ceria" });
    expect(h.result.current.buyer).toBeNull();
    await act(async () =>
      expect(
        await h.result.current.loginBuyer({
          identifier: registration.email,
          password: registration.password,
        }),
      ).not.toBeNull(),
    );
    h.rerender({ shopId: "teknik-jaya" });
    expect(h.result.current.buyer?.name).toBe("Dewa");
  });
  it("checkout after signup creates an order for the account, while impersonated input is rejected", async () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    act(() =>
      expect(h.result.current.placeOrders([{ ...order, buyerPhone: "089999999999" }])).toBeNull(),
    );
    act(() => expect(h.result.current.placeOrders([order])).toHaveLength(1));
    expect(h.result.current.myOrders[0]?.buyerPhone).toBe(registration.phone);
  });
  it("refund records are isolated to the account's shop even when two shops use the same phone", async () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    let id = "";
    act(() => {
      id = h.result.current.placeOrders([order])?.[0] ?? "";
    });
    act(() => expect(h.result.current.advanceOrder(id, "bayar")).toBe(true));
    act(() => expect(h.result.current.advanceOrder(id, "batal-pembeli")).toBe(true));
    expect(h.result.current.myOrders.find((o) => o.id === id)?.refundPayment?.amount).toBe(508000);
    act(() => h.result.current.setActiveShopId("audio-kita"));
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    expect(h.result.current.myOrders.some((o) => o.id === id)).toBe(false);
    act(() => h.result.current.setActiveShopId("teknik-jaya"));
    expect(h.result.current.myOrders.find((o) => o.id === id)?.refundPayment?.amount).toBe(508000);
  });
});

describe("Pre-live workspace and mass catalog upload", () => {
  it("accepted invitations unlock Seller Center before the first product exists, not the storefront", () => {
    expect(canAccessSellerCenter({ status: "Undangan terkirim" })).toBe(false);
    expect(canAccessSellerCenter({ status: "Menyiapkan toko", invitationAccepted: true })).toBe(
      true,
    );
    expect(canAccessSellerCenter({ status: "Terverifikasi", invitationAccepted: true })).toBe(true);
    expect(
      goLiveMissing({
        profileComplete: true,
        status: "Terverifikasi",
        hasVerifiedAccount: true,
        midtransSubId: "SUB-ID",
        liveProductsWithPhoto: 0,
      }),
    ).toEqual(["Minimal 1 produk Live berfoto"]);
  });
  it("parses quoted CSV and multiple variants with shop-owned photos and concrete prices", () => {
    const result = parseProductCsv(
      csv(validLine),
      { "bor.jpg": "blob:bor", "bor2.jpg": "blob:bor2", "bor3.jpg": "blob:bor3" },
      "audio-kita",
      "Jakarta",
    );
    expect(result.errors).toEqual([]);
    expect(result.rows[0]?.errors).toEqual([]);
    expect(result.rows[0]?.item).toMatchObject({
      name: "Bor",
      price: 485000,
      stock: 12,
      shopId: "audio-kita",
      desc: "Bor, lengkap",
      photo: "blob:bor",
      variants: ["500W", "710W"],
    });
  });
  it("a live import cannot omit photos or reference an unselected file", () => {
    expect(
      parseProductCsv(csv(validLine), {}, "audio-kita", "Jakarta").rows[0]?.item,
    ).toBeUndefined();
    expect(
      parseProductCsv(csv(validLine.replace("bor.jpg", "")), {}, "audio-kita", "Jakarta").rows[0]
        ?.errors.length,
    ).toBeGreaterThan(0);
  });
  it("reports invalid price, stock and purchase limits instead of importing those rows", () => {
    for (const line of [
      validLine.replace("485000", "-1"),
      validLine.replace(",12,listrik", ",1.5,listrik"),
      validLine.replace(",1,12,0,Live", ",13,12,0,Live"),
    ]) {
      expect(
        parseProductCsv(
          csv(line),
          { "bor.jpg": "blob:bor", "bor2.jpg": "blob:bor2", "bor3.jpg": "blob:bor3" },
          "audio-kita",
          "Jakarta",
        ).rows[0]?.item,
      ).toBeUndefined();
    }
  });
  it("imports multiple products into an unlaunched accepted shop without changing another shop or past orders", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => h.result.current.setActiveShopId("audio-kita"));
    const result = parseProductCsv(
      csv(validLine + "\n" + validLine.replace("Bor,", "Bor kedua,")),
      { "bor.jpg": "blob:bor", "bor2.jpg": "blob:bor2", "bor3.jpg": "blob:bor3" },
      "audio-kita",
      "Jakarta",
    );
    const items = result.rows.flatMap((r) => (r.item ? [r.item] : []));
    act(() => expect(h.result.current.saveCatalogItems(items)).toBeNull());
    expect(h.result.current.myCatalog).toHaveLength(2);
    expect(h.result.current.storefrontLive).toBe(false);
    expect(h.result.current.catalog.filter((p) => p.shopId !== "audio-kita")).toEqual(
      SAMPLE_CATALOG,
    );
    expect(h.result.current.orders).toEqual(SAMPLE_ORDERS);
    act(() => expect(h.result.current.saveCatalogItems(items)).not.toBeNull());
    expect(h.result.current.myCatalog).toHaveLength(2);
  });
  it("catalog mutation rejects another shop and rejects an invalid batch atomically", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    const item = parseProductCsv(
      csv(validLine),
      { "bor.jpg": "blob:bor", "bor2.jpg": "blob:bor2", "bor3.jpg": "blob:bor3" },
      "audio-kita",
      "Jakarta",
    ).rows[0]?.item;
    if (!item) throw new Error("Expected parsed product");
    act(() => expect(h.result.current.saveCatalogItems([item])).not.toBeNull());
    act(() => h.result.current.setActiveShopId("audio-kita"));
    act(() =>
      expect(
        h.result.current.saveCatalogItems([item, { ...item, id: "invalid", price: -1 }]),
      ).not.toBeNull(),
    );
    expect(h.result.current.catalog).toEqual(SAMPLE_CATALOG);
  });
});
