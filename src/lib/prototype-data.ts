import { PRODUCTS, type Product } from "./store-data";
import type {
  AccountStatus,
  BusinessType,
  OrderStatus,
  OrderType,
  EntityKey,
  SalesEntity,
  ReturnStatus,
  ShopStatus,
} from "./workflow";
import {
  DEFAULT_SHOP_ID,
  SERVICE_FEE,
  type ReturnShippingPayer,
  type PaymentMethod,
} from "./workflow";
import type { Voucher } from "./vouchers";

export type Attachment = { name: string; url: string; type: string };
export type CatalogItem = Product & {
  status: "Live" | "Draft";
  entityKey?: EntityKey;
  shopId?: string;
  photo?: string;
  photos?: string[];
  poDays?: number;
  minBuy?: number;
  maxBuy?: number;
  weightKg?: number;
};
export type Order = {
  id: string;
  buyer: string;
  productName?: string;
  entitySnapshot?: SalesEntity;
  /** New pickup orders use the normal 5% fee; historical pickup remains unchanged. */
  standardPlatformFee?: boolean;
  pickupAddress?: string;
  pickupCollectedAt?: string;
  receiptDelivery?: { whatsapp: "Belum terhubung"; email: "Belum terhubung" };
  invoiceId?: string;
  shipmentId?: string;
  warehouseId?: string;
  warehouseName?: string;
  originAddress?: string;
  parcelWeightKg?: number;
  shippingCost?: number;
  parcelCouriers?: Record<string, string>;
  productId: string;
  qty: number;
  type: OrderType;
  status: OrderStatus;
  courier: string;
  tracking: string;
  paidAt: string;
  payDeadline?: string;
  poDays?: number;
  pickupCode?: string;
  reason?: string | undefined;
  credited?: boolean;
  shopId?: string;
  variant?: string;
  unitPrice?: number;
  totalPaid?: number;
  arrivedAt?: string;
  pickupReadyAt?: string;
  managed?: boolean;
  complaint?: boolean;
  poExtensionDays?: number;
  extensionRequested?: number;
  extensionUsed?: boolean;
  reservation?: boolean;
  cartReleased?: boolean;
  buyerPhone?: string;
  buyerEmail?: string;
  cancelRequested?: string;
  review?: { rating: number; text: string };
  delivery?: "kurir" | "pickup";
  recipient?: { name: string; phone: string; address: string };
  paymentMethod?: PaymentMethod;
  /** Seller voucher redeemed on this order's invoice, with this line's allocated shares. */
  voucherId?: string;
  voucherCode?: string;
  voucherDiscount?: number;
  shippingDiscount?: number;
  history?: { status: OrderStatus; at: string }[];
  refundPayment?: {
    amount: number;
    method: PaymentMethod;
    requestedAt: string;
    status: "Simulasi refund";
  };
};
/** One scheduled promo period; prices are keyed by product id. */
export type FlashSession = {
  id: string;
  start: string;
  end: string;
  prices: Record<string, number>;
};
export type Shop = {
  id: string;
  name: string;
  owner: string;
  email: string;
  city: string;
  status: ShopStatus;
  description: string;
  businessType: BusinessType;
  legalName: string;
  npwp: string;
  documents: string[];
  profileComplete: boolean;
  midtransSubId: string;
  reason?: string | undefined;
  verifiedBy?: string | undefined;
  whatsapp?: string;
  logo?: string;
  logoMode?: "image" | "text";
  logoText?: string;
  postalCode?: string;
  pickupAddress?: string;
  hours?: string;
  returnPolicy?: string;
  legalAddress?: string;
  nitku?: string;
  uploads?: Record<string, Attachment>;
  reviewedDocs?: string[];
  documentReasons?: Record<string, string>;
  invitationAccepted?: boolean;
  setupRequired?: boolean;
  pickupEnabled?: boolean;
  dualEntityEnabled?: boolean;
  /** Webmaster-granted; the Customers menu stays hidden without it. */
  customersEnabled?: boolean;
  salesEntities?: SalesEntity[];
  customDomain?: string;
  domainStatus?: "Menunggu pemeriksaan DNS";
  opening?: { days: string[]; open: string; close: string };
  decoration?: {
    cover: string;
    headline: string;
    showEditorial: boolean;
    showFlashSale: boolean;
    searchPlaceholder?: string;
    slides?: { image: string; title: string; text: string; cta: string }[];
    categories?: string[];
    categoryCards?: {
      id: string;
      category: string;
      label: string;
      sub: string;
      image: string;
      visible: boolean;
    }[];
    editorialHeading?: string;
    editorialDescription?: string;
    benefits?: { title: string; sub: string }[];
    coverEyebrow?: string;
    catalogHeading?: string;
    flashPrices?: Record<string, number>;
    editorial?: { productId: string; tag: string; title: string }[];
    flashProductIds?: string[];
    flashStart?: string;
    flashEnd?: string;
    flashSessions?: FlashSession[];
  };
};
export type Withdrawal = {
  id: string;
  shop: string;
  amount: number;
  accountId: string;
  legalName?: string;
  bankSnapshot?: { bank: string; number: string; name: string };
  requestedAt?: string;
  completedAt?: string;
  rejectedAt?: string;
  status: "Diajukan" | "Dibayar" | "Ditolak";
  ref?: string;
  reason?: string | undefined;
  proof?: Attachment;
  shopId?: string;
};
export type Account = {
  id: string;
  shop: string;
  bank: string;
  name: string;
  number: string;
  status: AccountStatus;
  primary: boolean;
  nameMismatch: boolean;
  proof: string;
  reason?: string | undefined;
  attachment?: Attachment;
  shopId?: string;
};
export type Mutation = {
  id: string;
  entityKey?: EntityKey;
  entityBankSnapshot?: { bank: string; number: string; name: string };
  type: "Penjualan" | "Penarikan" | "Penarikan dikembalikan" | "Refund";
  amount: number;
  note: string;
  accountId?: string;
  at?: string;
  reference?: string;
  shopId?: string;
};
export type ReturnCase = {
  id: string;
  orderId: string;
  reason: string;
  evidence: string;
  status: ReturnStatus;
  decision?: string;
  refund?: number;
  returnShippingPayer?: ReturnShippingPayer;
  uncut?: boolean;
  requestedAt?: string;
  tracking?: string;
  attachment?: Attachment;
};

export const SAMPLE_ORDERS: Order[] = [
  {
    id: "TB-1031",
    buyer: "Sari Wulandari",
    productId: "lampu",
    qty: 2,
    type: "online",
    status: "Belum bayar",
    courier: "JNE Reguler",
    tracking: "",
    paidAt: "",
    payDeadline: "2026-11-25",
  },
  {
    id: "TB-1030",
    buyer: "Yoga Saputra",
    productId: "las-200a",
    qty: 1,
    type: "preorder",
    status: "Diproses",
    courier: "SiCepat BEST",
    tracking: "",
    paidAt: "2026-11-20",
    poDays: 7,
  },
  {
    id: "TB-1029",
    buyer: "Rina Putri",
    productId: "bor-500w",
    qty: 1,
    type: "online",
    status: "Dibayar",
    courier: "JNE Reguler",
    tracking: "",
    paidAt: "2026-11-24",
    recipient: {
      name: "Rina Putri",
      phone: "081298765432",
      address: "Jl. Kenanga No. 12, Cempaka Putih, Jakarta Pusat 10510",
    },
  },
  {
    id: "TB-1028",
    buyer: "Andi Pratama",
    productId: "toolbox",
    qty: 2,
    type: "pickup",
    status: "Dibayar",
    courier: "Ambil di toko",
    tracking: "",
    paidAt: "2026-11-24",
  },
  {
    id: "TB-1027",
    buyer: "Lina Marlina",
    productId: "obeng-set",
    qty: 1,
    type: "online",
    status: "Diproses",
    courier: "SiCepat BEST",
    tracking: "",
    paidAt: "2026-11-23",
    recipient: {
      name: "Lina Marlina",
      phone: "085711223344",
      address: "Perum Griya Asri Blok C3, Sukajadi, Bandung 40162",
    },
  },
  {
    id: "TB-1026",
    buyer: "Dewi Lestari",
    productId: "headset",
    qty: 1,
    type: "online",
    status: "Dikirim",
    courier: "J&T Express",
    tracking: "JT0001026",
    paidAt: "2026-11-21",
  },
  {
    id: "TB-1025",
    buyer: "Budi Santoso",
    productId: "gerinda-4",
    qty: 1,
    type: "online",
    status: "Sampai",
    courier: "JNE Reguler",
    tracking: "JN0001025",
    paidAt: "2026-11-19",
  },
  {
    id: "TB-1023",
    buyer: "Fajar Nugroho",
    productId: "kipas",
    qty: 1,
    type: "online",
    status: "Pengembalian",
    courier: "JNE Reguler",
    tracking: "JN0001023",
    paidAt: "2026-11-15",
  },
  {
    id: "TB-1022",
    buyer: "Maya Sari",
    productId: "helm",
    qty: 1,
    type: "online",
    status: "Pengembalian",
    courier: "J&T Express",
    tracking: "JT0001022",
    paidAt: "2026-11-16",
  },
];
export const SAMPLE_RETURNS: ReturnCase[] = [
  {
    id: "RT-1001",
    orderId: "TB-1023",
    reason: "Tidak sesuai deskripsi",
    evidence: "unboxing-kipas.mp4",
    status: "Sengketa",
    uncut: true,
  },
  {
    id: "RT-1002",
    orderId: "TB-1022",
    reason: "Rusak/cacat",
    evidence: "unboxing-helm.mp4",
    status: "Diajukan",
    uncut: true,
  },
];
export const SAMPLE_SHOPS: Shop[] = [
  {
    id: "teknik-jaya",
    name: "Teknik Jaya",
    owner: "Adi Wijaya",
    email: "adi@example.com",
    city: "Surabaya",
    status: "Aktif",
    description: "Perkakas andalan untuk rumah dan tempat kerja.",
    businessType: "Perorangan",
    legalName: "Adi Wijaya",
    npwp: "091234567801000",
    documents: ["KTP pemilik", "NPWP"],
    profileComplete: true,
    midtransSubId: "SUB-TJ-001",
    verifiedBy: "Admin Tabyte",
    pickupAddress: "Alamat contoh · Jl. Teknik No. 10, Surabaya",
    hours: "Senin–Sabtu · 09.00–17.00",
  },
  {
    id: "rumah-ceria",
    name: "Rumah Ceria",
    owner: "Nadia Putri",
    email: "nadia@example.com",
    city: "Bandung",
    status: "Menunggu verifikasi",
    description: "Pilihan kebutuhan rumah sehari-hari.",
    businessType: "Perusahaan",
    legalName: "PT Rumah Ceria Abadi",
    npwp: "021234567802000",
    documents: ["Akta pendirian", "NIB", "NPWP badan"],
    profileComplete: true,
    midtransSubId: "",
  },
  {
    id: "audio-kita",
    name: "Audio Kita",
    owner: "Reza Pratama",
    email: "reza@example.com",
    city: "Jakarta Selatan",
    status: "Menyiapkan toko",
    description: "Audio dan aksesori elektronik.",
    businessType: "Perorangan",
    legalName: "Reza Pratama",
    npwp: "",
    documents: ["KTP pemilik"],
    profileComplete: false,
    midtransSubId: "",
  },
];
export const SAMPLE_ACCOUNTS: Account[] = [
  {
    id: "AC-1001",
    shop: "Teknik Jaya",
    bank: "BCA",
    name: "Adi Wijaya",
    number: "•••• 4821",
    status: "Terverifikasi",
    primary: true,
    nameMismatch: false,
    proof: "buku-tabungan-bca.jpg",
  },
  {
    id: "AC-1002",
    shop: "Teknik Jaya",
    bank: "Mandiri",
    name: "Adi W.",
    number: "•••• 7730",
    status: "Menunggu verifikasi",
    primary: false,
    nameMismatch: true,
    proof: "mbanking-mandiri.png",
  },
];
export const SAMPLE_MUTATIONS: Mutation[] = [
  { id: "MT-1", type: "Penjualan", amount: 365000, note: "Pesanan selesai bulan ini" },
];
export const SAMPLE_VOUCHERS: Voucher[] = [
  {
    id: "VC-HEMAT10",
    shopId: DEFAULT_SHOP_ID,
    name: "Hemat 10% semua produk",
    code: "HEMAT10",
    kind: "persen",
    value: 10,
    maxDiscount: 50000,
    minSpend: 200000,
    scope: "semua",
    targetIds: [],
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    quota: 500,
    singleUse: false,
    onePerBuyer: true,
    showAtCheckout: true,
    active: true,
  },
  {
    id: "VC-ONGKIR",
    shopId: DEFAULT_SHOP_ID,
    name: "Potongan ongkir perkakas",
    code: "ONGKIR20",
    kind: "ongkir",
    value: 0,
    maxDiscount: 20000,
    minSpend: 100000,
    scope: "kategori",
    targetIds: ["perkakas", "listrik"],
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    quota: 200,
    singleUse: false,
    onePerBuyer: false,
    showAtCheckout: true,
    active: true,
  },
];
export const SAMPLE_CATALOG: CatalogItem[] = PRODUCTS.map((p) => ({ ...p, status: "Live" }));
/** Shipping is quoted by courier API from district + weight; never assumed. Buyer pays a Rp1.000 service fee. */
export const calculateCartQuote = (itemsTotal: number) => ({
  itemsTotal,
  serviceFee: SERVICE_FEE,
  shipping: null,
  grandTotal: null,
});
export const sellerSections = [
  { id: "", label: "Dashboard" },
  { id: "products", label: "Products" },
  { id: "warehouses", label: "Gudang" },
  { id: "orders", label: "Orders" },
  { id: "chat", label: "Chat" },
  { id: "decoration", label: "Dekorasi" },
  { id: "flash-sales", label: "Flash Sale" },
  { id: "collections", label: "Etalase" },
  { id: "vouchers", label: "Voucher" },
  { id: "customers", label: "Customers" },
  { id: "reports", label: "Laporan" },
  { id: "finance", label: "Saldo" },
  { id: "profile", label: "Store" },
  { id: "domain", label: "Domain" },
  { id: "business", label: "Info usaha" },
];
export const adminSections = [
  { id: "", label: "Ringkasan" },
  { id: "stores", label: "Toko" },
  { id: "verif", label: "Verifikasi usaha" },
  { id: "withdrawals", label: "Penarikan" },
  { id: "accounts", label: "Rekening penjual" },
  { id: "entities", label: "Dua rekening & pajak" },
  { id: "disputes", label: "Sengketa retur" },
  { id: "phone", label: "Pengajuan nomor HP" },
  { id: "audit", label: "Catatan aktivitas" },
];
/** Prototype courier quotes standing in for the shipping API (district + weight). */
export const COURIER_QUOTES = [
  { id: "jne-reg", label: "JNE Reguler", eta: "2–3 hari", perKg: 18000 },
  { id: "jnt-ez", label: "J&T Express EZ", eta: "2–3 hari", perKg: 17000 },
  { id: "sicepat-best", label: "SiCepat BEST", eta: "1 hari", perKg: 32000 },
];
export const DEFAULT_ITEM_WEIGHT_KG = 1;
