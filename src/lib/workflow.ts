/** Business rules from "Workflow Tabyte" (QA 28 Okt – 2 Nov 2026). Pure functions only. */
export const PLATFORM_FEE_RATE = 0.05;
export const SERVICE_FEE = 1000;
export const MIN_WITHDRAWAL = 50000;
export const MAX_ACCOUNTS = 3;
export const AUTO_COMPLETE_DAYS = 3;
export const SELLER_PROCESS_DAYS = 2;
export const PICKUP_WINDOW_DAYS = 7;
export const RETURN_WINDOW_DAYS = 3;

export type BusinessType = "Perorangan" | "Perusahaan";
export const REQUIRED_DOCS: Record<BusinessType, string[]> = {
  Perorangan: ["KTP pemilik", "NPWP"],
  Perusahaan: ["Akta pendirian", "NIB", "NPWP badan"],
};
export const missingDocs = (type: BusinessType, uploaded: string[]) =>
  REQUIRED_DOCS[type].filter((d) => !uploaded.includes(d));
export const maskNpwp = (npwp: string) =>
  npwp.length <= 4 ? npwp : `${"•".repeat(Math.max(0, npwp.length - 4))}${npwp.slice(-4)}`;

export type ShopStatus =
  | "Undangan terkirim"
  | "Menyiapkan toko"
  | "Menunggu verifikasi"
  | "Terverifikasi"
  | "Aktif"
  | "Perlu revisi"
  | "Ditangguhkan";
export type GoLiveInput = {
  profileComplete: boolean;
  status: ShopStatus;
  hasVerifiedAccount: boolean;
  midtransSubId: string;
  liveProductsWithPhoto: number;
};
export function goLiveMissing(s: GoLiveInput): string[] {
  const out: string[] = [];
  if (!s.profileComplete) out.push("Profil toko lengkap");
  if (s.status !== "Terverifikasi" && s.status !== "Aktif") out.push("Usaha terverifikasi");
  if (!s.hasVerifiedAccount) out.push("Rekening terverifikasi");
  if (!s.midtransSubId.trim()) out.push("Midtrans Sub ID terisi");
  if (s.liveProductsWithPhoto < 1) out.push("Minimal 1 produk Live berfoto");
  return out;
}

export const sellerEarning = (subtotal: number, pickup: boolean) =>
  pickup ? subtotal : Math.round(subtotal * (1 - PLATFORM_FEE_RATE));

export type AccountStatus = "Menunggu verifikasi" | "Terverifikasi" | "Ditolak";
export type AccountLike = { id: string; status: AccountStatus; primary: boolean };
export function validateWithdrawal(i: {
  amount: number;
  available: number;
  account?: AccountLike | undefined;
  hasRunning: boolean;
}): string | null {
  if (i.hasRunning) return "Masih ada penarikan yang sedang diproses.";
  if (!Number.isFinite(i.amount) || i.amount < MIN_WITHDRAWAL) return "Minimal penarikan Rp50.000.";
  if (i.amount > i.available) return "Jumlah melebihi saldo tersedia.";
  if (!i.account || i.account.status !== "Terverifikasi")
    return "Pilih rekening yang sudah terverifikasi.";
  return null;
}
export const canAddAccount = (accounts: AccountLike[]) => accounts.length < MAX_ACCOUNTS;
export function canDeleteAccount(
  target: AccountLike,
  accounts: AccountLike[],
  hasRunning: boolean,
): string | null {
  if (!target.primary) return null;
  if (hasRunning) return "Tidak bisa menghapus rekening utama saat ada penarikan berjalan.";
  if (!accounts.some((a) => a.id !== target.id && a.status === "Terverifikasi"))
    return "Tambahkan rekening terverifikasi lain sebelum menghapus rekening utama.";
  return null;
}
export const namesMatch = (owner: string, legal: string) =>
  owner.trim().toLowerCase() === legal.trim().toLowerCase();

export type OrderType = "online" | "pickup" | "preorder";
export type OrderStatus =
  | "Belum bayar"
  | "Dibayar"
  | "Diproses"
  | "Siap diambil"
  | "Dikirim"
  | "Sampai"
  | "Terkirim"
  | "Selesai"
  | "Dibatalkan"
  | "Pengembalian";
export type OrderAction =
  | "bayar"
  | "lewat-batas-bayar"
  | "terima"
  | "tolak"
  | "siap-diambil"
  | "serahkan"
  | "kirim"
  | "tandai-sampai"
  | "selesai"
  | "ajukan-retur"
  | "batal-pembeli"
  | "lewat-batas-proses"
  | "lewat-batas-pickup";
const T: Record<
  OrderType,
  Partial<Record<OrderStatus, Partial<Record<OrderAction, OrderStatus>>>>
> = {
  online: {
    "Belum bayar": {
      bayar: "Dibayar",
      "lewat-batas-bayar": "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
    },
    Dibayar: {
      terima: "Diproses",
      tolak: "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
      "lewat-batas-proses": "Dibatalkan",
    },
    Diproses: { kirim: "Dikirim", tolak: "Dibatalkan" },
    Dikirim: { "tandai-sampai": "Terkirim" },
    Sampai: { selesai: "Selesai", "ajukan-retur": "Pengembalian" },
    Terkirim: { selesai: "Selesai", "ajukan-retur": "Pengembalian" },
  },
  pickup: {
    "Belum bayar": {
      bayar: "Dibayar",
      "lewat-batas-bayar": "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
    },
    Dibayar: {
      terima: "Diproses",
      "siap-diambil": "Siap diambil",
      tolak: "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
      "lewat-batas-proses": "Dibatalkan",
    },
    Diproses: { "siap-diambil": "Siap diambil", tolak: "Dibatalkan" },
    "Siap diambil": { serahkan: "Selesai", "lewat-batas-pickup": "Dibatalkan" },
  },
  preorder: {
    "Belum bayar": {
      bayar: "Dibayar",
      "lewat-batas-bayar": "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
    },
    Dibayar: {
      terima: "Diproses",
      tolak: "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
      "lewat-batas-proses": "Dibatalkan",
    },
    Diproses: {
      kirim: "Dikirim",
      "siap-diambil": "Siap diambil",
      tolak: "Dibatalkan",
      "batal-pembeli": "Dibatalkan",
    },
    "Siap diambil": { serahkan: "Selesai", "lewat-batas-pickup": "Dibatalkan" },
    Dikirim: { "tandai-sampai": "Terkirim" },
    Sampai: { selesai: "Selesai", "ajukan-retur": "Pengembalian" },
    Terkirim: { selesai: "Selesai", "ajukan-retur": "Pengembalian" },
  },
};
export const nextStatus = (
  type: OrderType,
  from: OrderStatus,
  action: OrderAction,
): OrderStatus | null => T[type][from]?.[action] ?? null;
export const allowedActions = (type: OrderType, from: OrderStatus) =>
  Object.keys(T[type][from] ?? {}) as OrderAction[];
export const actionNeedsReason = (a: OrderAction) => a === "tolak";
export const actionNeedsTracking = (a: OrderAction) => a === "kirim";
export const refundOnCancel = (from: OrderStatus) => from !== "Belum bayar";
export const addDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return iso.includes("T") ? d.toISOString() : d.toISOString().slice(0, 10);
};

export type ReturnStatus =
  "Diajukan" | "Disetujui" | "Barang dikirim balik" | "Direfund" | "Ditolak" | "Sengketa";
export type ReturnAction =
  "setujui" | "tolak" | "kirim-balik" | "terima-barang" | "putuskan-refund" | "putuskan-tolak";
const R: Partial<Record<ReturnStatus, Partial<Record<ReturnAction, ReturnStatus>>>> = {
  Diajukan: { setujui: "Disetujui", tolak: "Sengketa" },
  Disetujui: { "kirim-balik": "Barang dikirim balik" },
  "Barang dikirim balik": { "terima-barang": "Direfund" },
  Sengketa: { "putuskan-refund": "Direfund", "putuskan-tolak": "Ditolak" },
};
export const nextReturnStatus = (from: ReturnStatus, a: ReturnAction): ReturnStatus | null =>
  R[from]?.[a] ?? null;
/** Refund reduces seller earning; Tabyte waives its fee on refunded amount. */
export const refundSellerDeduction = (refund: number, subtotal: number, pickup: boolean) =>
  subtotal <= 0
    ? 0
    : Math.round(sellerEarning(subtotal, pickup) * Math.min(1, Math.max(0, refund) / subtotal));

/**
 * Tabyte fee basis (Shopee-style): harga jual × qty minus diskon/voucher ditanggung seller.
 * Never harga coret or the buyer's total; ongkir, biaya layanan and biaya pembayaran are excluded.
 */
export const platformFeeBasis = (goods: number, sellerDiscount = 0) =>
  Math.max(0, goods - Math.max(0, sellerDiscount));
/** Seller payout for one order line; a seller-funded ongkir voucher is paid from the payout. */
export function orderSettlement(i: {
  goods: number;
  sellerDiscount?: number;
  shippingDiscount?: number;
  refund?: number;
  pickup: boolean;
}) {
  const basis = platformFeeBasis(i.goods, i.sellerDiscount ?? 0);
  const shippingDiscount = Math.max(0, i.shippingDiscount ?? 0);
  const refund = Math.min(basis, Math.max(0, i.refund ?? 0));
  const earning = sellerEarning(basis, i.pickup) - shippingDiscount;
  const net = earning - refundSellerDeduction(refund, basis, i.pickup);
  return {
    basis,
    refund,
    shippingDiscount,
    earning,
    net,
    fee: basis - shippingDiscount - refund - net,
  };
}

/** Checkout: buyer pays subtotal + ongkir + Rp1.000 service fee + payment-gateway fee. Pickup has no ongkir. */
export type PaymentMethod = "qris" | "va-bca" | "va-mandiri" | "va-bni";
export const PAYMENT_METHODS: Record<PaymentMethod, { label: string; rate: number; flat: number }> =
  {
    qris: { label: "QRIS", rate: 0.007, flat: 0 },
    "va-bca": { label: "Virtual Account BCA", rate: 0, flat: 4000 },
    "va-mandiri": { label: "Virtual Account Mandiri", rate: 0, flat: 4000 },
    "va-bni": { label: "Virtual Account BNI", rate: 0, flat: 4000 },
  };
export const paymentFee = (m: PaymentMethod, base: number) =>
  Math.ceil(base * PAYMENT_METHODS[m].rate) + PAYMENT_METHODS[m].flat;
export function checkoutTotal(i: { subtotal: number; shipping: number; method: PaymentMethod }) {
  const base = i.subtotal + i.shipping + SERVICE_FEE;
  const fee = paymentFee(i.method, base);
  return {
    subtotal: i.subtotal,
    shipping: i.shipping,
    serviceFee: SERVICE_FEE,
    paymentFee: fee,
    total: base + fee,
  };
}
export function validateCheckout(i: {
  delivery: "kurir" | "pickup";
  name: string;
  phone: string;
  address: string;
  courier: string | null;
}): string | null {
  if (!i.name.trim() || !/^\d{9,14}$/.test(i.phone.replace(/\D/g, "")))
    return "Isi nama dan nomor HP yang valid.";
  if (i.delivery === "kurir" && !i.address.trim()) return "Isi alamat pengiriman.";
  if (i.delivery === "kurir" && !i.courier) return "Pilih kurir.";
  return null;
}

/** Returns require an uncut unboxing video; seller decides who pays return shipping; refunds use the original payment method, never an internal wallet. */
export type ReturnShippingPayer = "pembeli" | "seller";
export function validateReturnRequest(i: {
  reason: string;
  videoName: string;
  uncutConfirmed: boolean;
}): string | null {
  if (!i.reason.trim()) return "Pilih alasan retur.";
  if (!/\.(mp4|mov|webm|mkv)$/i.test(i.videoName))
    return "Wajib unggah video unboxing (mp4/mov/webm).";
  if (!i.uncutConfirmed) return "Konfirmasi video unboxing tanpa jeda/potongan.";
  return null;
}

/** Operational agreements supersede the older reference's pickup/refund proposals. */
export const DEFAULT_SHOP_ID = "teknik-jaya";
export const belongsToShop = (item: { shopId?: string }, shopId: string) =>
  (item.shopId ?? DEFAULT_SHOP_ID) === shopId;
export function validateSubdomain(sub: string, used: string[]) {
  if (!/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/.test(sub))
    return "Subdomain harus 3–30 karakter huruf kecil/angka, tanpa tanda hubung di tepi.";
  if (
    ["admin", "www", "api", "seller", "app", "mail", "support", "tabyte"].includes(sub) ||
    used.includes(sub)
  )
    return "Subdomain sudah dipakai atau kata cadangan.";
  return null;
}
export function validateDocumentFile(file: { name: string; size: number }, bankProof = false) {
  if (!/\.(pdf|png|jpe?g)$/i.test(file.name) || file.size <= 0)
    return "Unggah JPG, PNG, atau PDF yang tidak kosong.";
  if (bankProof && file.size > 4 * 1024 * 1024) return "Maksimal 4 MB.";
  return null;
}
export function verificationMissing(type: BusinessType, documents: string[], reviewed: string[]) {
  return REQUIRED_DOCS[type].filter((d) => !documents.includes(d) || !reviewed.includes(d));
}
export function profileMissing(p: {
  name: string;
  city: string;
  description: string;
  logo?: string;
  logoMode?: "image" | "text";
  logoText?: string;
  postalCode?: string;
  whatsapp?: string;
  pickupAddress?: string;
  hours?: string;
  returnPolicy?: string;
}) {
  return Object.entries({
    "Nama toko": p.name,
    "Kota asal": p.city,
    Deskripsi: p.description,
    Logo: p.logoMode === "text" ? p.logoText : p.logo,
    "Kode pos": p.postalCode,
    WhatsApp: p.whatsapp,
    "Alamat pickup": p.pickupAddress,
    "Jam buka": p.hours,
    "Kebijakan retur": p.returnPolicy,
  })
    .filter(([, v]) => !v?.trim())
    .map(([k]) => k);
}
export function addBusinessDays(iso: string, days: number) {
  const d = new Date(iso);
  let n = 0;
  while (n < days) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) n++;
  }
  return d.toISOString();
}
export type TimedOrder = {
  type: OrderType;
  status: OrderStatus;
  paidAt: string;
  payDeadline?: string;
  arrivedAt?: string;
  pickupReadyAt?: string;
  poDays?: number;
  poExtensionDays?: number;
  complaint?: boolean;
  managed?: boolean;
};
export function orderDeadlineAction(o: TimedOrder, now: string): OrderAction | null {
  const due = (date: string) =>
    Number.isFinite(Date.parse(date)) && Date.parse(now) >= Date.parse(date);
  if (o.status === "Belum bayar" && o.payDeadline && due(o.payDeadline)) return "lewat-batas-bayar";
  if (o.status === "Dibayar" && o.paidAt && due(addBusinessDays(o.paidAt, SELLER_PROCESS_DAYS)))
    return "lewat-batas-proses";
  if (
    o.status === "Siap diambil" &&
    o.pickupReadyAt &&
    due(addDays(o.pickupReadyAt, PICKUP_WINDOW_DAYS))
  )
    return "lewat-batas-pickup";
  if (
    (o.status === "Sampai" || o.status === "Terkirim") &&
    !o.complaint &&
    o.arrivedAt &&
    due(addDays(o.arrivedAt, AUTO_COMPLETE_DAYS))
  )
    return "selesai";
  return null;
}
export function canRequestReturn(
  o: { status: OrderStatus; paidAt: string; arrivedAt?: string },
  now: string,
) {
  return (
    (o.status === "Sampai" || o.status === "Terkirim") &&
    !!o.paidAt &&
    !!o.arrivedAt &&
    Date.parse(now) <= Date.parse(addDays(o.arrivedAt, RETURN_WINDOW_DAYS))
  );
}
export function preorderLate(o: TimedOrder, now: string) {
  return (
    o.type === "preorder" &&
    o.status === "Diproses" &&
    !!o.paidAt &&
    Date.parse(now) > Date.parse(addDays(o.paidAt, (o.poDays ?? 0) + (o.poExtensionDays ?? 0)))
  );
}
export function validateQuantity(
  p: { status: string; stock: number; minBuy?: number; maxBuy?: number },
  qty: number,
) {
  if (p.status !== "Live") return "Produk tidak tersedia.";
  if (!Number.isInteger(qty) || qty < (p.minBuy ?? 1)) return "Jumlah di bawah minimal pembelian.";
  if (qty > Math.min(p.stock, p.maxBuy ?? p.stock))
    return "Jumlah melebihi stok atau maksimal pembelian.";
  return null;
}
export function validateRefund(amount: number, subtotal: number, reason: string) {
  if (!Number.isFinite(amount) || amount <= 0 || amount > subtotal)
    return "Jumlah refund harus lebih dari nol dan tidak melebihi total barang.";
  if (amount < subtotal && !reason.trim()) return "Refund sebagian wajib alasan.";
  return null;
}
export function returnResponseExpired(
  status: ReturnStatus,
  requestedAt: string | undefined,
  now: string,
) {
  return (
    status === "Diajukan" && !!requestedAt && Date.parse(now) >= Date.parse(addDays(requestedAt, 2))
  );
}

export function allocatePayment(total: number, subtotals: number[]) {
  const subtotal = subtotals.reduce((a, n) => a + n, 0);
  if (subtotal <= 0) return subtotals.map(() => 0);
  let assigned = 0;
  return subtotals.map((n, i) => {
    const value =
      i === subtotals.length - 1 ? total - assigned : Math.round((total * n) / subtotal);
    assigned += value;
    return value;
  });
}
export function validateBuyerRegistration(i: {
  name: string;
  phone: string;
  email: string;
  mode: "otp" | "email";
  password: string;
  privacy: boolean;
}) {
  if (!i.name.trim() || !/^\d{9,14}$/.test(i.phone)) return "Isi nama dan WhatsApp yang valid.";
  if (!i.privacy) return "Persetujuan privasi wajib.";
  if (i.mode === "email" && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email) || i.password.length < 8))
    return "Email valid dan kata sandi minimal 8 karakter wajib.";
  return null;
}
export function simulatedOtpValid(code: string, expiresAt: number, now: number) {
  return code === "123456" && now < expiresAt;
}
export function canRequestExtension(
  o: { type: OrderType; status: OrderStatus; extensionUsed?: boolean; extensionRequested?: number },
  days: number,
) {
  return (
    o.type === "preorder" &&
    o.status === "Diproses" &&
    !o.extensionUsed &&
    !o.extensionRequested &&
    Number.isInteger(days) &&
    days > 0
  );
}

export function canReviewOrder(o: {
  status: OrderStatus;
  paidAt: string;
  review?: { rating: number; text: string };
}) {
  return o.status === "Selesai" && !!o.paidAt && !o.review;
}
export function canRequestCancellation(o: {
  type: OrderType;
  status: OrderStatus;
  cancelRequested?: string;
}) {
  return o.status === "Diproses" && !o.cancelRequested;
}

export const isPickupOrder = (o: { type: OrderType; delivery?: "kurir" | "pickup" }) =>
  o.type === "pickup" || o.delivery === "pickup";

export const canAcceptInvitation = (s: { status: ShopStatus; invitationAccepted?: boolean }) =>
  s.status === "Undangan terkirim" && !s.invitationAccepted;
/** Seller workspace readiness and public storefront readiness are independent. */
export const canAccessSellerCenter = (s: { status: ShopStatus; invitationAccepted?: boolean }) =>
  s.status !== "Undangan terkirim" && s.invitationAccepted !== false;
export const canBuyerCheckout = (buyer: { simulated?: boolean } | null) =>
  buyer?.simulated === true;
export const canSubmitBusiness = (status: ShopStatus) =>
  ["Menyiapkan toko", "Perlu revisi", "Terverifikasi", "Aktif"].includes(status);
export const orderBuyerKey = (o: { buyer: string; buyerPhone?: string }) =>
  o.buyerPhone?.replace(/\D/g, "") || o.buyer;
export function buyerMatchesOrder(
  b: { name: string; phone: string; email?: string } | null,
  o: { buyer: string; buyerPhone?: string; buyerEmail?: string },
) {
  if (!b) return false;
  if (b.phone && o.buyerPhone)
    return b.phone.replace(/\D/g, "") === o.buyerPhone.replace(/\D/g, "");
  if (b.email && o.buyerEmail)
    return b.email.trim().toLowerCase() === o.buyerEmail.trim().toLowerCase();
  return !o.buyerPhone && !o.buyerEmail && b.name === o.buyer;
}

export const BUYER_ORDER_TABS = [
  { id: "all", label: "Semua" },
  { id: "unpaid", label: "Belum bayar" },
  { id: "paid", label: "Dibayar" },
  { id: "processing", label: "Sedang dikemas" },

  { id: "shipping", label: "Dikirim" },
  { id: "delivered", label: "Terkirim" },
  { id: "completed", label: "Selesai" },
  { id: "refund", label: "Pengembalian / Refund" },
  { id: "cancelled", label: "Dibatalkan" },
] as const;
export type BuyerOrderTab = (typeof BUYER_ORDER_TABS)[number]["id"];
/** A refunded cancellation remains in cancellation history as well as refund history. */
export function matchesBuyerOrderTab(
  o: { status: OrderStatus; paidAt: string },
  tab: BuyerOrderTab,
  ret?: { status: ReturnStatus },
) {
  switch (tab) {
    case "all":
      return true;
    case "unpaid":
      return o.status === "Belum bayar";
    case "paid":
      return o.status === "Dibayar";
    case "processing":
      return o.status === "Diproses";
    case "shipping":
      return o.status === "Dikirim";
    case "delivered":
      return o.status === "Sampai" || o.status === "Terkirim";
    case "completed":
      return o.status === "Selesai";
    case "refund":
      return (
        o.status === "Pengembalian" ||
        ret?.status === "Direfund" ||
        (o.status === "Dibatalkan" && !!o.paidAt)
      );
    case "cancelled":
      return o.status === "Dibatalkan";
  }
}

/** Shipping recipient data must not replace the customer's account identity. */
export function checkoutBuyerIdentity(
  buyer: { name: string; phone: string; email?: string; simulated?: boolean } | null,
  _recipient?: { name: string; phone: string },
) {
  return buyer?.simulated ? buyer : null;
}

// ---------- Buyer phone reveal (seller request → Webmaster approval) ----------
export type PhoneRevealStatus = "Menunggu" | "Disetujui" | "Ditolak";
export type PhoneRevealRequest = {
  id: string;
  orderId: string;
  shopId: string;
  reason: string;
  note: string;
  status: PhoneRevealStatus;
  requestedAt: string;
  decidedAt?: string;
  decisionNote?: string;
};
export const PHONE_REVEAL_REASONS = [
  "Alamat tidak ditemukan kurir",
  "Penerima tidak dapat dihubungi kurir",
  "Konfirmasi detail alamat pengiriman",
  "Kendala serah terima paket",
] as const;
/** Only orders still being fulfilled may expose a buyer number to the seller. */
export const PHONE_REVEAL_ORDER_STATUSES: OrderStatus[] = [
  "Dibayar",
  "Diproses",
  "Siap diambil",
  "Dikirim",
  "Sampai",
  "Terkirim",
];
type RevealOrder = { id: string; shopId?: string; status: OrderStatus };
export function phoneRevealBlocker(
  order: RevealOrder,
  requests: PhoneRevealRequest[],
  shopId: string,
): string | null {
  if (!belongsToShop(order, shopId)) return "Pesanan bukan milik toko ini.";
  if (!PHONE_REVEAL_ORDER_STATUSES.includes(order.status))
    return "Nomor hanya dapat diajukan untuk pesanan yang sedang diproses atau dikirim.";
  const mine = requests.filter((r) => r.orderId === order.id);
  if (mine.some((r) => r.status === "Menunggu"))
    return "Pengajuan sebelumnya masih menunggu Webmaster.";
  if (mine.some((r) => r.status === "Disetujui")) return "Nomor pesanan ini sudah dibuka.";
  return null;
}
export function validatePhoneRevealInput(reason: string, note: string): string | null {
  if (!(PHONE_REVEAL_REASONS as readonly string[]).includes(reason))
    return "Pilih kendala pengiriman.";
  if (note.trim().length < 10) return "Jelaskan kendala minimal 10 karakter.";
  return null;
}
/** Approval reveals the number only while the order is still active; it is hidden again afterwards. */
export const sellerCanSeePhone = (order: RevealOrder, requests: PhoneRevealRequest[]) =>
  PHONE_REVEAL_ORDER_STATUSES.includes(order.status) &&
  requests.some((r) => r.orderId === order.id && r.status === "Disetujui");
export function phoneDecisionBlocker(
  request: PhoneRevealRequest | undefined,
  approve: boolean,
  note: string,
  order: RevealOrder | undefined,
): string | null {
  if (!request || request.status !== "Menunggu") return "Pengajuan sudah diputuskan.";
  if (!approve && !note.trim()) return "Isi alasan penolakan.";
  if (approve && (!order || !PHONE_REVEAL_ORDER_STATUSES.includes(order.status)))
    return "Pesanan sudah tidak aktif; nomor tidak dapat dibuka.";
  return null;
}

/** Prototype entity configuration. Official e-Faktur and gateway routing require real integrations. */
export type EntityKey = "A" | "B";
export type SalesEntity = {
  key: EntityKey;
  legalName: string;
  npwp: string;
  address: string;
  bank: string;
  accountNumber: string;
  accountName: string;
};
export type DualEntityRequest = {
  id: string;
  shopId: string;
  note: string;
  status: "Menunggu" | "Disetujui" | "Ditolak";
  requestedAt: string;
  decidedAt?: string;
  decisionNote?: string;
};
export function validateSalesEntities(entities: SalesEntity[]): string | null {
  if (entities.length !== 2 || new Set(entities.map((e) => e.key)).size !== 2)
    return "Lengkapi entitas A dan B.";
  for (const e of entities) {
    if (
      ![e.legalName, e.npwp, e.address, e.bank, e.accountName].every((v) => v.trim()) ||
      !/^\d{5,30}$/.test(e.accountNumber) ||
      !/^\d{15,16}$/.test(e.npwp.replace(/\D/g, ""))
    )
      return `Lengkapi identitas, NPWP 15/16 digit, dan rekening Entitas ${e.key}.`;
  }
  if (
    entities[0]?.bank.toLowerCase() === entities[1]?.bank.toLowerCase() &&
    entities[0]?.accountNumber === entities[1]?.accountNumber
  )
    return "Rekening A dan B harus berbeda.";
  return null;
}
export const productEntityAllowed = (key: string | undefined, approved: boolean) =>
  !key || key === "A" || (key === "B" && approved);
export const pickupDeadline = (readyAt: string) => addDays(readyAt, PICKUP_WINDOW_DAYS);
