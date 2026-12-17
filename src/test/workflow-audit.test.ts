import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  addDays,
  allocatePayment,
  canRequestExtension,
  canReviewOrder,
  isPickupOrder,
  simulatedOtpValid,
  validateBuyerRegistration,
  belongsToShop,
  canRequestReturn,
  missingDocs,
  nextStatus,
  orderDeadlineAction,
  preorderLate,
  refundSellerDeduction,
  returnResponseExpired,
  validateDocumentFile,
  validateQuantity,
  validateRefund,
  validateSubdomain,
  verificationMissing,
} from "@/lib/workflow";

describe("Eight-flow audit rules", () => {
  it("seven-day pickup deadline preserves the exact hour of readiness", () => {
    expect(addDays("2026-11-22T14:30:00Z", 7)).toBe("2026-11-29T14:30:00.000Z");
    const o = {
      type: "pickup" as const,
      status: "Siap diambil" as const,
      paidAt: "2026-11-21",
      pickupReadyAt: "2026-11-22T14:30:00Z",
    };
    expect(orderDeadlineAction(o, "2026-11-29T14:29:59Z")).toBeNull();
    expect(orderDeadlineAction(o, "2026-11-29T14:30:00Z")).toBe("lewat-batas-pickup");
  });
  it("split cancellation refunds add up exactly to the actual amount paid", () => {
    expect(allocatePayment(1001, [100, 100, 100])).toEqual([334, 334, 333]);
    expect(allocatePayment(508000, [485000])).toEqual([508000]);
  });
  it("pre-order pickup uses the pickup fee rule and payment waits for seller acceptance", () => {
    expect(isPickupOrder({ type: "preorder", delivery: "pickup" })).toBe(true);
    expect(nextStatus("preorder", "Belum bayar", "bayar")).toBe("Dibayar");
    expect(nextStatus("preorder", "Diproses", "siap-diambil")).toBe("Siap diambil");
  });
  it("pre-order extension can be requested only once, with buyer approval", () => {
    expect(canRequestExtension({ type: "preorder", status: "Diproses" }, 2)).toBe(true);
    expect(
      canRequestExtension({ type: "preorder", status: "Diproses", extensionUsed: true }, 2),
    ).toBe(false);
    expect(
      canRequestExtension({ type: "preorder", status: "Diproses", extensionRequested: 2 }, 2),
    ).toBe(false);
    expect(canRequestExtension({ type: "online", status: "Diproses" }, 2)).toBe(false);
  });
  it("reviews require payment and completed delivery and are limited to one per item", () => {
    expect(canReviewOrder({ status: "Sampai", paidAt: "2026-11-20" })).toBe(false);
    expect(canReviewOrder({ status: "Selesai", paidAt: "" })).toBe(false);
    expect(canReviewOrder({ status: "Selesai", paidAt: "2026-11-20" })).toBe(true);
    expect(
      canReviewOrder({
        status: "Selesai",
        paidAt: "2026-11-20",
        review: { rating: 5, text: "Baik" },
      }),
    ).toBe(false);
  });
  it("buyer email method requires eight-character password and privacy consent", () => {
    const i = {
      name: "Dewa",
      phone: "081234567890",
      email: "dewa@example.com",
      mode: "email" as const,
      password: "12345678",
      privacy: true,
    };
    expect(validateBuyerRegistration(i)).toBeNull();
    expect(validateBuyerRegistration({ ...i, password: "1234567" })).not.toBeNull();
    expect(validateBuyerRegistration({ ...i, privacy: false })).not.toBeNull();
  });
  it("simulated OTP rejects wrong and expired codes", () => {
    expect(simulatedOtpValid("123456", 300000, 299999)).toBe(true);
    expect(simulatedOtpValid("123456", 300000, 300000)).toBe(false);
    expect(simulatedOtpValid("000000", 300000, 1)).toBe(false);
  });
  it("subdomains must be unique and must not be reserved or edge-hyphenated", () => {
    expect(validateSubdomain("teknik-jaya", ["teknik-jaya"])).not.toBeNull();
    expect(validateSubdomain("admin", [])).not.toBeNull();
    expect(validateSubdomain("-toko", [])).not.toBeNull();
    expect(validateSubdomain("toko-baru", [])).toBeNull();
  });
  it("requires review of every uploaded business document, not merely filenames", () => {
    expect(
      verificationMissing(
        "Perusahaan",
        ["Akta pendirian", "NIB", "NPWP badan"],
        ["Akta pendirian", "NIB"],
      ),
    ).toEqual(["NPWP badan"]);
    expect(
      verificationMissing(
        "Perusahaan",
        ["Akta pendirian", "NIB", "NPWP badan"],
        ["Akta pendirian", "NIB", "NPWP badan"],
      ),
    ).toEqual([]);
    expect(missingDocs("Perorangan", [])).toEqual(["KTP pemilik", "NPWP"]);
  });
  it("bank proof permits JPG/PNG/PDF and at most 4 MB", () => {
    expect(validateDocumentFile({ name: "bank.pdf", size: 4194304 }, true)).toBeNull();
    expect(validateDocumentFile({ name: "bank.pdf", size: 4194305 }, true)).not.toBeNull();
    expect(validateDocumentFile({ name: "bank.exe", size: 500 }, true)).not.toBeNull();
    expect(validateDocumentFile({ name: "bank.png", size: 0 }, true)).not.toBeNull();
  });
  it("keeps legacy data in its default store, never another seller's store", () => {
    expect(belongsToShop({}, "teknik-jaya")).toBe(true);
    expect(belongsToShop({}, "rumah-ceria")).toBe(false);
    expect(belongsToShop({ shopId: "rumah-ceria" }, "rumah-ceria")).toBe(true);
  });
  it("only live products can be bought, with stock/min/max respected across variants", () => {
    expect(validateQuantity({ status: "Draft", stock: 10 }, 1)).not.toBeNull();
    expect(validateQuantity({ status: "Live", stock: 10, minBuy: 2, maxBuy: 5 }, 1)).not.toBeNull();
    expect(validateQuantity({ status: "Live", stock: 10, minBuy: 2, maxBuy: 5 }, 6)).not.toBeNull();
    expect(validateQuantity({ status: "Live", stock: 3 }, 4)).not.toBeNull();
    expect(validateQuantity({ status: "Live", stock: 3 }, 3)).toBeNull();
  });
  it("payment expiry uses the gateway timestamp including time, not a guessed date cutoff", () => {
    const o = {
      type: "online" as const,
      status: "Belum bayar" as const,
      paidAt: "",
      payDeadline: "2026-11-25T15:00:00Z",
    };
    expect(orderDeadlineAction(o, "2026-11-25T14:59:59Z")).toBeNull();
    expect(orderDeadlineAction(o, "2026-11-25T15:00:00Z")).toBe("lewat-batas-bayar");
  });
  it("seller response is two business days, excluding Saturday and Sunday", () => {
    expect(addBusinessDays("2026-11-20T09:00:00Z", 2)).toBe("2026-11-24T09:00:00.000Z");
    const o = {
      type: "online" as const,
      status: "Dibayar" as const,
      paidAt: "2026-11-20T09:00:00Z",
    };
    expect(orderDeadlineAction(o, "2026-11-24T08:59:59Z")).toBeNull();
    expect(orderDeadlineAction(o, "2026-11-24T09:00:00Z")).toBe("lewat-batas-proses");
    expect(nextStatus("online", "Dibayar", "lewat-batas-proses")).toBe("Dibatalkan");
  });
  it("pickup cancels after seven days even with complaint, never via payment expiry", () => {
    const o = {
      type: "pickup" as const,
      status: "Siap diambil" as const,
      paidAt: "2026-11-20",
      pickupReadyAt: "2026-11-22",
    };
    expect(orderDeadlineAction(o, "2026-11-28T23:59:59Z")).toBeNull();
    expect(orderDeadlineAction(o, "2026-11-29T00:00:00Z")).toBe("lewat-batas-pickup");
    expect(orderDeadlineAction({ ...o, complaint: true }, "2026-11-30")).toBe("lewat-batas-pickup");
    expect(nextStatus("pickup", "Siap diambil", "lewat-batas-pickup")).toBe("Dibatalkan");
    expect(nextStatus("pickup", "Siap diambil", "lewat-batas-bayar")).toBeNull();
  });
  it("online auto-completion starts at arrival, not payment, and is held by complaint", () => {
    const o = {
      type: "online" as const,
      status: "Sampai" as const,
      paidAt: "2026-11-15",
      arrivedAt: "2026-11-22",
    };
    expect(orderDeadlineAction(o, "2026-11-24")).toBeNull();
    expect(orderDeadlineAction(o, "2026-11-25")).toBe("selesai");
    expect(orderDeadlineAction({ ...o, complaint: true }, "2026-11-26")).toBeNull();
  });
  it("pre-order seller acceptance uses two-day SLA, production uses paid date plus PO days", () => {
    const o = {
      type: "preorder" as const,
      status: "Diproses" as const,
      paidAt: "2026-11-20",
      poDays: 7,
    };
    expect(orderDeadlineAction({ ...o, status: "Dibayar" }, "2026-11-26")).toBe(
      "lewat-batas-proses",
    );
    expect(preorderLate(o, "2026-11-26")).toBe(false);
    expect(preorderLate(o, "2026-11-28")).toBe(true);
    expect(preorderLate({ ...o, poExtensionDays: 3 }, "2026-11-28")).toBe(false);
  });
  it("returns require paid and arrived order, within three days of arrival", () => {
    expect(
      canRequestReturn(
        { status: "Dikirim", paidAt: "2026-11-20", arrivedAt: "2026-11-22" },
        "2026-11-23",
      ),
    ).toBe(false);
    expect(
      canRequestReturn({ status: "Sampai", paidAt: "", arrivedAt: "2026-11-22" }, "2026-11-23"),
    ).toBe(false);
    expect(
      canRequestReturn(
        { status: "Sampai", paidAt: "2026-11-20", arrivedAt: "2026-11-22" },
        "2026-11-24",
      ),
    ).toBe(true);
    expect(
      canRequestReturn(
        { status: "Sampai", paidAt: "2026-11-20", arrivedAt: "2026-11-22" },
        "2026-11-26",
      ),
    ).toBe(false);
  });
  it("unanswered return escalates to admin after two days", () => {
    expect(returnResponseExpired("Diajukan", "2026-11-22", "2026-11-23")).toBe(false);
    expect(returnResponseExpired("Diajukan", "2026-11-22", "2026-11-24")).toBe(true);
    expect(returnResponseExpired("Disetujui", "2026-11-22", "2026-11-24")).toBe(false);
  });
  it("refunds cannot exceed subtotal, must be positive, partial requires a reason", () => {
    expect(validateRefund(0, 100000, "")).not.toBeNull();
    expect(validateRefund(NaN, 100000, "reason")).not.toBeNull();
    expect(validateRefund(100001, 100000, "reason")).not.toBeNull();
    expect(validateRefund(50000, 100000, "")).not.toBeNull();
    expect(validateRefund(50000, 100000, "Barang cacat")).toBeNull();
    expect(refundSellerDeduction(50000, 100000, false)).toBe(47500);
    expect(refundSellerDeduction(100000, 100000, true)).toBe(100000);
  });
});
