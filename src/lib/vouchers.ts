/** Seller-funded shop vouchers. Pure rules only; the prototype provider stores and redeems them. */
export type VoucherKind = "persen" | "nominal" | "ongkir";
export type VoucherScope = "semua" | "produk" | "kategori" | "etalase";
export type Voucher = {
  id: string;
  shopId: string;
  name: string;
  code: string;
  kind: VoucherKind;
  /** Percent (1–90) for "persen", rupiah for "nominal"; unused for "ongkir". */
  value: number;
  /** Cap in rupiah for "persen" and "ongkir"; 0 for "nominal". */
  maxDiscount: number;
  minSpend: number;
  scope: VoucherScope;
  /** Product, category or etalase ids, depending on scope. */
  targetIds: string[];
  /** Inclusive YYYY-MM-DD dates. */
  startDate: string;
  endDate: string;
  /** Total redemptions allowed; single-use codes have quota 1. */
  quota: number;
  singleUse: boolean;
  onePerBuyer: boolean;
  /** Listed at checkout; single-use codes are code-only. */
  showAtCheckout: boolean;
  active: boolean;
};
export type VoucherLine = {
  productId: string;
  category: string;
  collectionIds: string[];
  /** Selling price × qty (after harga coret). */
  goods: number;
};
export type VoucherUsage = { total: number; byBuyer: number };

export const normalizeVoucherCode = (code: string) => code.trim().toUpperCase();
export const randomVoucherCode = (prefix = "TB") =>
  `${prefix}${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const whole = (n: number) => Number.isInteger(n) && n >= 0;

export function validateVoucherInput(v: Voucher, otherCodes: string[]): string | null {
  if (!v.name.trim() || v.name.trim().length > 60) return "Isi nama voucher (maks. 60 karakter).";
  const code = normalizeVoucherCode(v.code);
  if (!/^[A-Z0-9]{4,20}$/.test(code)) return "Kode voucher 4–20 huruf/angka tanpa spasi.";
  if (otherCodes.map(normalizeVoucherCode).includes(code)) return "Kode voucher sudah dipakai.";
  if (v.kind === "persen") {
    if (!whole(v.value) || v.value < 1 || v.value > 90) return "Diskon persen harus 1–90%.";
    if (!whole(v.maxDiscount) || v.maxDiscount < 1) return "Isi maksimal potongan.";
  }
  if (v.kind === "nominal") {
    if (!whole(v.value) || v.value < 1) return "Isi nominal potongan.";
    if (v.minSpend > 0 && v.value > v.minSpend)
      return "Nominal potongan tidak boleh melebihi minimal belanja.";
  }
  if (v.kind === "ongkir" && (!whole(v.maxDiscount) || v.maxDiscount < 1))
    return "Isi maksimal potongan ongkir.";
  if (!whole(v.minSpend)) return "Minimal belanja tidak valid.";
  if (v.scope !== "semua" && !v.targetIds.length)
    return "Pilih minimal satu produk, kategori, atau etalase.";
  if (!isDate(v.startDate) || !isDate(v.endDate)) return "Isi periode mulai dan berakhir.";
  if (v.endDate < v.startDate) return "Tanggal berakhir harus sesudah tanggal mulai.";
  if (!Number.isInteger(v.quota) || v.quota < 1) return "Kuota minimal 1.";
  if (v.singleUse && v.quota !== 1) return "Kode sekali pakai hanya berkuota 1.";
  return null;
}

export function voucherLineEligible(v: Voucher, line: VoucherLine) {
  if (v.scope === "semua") return true;
  if (v.scope === "produk") return v.targetIds.includes(line.productId);
  if (v.scope === "kategori") return v.targetIds.includes(line.category);
  return line.collectionIds.some((id) => v.targetIds.includes(id));
}

/** Rp shares that add up exactly to `total`, proportional to weights. */
export function splitProportional(total: number, weights: number[]) {
  const sum = weights.reduce((a, n) => a + n, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  let assigned = 0;
  const lastIndex = weights.reduce((last, w, i) => (w > 0 ? i : last), -1);
  return weights.map((w, i) => {
    if (w <= 0) return 0;
    const value = i === lastIndex ? total - assigned : Math.floor((total * w) / sum);
    assigned += value;
    return value;
  });
}

export type VoucherQuote =
  | { error: string }
  | {
      error: null;
      eligibleSubtotal: number;
      productDiscount: number;
      shippingDiscount: number;
      /** Per input line, product discount share. */
      lineDiscounts: number[];
      /** Per input line, ongkir discount share (by goods value of eligible lines). */
      lineShippingDiscounts: number[];
    };

/**
 * Quote a voucher for a cart. Minimal belanja counts only eligible lines; percent and
 * ongkir discounts are capped, and nothing exceeds the eligible goods or the ongkir.
 */
export function quoteVoucher(
  v: Voucher,
  i: { lines: VoucherLine[]; shipping: number; today: string; usage: VoucherUsage },
): VoucherQuote {
  if (!v.active) return { error: "Voucher sedang tidak aktif." };
  if (i.today < v.startDate) return { error: `Voucher berlaku mulai ${v.startDate}.` };
  if (i.today > v.endDate) return { error: "Voucher sudah berakhir." };
  if (i.usage.total >= v.quota) return { error: "Kuota voucher sudah habis." };
  if (v.onePerBuyer && i.usage.byBuyer > 0)
    return { error: "Voucher ini sudah pernah kamu pakai." };
  const eligible = i.lines.map((l) => voucherLineEligible(v, l));
  const weights = i.lines.map((l, idx) => (eligible[idx] ? l.goods : 0));
  const eligibleSubtotal = weights.reduce((a, n) => a + n, 0);
  if (eligibleSubtotal <= 0)
    return { error: "Tidak ada produk di keranjang yang bisa memakai voucher ini." };
  if (eligibleSubtotal < v.minSpend)
    return {
      error: `Minimal belanja produk yang berlaku Rp${v.minSpend.toLocaleString("id-ID")}.`,
    };
  let productDiscount = 0;
  let shippingDiscount = 0;
  if (v.kind === "persen")
    productDiscount = Math.min(Math.floor((eligibleSubtotal * v.value) / 100), v.maxDiscount);
  if (v.kind === "nominal") productDiscount = Math.min(v.value, eligibleSubtotal);
  if (v.kind === "ongkir") shippingDiscount = Math.min(v.maxDiscount, Math.max(0, i.shipping));
  productDiscount = Math.min(productDiscount, eligibleSubtotal);
  return {
    error: null,
    eligibleSubtotal,
    productDiscount,
    shippingDiscount,
    lineDiscounts: splitProportional(productDiscount, weights),
    lineShippingDiscounts: splitProportional(shippingDiscount, weights),
  };
}

export const voucherSummary = (v: Voucher) =>
  v.kind === "persen"
    ? `Diskon ${v.value}% s/d Rp${v.maxDiscount.toLocaleString("id-ID")}`
    : v.kind === "nominal"
      ? `Potongan Rp${v.value.toLocaleString("id-ID")}`
      : `Potongan ongkir s/d Rp${v.maxDiscount.toLocaleString("id-ID")}`;
