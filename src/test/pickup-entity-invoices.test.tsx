import { webcrypto } from "node:crypto";
import { act, cleanup, renderHook } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { useBuyerAccounts, buyerSignupSchema } from "@/lib/buyer-accounts";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { buildDigitalInvoices } from "@/lib/invoices";
import {
  PICKUP_WINDOW_DAYS,
  pickupDeadline,
  validateSalesEntities,
  type SalesEntity,
} from "@/lib/workflow";
const registration = {
  name: "Dewa",
  phone: "081234567890",
  email: "dewa@example.com",
  password: "password123",
  privacy: true,
};
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
const setup = () => renderHook(() => usePrototype(), { wrapper });
const entities: SalesEntity[] = [
  {
    key: "A",
    legalName: "PT Satu",
    npwp: "1234567890123456",
    address: "Jakarta",
    bank: "BCA",
    accountNumber: "1234567890",
    accountName: "PT Satu",
  },
  {
    key: "B",
    legalName: "PT Dua",
    npwp: "2234567890123456",
    address: "Jakarta",
    bank: "BNI",
    accountNumber: "2234567890",
    accountName: "PT Dua",
  },
];
beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const item = {
  buyer: "Dewa",
  buyerPhone: "081234567890",
  buyerEmail: registration.email,
  productId: "bor-500w",
  variant: "500W",
  qty: 1,
  unitPrice: 485000,
  totalPaid: 490000,
  type: "pickup" as const,
  delivery: "pickup" as const,
  courier: "",
  payDeadline: "2099-01-01",
};
async function account(h: ReturnType<typeof setup>) {
  await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
  act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
}
describe("Approved signup and pickup", () => {
  it("requires only the four identity fields, not a home address or repeated password", () => {
    expect(buyerSignupSchema.safeParse(registration).success).toBe(true);
    for (const key of ["name", "phone", "email", "password"])
      expect(buyerSignupSchema.safeParse({ ...registration, [key]: "" }).success).toBe(false);
  });
  it("cannot buy or log in before required WA verification, rejects bad and reused OTP", async () => {
    const h = setup();
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    expect(h.result.current.buyer).toBeNull();
    act(() => expect(h.result.current.placeOrders([item])).toBeNull());
    await act(async () =>
      expect(
        await h.result.current.loginBuyer({
          identifier: registration.email,
          password: registration.password,
        }),
      ).not.toBeNull(),
    );
    act(() => expect(h.result.current.verifyBuyerOtp("000000")).not.toBeNull());
    expect(h.result.current.buyer).toBeNull();
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
    expect(h.result.current.buyer?.whatsappVerified).toBe(true);
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).not.toBeNull());
  });
  it("rejects expired WA code and allows a fresh requested code", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T06:00:00Z"));
    const h = renderHook(() => useBuyerAccounts("teknik-jaya"));
    await act(async () => expect(await h.result.current.signupBuyer(registration)).toBeNull());
    vi.setSystemTime(new Date("2026-12-09T06:05:00Z"));
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).not.toBeNull());
    act(() => expect(h.result.current.resendBuyerOtp()).toBeNull());
    act(() => expect(h.result.current.verifyBuyerOtp("123456")).toBeNull());
  });
  it("uses seven calendar days from readiness at the exact time", () => {
    expect(PICKUP_WINDOW_DAYS).toBe(7);
    expect(pickupDeadline("2026-12-09T06:00:00Z")).toBe("2026-12-16T06:00:00.000Z");
  });
  it("pickup needs no address/courier, follows processing and validates its code only once", async () => {
    const h = setup();
    await account(h);
    let id = "";
    act(() => {
      id = h.result.current.placeOrders([item])?.[0] ?? "";
    });
    expect(id).not.toBe("");
    const placed = h.result.current.orders.find((o) => o.id === id);
    expect(placed?.shippingCost).toBe(0);
    expect(placed?.pickupAddress).toBeTruthy();
    act(() => expect(h.result.current.advanceOrder(id, "bayar")).toBe(true));
    act(() => expect(h.result.current.advanceOrder(id, "siap-diambil")).toBe(false));
    act(() => expect(h.result.current.advanceOrder(id, "terima")).toBe(true));
    act(() => expect(h.result.current.advanceOrder(id, "siap-diambil")).toBe(true));
    const code = h.result.current.orders.find((o) => o.id === id)?.pickupCode;
    if (!code) throw new Error("Missing receipt code");
    act(() =>
      expect(h.result.current.advanceOrder(id, "serahkan", { pickupCode: "wrong" })).toBe(false),
    );
    act(() =>
      expect(h.result.current.advanceOrder(id, "serahkan", { pickupCode: code })).toBe(true),
    );
    act(() =>
      expect(h.result.current.advanceOrder(id, "serahkan", { pickupCode: code })).toBe(false),
    );
    expect(h.result.current.orders.find((o) => o.id === id)?.pickupCollectedAt).toBeTruthy();
    expect(h.result.current.myMutations.find((m) => m.note.includes(id))?.entityKey).toBe("A");
  });
  it("refuses late receipt codes and cancels/refunds/restores stock exactly once at seven days", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T06:00:00Z"));
    const h = setup();
    await account(h);
    let id = "";
    act(() => {
      id = h.result.current.placeOrders([item])?.[0] ?? "";
    });
    act(() => h.result.current.advanceOrder(id, "bayar"));
    act(() => h.result.current.advanceOrder(id, "terima"));
    act(() => h.result.current.advanceOrder(id, "siap-diambil"));
    const code = h.result.current.orders.find((o) => o.id === id)?.pickupCode;
    if (!code) throw new Error("Missing code");
    vi.setSystemTime(new Date("2026-12-16T06:00:00Z"));
    act(() =>
      expect(h.result.current.advanceOrder(id, "serahkan", { pickupCode: code })).toBe(false),
    );
    act(() => expect(h.result.current.advanceOrder(id, "lewat-batas-pickup")).toBe(true));
    act(() => expect(h.result.current.advanceOrder(id, "lewat-batas-pickup")).toBe(false));
    const cancelled = h.result.current.orders.find((o) => o.id === id);
    expect(cancelled?.status).toBe("Dibatalkan");
    expect(cancelled?.refundPayment?.amount).toBe(490000);
    expect(h.result.current.myCatalog.find((p) => p.id === "bor-500w")?.stock).toBe(12);
    expect(h.result.current.available).toBe(365000);
  });
});
describe("Webmaster approval and one-payment entity documents", () => {
  it("only a pending request can unlock both entity profiles; duplicate decisions have no effect", () => {
    const h = setup();
    expect(h.result.current.shop?.dualEntityEnabled).not.toBe(true);
    act(() =>
      expect(h.result.current.requestDualEntity("Pisahkan penjualan dua badan usaha")).toBeNull(),
    );
    act(() => expect(h.result.current.requestDualEntity("Permintaan ganda")).not.toBeNull());
    const id = h.result.current.entityRequests[0]?.id;
    if (!id) throw new Error("Missing request");
    act(() => expect(h.result.current.decideDualEntity(id, true, [], "")).not.toBeNull());
    act(() =>
      expect(h.result.current.decideDualEntity(id, true, entities, "Sesuai dokumen")).toBeNull(),
    );
    expect(h.result.current.shop?.salesEntities).toEqual(entities);
    act(() => expect(h.result.current.decideDualEntity(id, false, [], "Ulangi")).not.toBeNull());
    expect(h.result.current.shop?.dualEntityEnabled).toBe(true);
    act(() => h.result.current.setActiveShopId("audio-kita"));
    expect(h.result.current.shop?.dualEntityEnabled).not.toBe(true);
  });
  it("blocks assigning B before Webmaster approval, including direct catalog mutations", () => {
    const h = setup();
    const p = h.result.current.myCatalog[0];
    if (!p) throw new Error("Missing product");
    act(() =>
      expect(
        h.result.current.saveCatalogItems([{ ...p, shopId: "teknik-jaya", entityKey: "B" }], p.id),
      ).toMatch(/Webmaster/),
    );
    expect(validateSalesEntities(entities)).toBeNull();
    expect(validateSalesEntities([])).not.toBeNull();
  });
  it("pays once, creates only occupied entity invoices, conserves amounts and snapshots legal/bank data", async () => {
    const h = setup();
    await account(h);
    act(() => expect(h.result.current.requestDualEntity("Dua badan usaha")).toBeNull());
    const req = h.result.current.entityRequests[0]?.id;
    if (!req) throw new Error("Missing request");
    act(() => expect(h.result.current.decideDualEntity(req, true, entities, "Setuju")).toBeNull());
    act(() =>
      h.result.current.setCatalog((cs) =>
        cs.map((p) => (p.id === "bor-500w" ? { ...p, entityKey: "B" } : p)),
      ),
    );
    let ids: string[] = [];
    act(() => {
      ids =
        h.result.current.placeOrders([
          item,
          {
            ...item,
            productId: "toolbox",
            variant: "108 pcs",
            unitPrice: 299000,
            totalPaid: 303000,
          },
        ]) ?? [];
    });
    const first = ids[0];
    if (!first) throw new Error("Missing order");
    act(() => expect(h.result.current.advanceOrder(first, "bayar")).toBe(true));
    const rows = h.result.current.orders.filter((o) => ids.includes(o.id));
    const docs = buildDigitalInvoices(rows);
    expect(docs).toHaveLength(2);
    expect(buildDigitalInvoices(rows.filter((o) => o.entitySnapshot?.key === "B"))).toHaveLength(1);
    expect(docs.map((d) => d.entity?.key).sort()).toEqual(["A", "B"]);
    expect(docs.reduce((n, d) => n + d.total, 0)).toBe(793000);
    expect(docs.every((d) => d.paid)).toBe(true);
    expect(new Set(docs.map((d) => d.paymentId)).size).toBe(1);
    act(() => expect(h.result.current.advanceOrder(first, "terima")).toBe(true));
    act(() => expect(h.result.current.advanceOrder(first, "siap-diambil")).toBe(true));
    expect(
      new Set(h.result.current.orders.filter((o) => ids.includes(o.id)).map((o) => o.pickupCode))
        .size,
    ).toBe(1);
    act(() =>
      h.result.current.setShops((ss) =>
        ss.map((s) =>
          s.id === "teknik-jaya"
            ? {
                ...s,
                legalName: "Changed",
                salesEntities: entities.map((e) => ({ ...e, legalName: "Changed" })),
              }
            : s,
        ),
      ),
    );
    expect(
      buildDigitalInvoices(h.result.current.orders.filter((o) => ids.includes(o.id)))[0]?.entity
        ?.legalName,
    ).toBe("PT Dua");
  });
});
