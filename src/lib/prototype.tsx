import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  COURIER_QUOTES,
  SAMPLE_ACCOUNTS,
  SAMPLE_CATALOG,
  SAMPLE_MUTATIONS,
  SAMPLE_ORDERS,
  SAMPLE_RETURNS,
  SAMPLE_SHOPS,
  SAMPLE_VOUCHERS,
  type Account,
  type CatalogItem,
  type Mutation,
  type Order,
  type ReturnCase,
  type Shop,
  type Withdrawal,
} from "./prototype-data";
import { effectiveCatalog, reviewBlocker } from "./storefront-settings";
import { coordinateError } from "./warehouses";
import { getProduct } from "./store-data";
import { PRODUCT_IMAGES } from "./store-presentation";
import { useBuyerAccounts } from "./buyer-accounts";
import { allocateProductStock, planWarehouses, type Warehouse } from "./warehouses";
import {
  allocatePayment,
  orderSettlement,
  PICKUP_WINDOW_DAYS,
  pickupDeadline,
  validateSalesEntities,
  productEntityAllowed,
  type SalesEntity,
  type DualEntityRequest,
} from "./workflow";
import {
  normalizeVoucherCode,
  quoteVoucher,
  validateVoucherInput,
  type Voucher,
  type VoucherLine,
} from "./vouchers";
import { containsPhone } from "./commerce";
import { catalogSchema } from "./product-import";
import {
  DEFAULT_SHOP_ID,
  isPickupOrder,
  belongsToShop,
  canRequestReturn,
  goLiveMissing,
  missingDocs,
  nextReturnStatus,
  nextStatus,
  orderDeadlineAction,
  preorderLate,
  profileMissing,
  returnResponseExpired,
  validateQuantity,
  validateRefund,
  validateReturnRequest,
  verificationMissing,
  validateWithdrawal,
  validateDocumentFile,
  canRequestExtension,
  canRequestCancellation,
  canAcceptInvitation,
  canAccessSellerCenter,
  canBuyerCheckout,
  buyerMatchesOrder,
  orderBuyerKey,
  phoneRevealBlocker,
  validatePhoneRevealInput,
  phoneDecisionBlocker,
  type OrderAction,
  type ReturnAction,
  type PhoneRevealRequest,
} from "./workflow";

export const orderSubtotal = (o: Order) =>
  (o.unitPrice ?? getProduct(o.productId)?.price ?? 0) * o.qty;
/** Goods value the buyer paid after the seller voucher: the Tabyte fee basis and the refund cap. */
export const orderGoodsPaid = (o: Order) =>
  Math.max(0, orderSubtotal(o) - (o.voucherDiscount ?? 0));
/** Seller payout for an order, optionally after a goods refund. */
export const orderEarning = (o: Order, refund = 0) =>
  orderSettlement({
    goods: orderSubtotal(o),
    sellerDiscount: o.voucherDiscount ?? 0,
    shippingDiscount: o.shippingDiscount ?? 0,
    refund,
    pickup: isPickupOrder(o) && !o.standardPlatformFee,
  }).net;
/** An invoice uses a voucher unless it was cancelled before payment. */
const redeems = (o: Order, voucherId: string) =>
  o.voucherId === voucherId && !(o.status === "Dibatalkan" && !o.paidAt);
/** Synchronous current-state reads make mutually exclusive actions safe even before React rerenders. */
function useCurrentState<T>(initial: T) {
  const [value, setValue] = useState(initial);
  const ref = useRef(value);
  const set = (next: SetStateAction<T>) => {
    ref.current = typeof next === "function" ? (next as (v: T) => T)(ref.current) : next;
    setValue(ref.current);
  };
  return [value, set, ref] as const;
}
function usePrototypeState() {
  const [catalog, setCatalog, catalogRef] = useCurrentState<CatalogItem[]>(SAMPLE_CATALOG);
  const [warehouses, setWarehouses, warehousesRef] = useCurrentState<Warehouse[]>(
    SAMPLE_SHOPS.map((s) => ({
      id: `WH-${s.id}`,
      shopId: s.id,
      name: "Gudang utama",
      address: s.pickupAddress ?? s.city,
      city: s.city,
      phone: s.whatsapp ?? "",
      active: true,
      primary: true,
      stocks: Object.fromEntries(
        SAMPLE_CATALOG.filter((p) => belongsToShop(p, s.id)).map((p) => [p.id, p.stock]),
      ),
    })),
  );
  const [orders, setOrders, ordersRef] = useCurrentState<Order[]>(SAMPLE_ORDERS);
  const [shops, setShops, shopsRef] = useCurrentState<Shop[]>(SAMPLE_SHOPS);
  const [withdrawals, setWithdrawals, withdrawalsRef] = useCurrentState<Withdrawal[]>([]);
  const [accounts, setAccounts, accountsRef] = useCurrentState<Account[]>(SAMPLE_ACCOUNTS);
  const [mutations, setMutations, mutationsRef] = useCurrentState<Mutation[]>(SAMPLE_MUTATIONS);
  const [returns, setReturns, returnsRef] = useCurrentState<ReturnCase[]>(SAMPLE_RETURNS);
  const [phoneRequests, setPhoneRequests, phoneRequestsRef] = useCurrentState<PhoneRevealRequest[]>(
    [],
  );
  const [entityRequests, setEntityRequests, entityRequestsRef] = useCurrentState<
    DualEntityRequest[]
  >([]);
  const [activeShopId, setActiveShopId] = useState(DEFAULT_SHOP_ID);
  const {
    buyer,
    setBuyer,
    signupBuyer: registerBuyer,
    loginBuyer,
    currentBuyer,
    addresses,
    saveBuyerAddress,
    deleteBuyerAddress,
    updateBuyerProfile,
    changeBuyerPassword,
    verifyBuyerOtp,
    resendBuyerOtp,
    cancelBuyerSignup,
    pendingBuyerPhone,
  } = useBuyerAccounts(activeShopId);
  const [collections, setCollections, collectionsRef] = useCurrentState<
    { id: string; shopId: string; name: string; productIds: string[] }[]
  >([]);
  const [vouchers, setVouchers, vouchersRef] = useCurrentState<Voucher[]>(SAMPLE_VOUCHERS);
  const [messages, setMessages] = useState<
    { id: string; shopId: string; buyerKey: string; text: string; from: "seller" | "buyer" }[]
  >([]);
  const [notificationItems, setNotificationItems] = useState<
    { id: string; shopId: string; text: string; at: string; read: boolean }[]
  >([]);
  const markNotificationsRead = (shopId: string) =>
    setNotificationItems((ns) => ns.map((n) => (n.shopId === shopId ? { ...n, read: true } : n)));
  const [notifications, setNotifications] = useState<string[]>([]);
  const [audit, setAudit] = useState([
    "Toko Rumah Ceria mengajukan verifikasi usaha",
    "Pesanan TB-1026 dikirim melalui J&T Express",
  ]);
  const [now, setNow] = useState<string | null>(null);
  const [wallTime, setWallTime] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setWallTime(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  const transitions = useRef(new Set<string>());
  const reminders = useRef(new Set<string>());
  const ids = useRef(1032);
  const attachments = useRef<string[]>([]);
  const log = (text: string) => setAudit((a) => [`${new Date().toISOString()} · ${text}`, ...a]);
  const notify = (text: string) => {
    setNotifications((n) => [text, ...n]);
    const order = ordersRef.current.find((o) => text.includes(o.id));
    const named = shopsRef.current.find(
      (s) => text.includes(s.name) || text.startsWith(s.id + ":"),
    );
    setNotificationItems((ns) => [
      {
        id: crypto.randomUUID(),
        shopId: order?.shopId ?? named?.id ?? activeShopId,
        text,
        at: new Date().toISOString(),
        read: false,
      },
      ...ns,
    ]);
  };
  const submitReview = (id: string, rating: number, text: string) => {
    const order = ordersRef.current.find((o) => o.id === id);
    const error = reviewBlocker(
      order,
      activeShopId,
      !!order && buyerMatchesOrder(currentBuyer(), order),
      rating,
      text,
    );
    if (error) return error;
    setOrders((os) =>
      os.map((o) => (o.id === id ? { ...o, review: { rating, text: text.trim() } } : o)),
    );
    log(`${id}: ulasan pembeli tersimpan`);
    notify(`${id}: ulasan produk baru`);
    return null;
  };
  const signupBuyer = async (input: Parameters<typeof registerBuyer>[0]) => {
    const error = await registerBuyer(input);
    if (!error) log("Pembeli: persetujuan privasi tercatat untuk akun simulasi");
    return error;
  };
  const upload = (file: File) => {
    const url = URL.createObjectURL(file);
    attachments.current.push(url);
    return { name: file.name, url, type: file.type };
  };
  useEffect(() => () => attachments.current.forEach((url) => URL.revokeObjectURL(url)), []);
  const clock = () => now ?? new Date().toISOString();
  const mutate = (m: Omit<Mutation, "id">) =>
    setMutations((ms) => [{ ...m, id: `MT-${Date.now()}-${ms.length}` }, ...ms]);
  const refundBuyer = (o: Order, amount: number) => {
    setOrders((os) =>
      os.map((x) =>
        x.id === o.id
          ? {
              ...x,
              refundPayment: {
                amount,
                method: o.paymentMethod ?? "qris",
                requestedAt: clock(),
                status: "Simulasi refund",
              },
            }
          : x,
      ),
    );
  };
  const sendMessage = (buyerKey: string, text: string, from: "seller" | "buyer") => {
    if (!text.trim() || text.length > 2000) return "Isi pesan maksimal 2.000 karakter.";
    if (containsPhone(text)) return "Pesan tidak terkirim: berbagi nomor telepon tidak diizinkan.";
    if (
      from === "buyer" &&
      (!buyer || buyerKey !== orderBuyerKey({ buyer: buyer.name, buyerPhone: buyer.phone }))
    )
      return "Masuk ke akun pembeli terlebih dahulu.";
    if (
      !ordersRef.current.some(
        (o) => belongsToShop(o, activeShopId) && orderBuyerKey(o) === buyerKey,
      )
    )
      return "Percakapan tidak tersedia.";
    setMessages((ms) => [
      ...ms,
      { id: crypto.randomUUID(), shopId: activeShopId, buyerKey, text: text.trim(), from },
    ]);
    return null;
  };
  const shop = shops.find((s) => s.id === activeShopId);
  const myCatalog = effectiveCatalog(
    catalog.filter((p) => belongsToShop(p, activeShopId)),
    shop,
    now ? Date.parse(now) : (wallTime ?? 0),
  );
  const myOrders = orders.filter((o) => belongsToShop(o, activeShopId));
  const myMutations = mutations.filter((m) => belongsToShop(m, activeShopId));
  const myWithdrawals = withdrawals.filter((w) =>
    w.shopId ? w.shopId === activeShopId : w.shop === shop?.name,
  );
  const myAccounts = accounts.filter((a) =>
    a.shopId ? a.shopId === activeShopId : a.shop === shop?.name,
  );
  const held = myOrders
    .filter(
      (o) =>
        !o.credited &&
        [
          "Dibayar",
          "Diproses",
          "Siap diambil",
          "Dikirim",
          "Sampai",
          "Terkirim",
          "Pengembalian",
        ].includes(o.status),
    )
    .reduce((a, o) => a + orderEarning(o), 0);
  const locked = myWithdrawals
    .filter((w) => w.status === "Diajukan")
    .reduce((a, w) => a + w.amount, 0);
  const available = myMutations.reduce((a, m) => a + m.amount, 0) - locked;
  const goLiveFor = (s: Shop) =>
    goLiveMissing({
      profileComplete: s.setupRequired ? profileMissing(s).length === 0 : s.profileComplete,
      status: missingDocs(s.businessType, s.documents).length ? "Perlu revisi" : s.status,
      midtransSubId: s.midtransSubId,
      hasVerifiedAccount: accounts.some(
        (a) => (a.shopId ? a.shopId === s.id : a.shop === s.name) && a.status === "Terverifikasi",
      ),
      liveProductsWithPhoto: catalog.filter(
        (p) => belongsToShop(p, s.id) && p.status === "Live" && !!(p.photo || PRODUCT_IMAGES[p.id]),
      ).length,
    });
  const storefrontLive = !!shop && shop.status === "Aktif" && goLiveFor(shop).length === 0;
  useEffect(() => {
    const missing = shops.filter((s) => !warehouses.some((w) => w.shopId === s.id));
    if (missing.length)
      setWarehouses((ws) => [
        ...ws,
        ...missing.map((s) => ({
          id: `WH-${s.id}`,
          shopId: s.id,
          name: "Gudang utama",
          address: s.pickupAddress ?? s.city,
          city: s.city,
          phone: s.whatsapp ?? "",
          active: true,
          primary: true,
          stocks: {},
        })),
      ]);
  }, [shops, warehouses]);
  // Automatic go-live only after explicit business approval; never reopen a suspended store.
  useEffect(() => {
    const ready = shops.filter((s) => s.status === "Terverifikasi" && goLiveFor(s).length === 0);
    if (!ready.length) return;
    setShops((ss) =>
      ss.map((s) => (ready.some((r) => r.id === s.id) ? { ...s, status: "Aktif" } : s)),
    );
    ready.forEach((s) => {
      log(`${s.name}: otomatis Aktif setelah checklist lengkap · Sistem`);
      notify(`${s.name}: toko aktif dan terverifikasi`);
    });
  }, [shops, accounts, catalog]);

  const advanceOrder = (id: string, action: OrderAction, extra: Partial<Order> = {}) => {
    const o = ordersRef.current.find((x) => x.id === id);
    if (!o) return false;
    const time = clock();
    if (
      action !== "bayar" &&
      action !== "batal-pembeli" &&
      action !== "lewat-batas-bayar" &&
      !o.paidAt
    )
      return false;
    if (action === "tolak" && !extra.reason?.trim()) return false;
    if (action === "kirim" && (isPickupOrder(o) || !extra.tracking?.trim())) return false;
    if (action === "siap-diambil" && (!isPickupOrder(o) || (o.managed && o.status !== "Diproses")))
      return false;
    if (
      action === "siap-diambil" &&
      o.managed &&
      o.invoiceId &&
      ordersRef.current.some(
        (x) => x.invoiceId === o.invoiceId && !["Diproses", "Siap diambil"].includes(x.status),
      )
    )
      return false;
    if (
      action === "serahkan" &&
      o.pickupReadyAt &&
      Date.parse(time) >= Date.parse(pickupDeadline(o.pickupReadyAt))
    )
      return false;
    if (action === "tolak" && o.type === "online" && o.status === "Diproses" && !o.cancelRequested)
      return false;
    if (action === "bayar" && o.payDeadline && Date.parse(time) >= Date.parse(o.payDeadline))
      return false;
    if (action === "ajukan-retur") return false; // Evidence-bearing requestReturn is the sole return entry.
    if (action === "serahkan" && (!o.pickupCode || extra.pickupCode !== o.pickupCode)) return false;
    if (action === "batal-pembeli" && o.status === "Diproses" && !preorderLate(o, time))
      return false;
    if (action.startsWith("lewat-") && orderDeadlineAction(o, time) !== action) return false;
    const to = nextStatus(o.type, o.status, action);
    if (!to) return false;
    const key = `order:${o.id}:${o.status}`;
    if (transitions.current.has(key)) return false;
    transitions.current.add(key);
    if (
      to === "Selesai" &&
      (o.complaint ||
        returnsRef.current.some(
          (r) => r.orderId === o.id && !["Direfund", "Ditolak"].includes(r.status),
        ))
    )
      return false;
    const credit = to === "Selesai" && !o.credited;
    const timestamps: Partial<Order> =
      action === "bayar"
        ? { paidAt: time }
        : action === "tandai-sampai"
          ? { arrivedAt: time }
          : action === "siap-diambil"
            ? {
                pickupReadyAt: time,
                pickupCode:
                  extra.pickupCode ?? `PU-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
                receiptDelivery: { whatsapp: "Belum terhubung", email: "Belum terhubung" },
              }
            : action === "serahkan"
              ? { pickupCollectedAt: time }
              : {};
    setOrders((os) =>
      os.map((x) =>
        x.id === id
          ? {
              ...x,
              ...extra,
              ...timestamps,
              status: to,
              history: [...(x.history ?? []), { status: to, at: time }],
              credited: x.credited || credit,
              ...(to === "Dibatalkan" ? { reservation: false } : {}),
              ...(action === "lewat-batas-pickup"
                ? { reason: "Tidak diambil dalam 7 hari sejak Siap diambil" }
                : {}),
            }
          : x,
      ),
    );
    if (credit)
      mutate({
        shopId: o.shopId ?? DEFAULT_SHOP_ID,
        type: "Penjualan",
        ...(o.entitySnapshot
          ? {
              entityKey: o.entitySnapshot.key,
              entityBankSnapshot: {
                bank: o.entitySnapshot.bank,
                number: o.entitySnapshot.accountNumber,
                name: o.entitySnapshot.accountName,
              },
            }
          : {}),
        amount: orderEarning(o),
        note: `${o.id}${isPickupOrder(o) && !o.standardPlatformFee ? " · pickup historis tanpa fee" : o.voucherId ? ` · (subtotal − voucher ${o.voucherCode}) − fee 5%` : " · subtotal − fee 5%"}`,
      });
    if (to === "Dibatalkan") {
      if (o.reservation && o.warehouseId)
        setWarehouses((ws) =>
          ws.map((w) =>
            w.id === o.warehouseId
              ? {
                  ...w,
                  stocks: { ...w.stocks, [o.productId]: (w.stocks[o.productId] ?? 0) + o.qty },
                }
              : w,
          ),
        );
      if (o.reservation)
        setCatalog((cs) =>
          cs.map((p) => (p.id === o.productId ? { ...p, stock: p.stock + o.qty } : p)),
        );
      if (o.paidAt) {
        const refund = o.totalPaid ?? orderSubtotal(o);
        refundBuyer(o, refund);
        notify(`${o.id}: refund penuh ${refund} melalui metode pembayaran asal (simulasi)`);
      }
    }
    if (action === "bayar" && o.invoiceId)
      ordersRef.current
        .filter((x) => x.invoiceId === o.invoiceId && x.id !== o.id && x.status === "Belum bayar")
        .forEach((x) => advanceOrder(x.id, "bayar"));
    if (action === "bayar") notify(`${o.id}: pembayaran diterima · pesanan baru untuk seller`);
    if (to === "Siap diambil")
      notify(
        `${o.id}: siap diambil · kode ${timestamps.pickupCode} · batas ${PICKUP_WINDOW_DAYS} hari · WA/email belum terhubung`,
      );
    if (["terima", "kirim", "tandai-sampai"].includes(action) && o.shipmentId)
      ordersRef.current
        .filter((x) => x.shipmentId === o.shipmentId && x.id !== o.id && x.status === o.status)
        .forEach((x) => advanceOrder(x.id, action, extra));
    if ((action === "siap-diambil" || action === "serahkan") && o.invoiceId && o.managed)
      ordersRef.current
        .filter((x) => x.invoiceId === o.invoiceId && x.id !== o.id && x.status === o.status)
        .forEach((x) =>
          advanceOrder(x.id, action, { pickupCode: timestamps.pickupCode ?? o.pickupCode ?? "" }),
        );
    if (to === "Dikirim") notify(`${o.id}: dikirim · resi ${extra.tracking}`);
    log(`Pesanan ${id}: ${o.status} → ${to}${extra.reason ? ` (${extra.reason})` : ""}`);
    return true;
  };
  const requestReturn = (id: string, i: { reason: string; video: File; uncut: boolean }) => {
    const o = ordersRef.current.find((x) => x.id === id);
    if (!o || !canRequestReturn(o, clock()) || returnsRef.current.some((r) => r.orderId === id))
      return "Retur hanya untuk pesanan dibayar yang Terkirim, maksimal 3 hari.";
    const err = validateReturnRequest({
      reason: i.reason,
      videoName: i.video.name,
      uncutConfirmed: i.uncut,
    });
    if (err) return err;
    if (!i.video.size) return "Video tidak boleh kosong.";
    const key = `return-request:${id}`;
    if (transitions.current.has(key)) return "Retur sudah diajukan.";
    transitions.current.add(key);
    const r: ReturnCase = {
      id: `RT-${Date.now()}`,
      orderId: id,
      reason: i.reason,
      evidence: i.video.name,
      attachment: upload(i.video),
      status: "Diajukan",
      uncut: true,
      requestedAt: clock(),
    };
    setReturns((rs) => [...rs, r]);
    setOrders((os) =>
      os.map((x) => (x.id === id ? { ...x, status: "Pengembalian", complaint: true } : x)),
    );
    log(`${r.id}: retur diajukan · dana ditahan`);
    notify(`${id}: seller menerima pengajuan retur`);
    return null;
  };
  const advanceReturn = (id: string, action: ReturnAction, extra: Partial<ReturnCase> = {}) => {
    const r = returnsRef.current.find((x) => x.id === id);
    if (!r) return false;
    const to = nextReturnStatus(r.status, action);
    if (!to) return false;
    const o = ordersRef.current.find((x) => x.id === r.orderId);
    if (!o || !o.paidAt || o.status !== "Pengembalian") return false;
    if ((action === "tolak" || action === "putuskan-tolak") && !extra.decision?.trim())
      return false;
    if (action === "kirim-balik" && !extra.tracking?.trim()) return false;
    if (action === "setujui" && !extra.returnShippingPayer) return false;
    const sub = orderGoodsPaid(o);
    const refund = extra.refund ?? r.refund ?? sub;
    if (to === "Direfund" && validateRefund(refund, sub, extra.decision ?? r.decision ?? ""))
      return false;
    const key = `return:${r.id}:${r.status}`;
    if (transitions.current.has(key)) return false;
    transitions.current.add(key);
    setReturns((rs) =>
      rs.map((x) =>
        x.id === id ? { ...x, ...extra, status: to, ...(to === "Direfund" ? { refund } : {}) } : x,
      ),
    );
    if (to === "Direfund") {
      const keep = orderEarning(o, refund);
      const deduction = orderEarning(o) - keep;
      refundBuyer(o, refund);
      if (o.credited)
        mutate({
          shopId: o.shopId ?? DEFAULT_SHOP_ID,
          type: "Refund",
          amount: -deduction,
          note: `${o.id} · fee dibebaskan pada nilai refund`,
        });
      else if (keep > 0)
        mutate({
          shopId: o.shopId ?? DEFAULT_SHOP_ID,
          type: "Penjualan",
          amount: keep,
          note: `${o.id} · sisa setelah refund sebagian`,
        });
      setOrders((os) =>
        os.map((x) =>
          x.id === o.id
            ? { ...x, status: refund >= sub ? "Dibatalkan" : "Selesai", credited: true }
            : x,
        ),
      );
      notify(`${o.id}: refund ${refund} melalui metode pembayaran asal (simulasi)`);
    }
    if (to === "Ditolak" && !o.credited) {
      setOrders((os) =>
        os.map((x) => (x.id === o.id ? { ...x, status: "Selesai", credited: true } : x)),
      );
      mutate({
        shopId: o.shopId ?? DEFAULT_SHOP_ID,
        type: "Penjualan",
        ...(o.entitySnapshot
          ? {
              entityKey: o.entitySnapshot.key,
              entityBankSnapshot: {
                bank: o.entitySnapshot.bank,
                number: o.entitySnapshot.accountNumber,
                name: o.entitySnapshot.accountName,
              },
            }
          : {}),
        amount: orderEarning(o),
        note: `${o.id} · retur ditolak`,
      });
    }
    log(`Retur ${id}: ${r.status} → ${to} · ${extra.decision ?? ""}`);
    notify(`${id}: ${to}`);
    return true;
  };
  const myWarehouses = warehouses.filter((w) => w.shopId === activeShopId);
  const planShipping = (
    lines: { productId: string; qty: number; weightKg: number; index: number }[],
  ) => planWarehouses(warehousesRef.current, activeShopId, lines);
  const saveWarehouse = (input: Warehouse) => {
    if (input.latitude !== undefined || input.longitude !== undefined) {
      const error = coordinateError(input.latitude ?? NaN, input.longitude ?? NaN);
      if (error) return error;
    }
    if (
      input.shopId !== activeShopId ||
      !input.name.trim() ||
      !input.address.trim() ||
      !input.city.trim() ||
      !/^\d{9,14}$/.test(input.phone.replace(/\D/g, ""))
    )
      return "Lengkapi nama, alamat, kota, dan telepon gudang.";
    if (input.primary && !input.active) return "Gudang utama harus aktif.";
    if (Object.values(input.stocks).some((n) => !Number.isInteger(n) || n < 0))
      return "Stok harus bilangan bulat minimal 0.";
    const current = warehousesRef.current.find((w) => w.id === input.id);
    if (current && current.shopId !== activeShopId) return "Gudang bukan milik toko ini.";
    if (
      current &&
      ordersRef.current.some(
        (o) =>
          o.warehouseId === input.id &&
          o.reservation &&
          !["Selesai", "Dibatalkan"].includes(o.status),
      )
    )
      return "Gudang memiliki pesanan aktif; selesaikan sebelum mengubah gudang/stok.";
    const mine = warehousesRef.current.filter((w) => w.shopId === activeShopId);
    if (
      current?.primary &&
      !input.primary &&
      !mine.some((w) => w.id !== input.id && w.primary && w.active)
    )
      return "Tetapkan gudang utama lain dahulu.";
    const next = {
      ...input,
      primary: input.primary || mine.length === 0,
      stocks: Object.fromEntries(
        Object.entries(input.stocks).filter(([id]) =>
          catalogRef.current.some((p) => p.id === id && belongsToShop(p, activeShopId)),
        ),
      ),
    };
    setWarehouses((ws) => {
      const rows = current ? ws.map((w) => (w.id === next.id ? next : w)) : [...ws, next];
      return rows.map((w) =>
        w.shopId === activeShopId && next.primary ? { ...w, primary: w.id === next.id } : w,
      );
    });
    setCatalog((cs) =>
      cs.map((p) =>
        belongsToShop(p, activeShopId)
          ? {
              ...p,
              stock: warehousesRef.current
                .filter((w) => w.shopId === activeShopId && w.active)
                .reduce((n, w) => n + (w.stocks[p.id] ?? 0), 0),
            }
          : p,
      ),
    );
    return null;
  };
  const myVouchers = vouchers.filter((v) => v.shopId === activeShopId);
  const voucherUsage = (voucherId: string, buyerKey = "") => {
    const used = ordersRef.current.filter((o) => redeems(o, voucherId));
    const invoices = (rows: Order[]) => new Set(rows.map((o) => o.invoiceId ?? o.id)).size;
    return {
      total: invoices(used),
      byBuyer: buyerKey ? invoices(used.filter((o) => orderBuyerKey(o) === buyerKey)) : 0,
    };
  };
  const saveVoucher = (input: Voucher) => {
    if (input.shopId !== activeShopId) return "Voucher harus milik toko ini.";
    const current = vouchersRef.current.find((v) => v.id === input.id);
    if (current && current.shopId !== activeShopId) return "Voucher bukan milik toko ini.";
    const next: Voucher = {
      ...input,
      name: input.name.trim(),
      code: normalizeVoucherCode(input.code),
      showAtCheckout: input.singleUse ? false : input.showAtCheckout,
      targetIds: input.scope === "semua" ? [] : input.targetIds,
    };
    const error = validateVoucherInput(
      next,
      vouchersRef.current
        .filter((v) => v.shopId === activeShopId && v.id !== next.id)
        .map((v) => v.code),
    );
    if (error) return error;
    if (current && voucherUsage(current.id).total > next.quota)
      return "Kuota tidak boleh lebih kecil dari voucher yang sudah dipakai.";
    setVouchers((vs) => (current ? vs.map((v) => (v.id === next.id ? next : v)) : [next, ...vs]));
    log(`Voucher ${next.code} ${current ? "diperbarui" : "dibuat"}`);
    return null;
  };
  const setVoucherActive = (id: string, active: boolean) =>
    setVouchers((vs) =>
      vs.map((v) => (v.id === id && v.shopId === activeShopId ? { ...v, active } : v)),
    );
  const voucherLines = (lines: { productId: string; qty: number; unitPrice: number }[]) =>
    lines.map((l): VoucherLine => ({
      productId: l.productId,
      category: catalogRef.current.find((p) => p.id === l.productId)?.category ?? "",
      collectionIds: collectionsRef.current
        .filter((c) => c.shopId === activeShopId && c.productIds.includes(l.productId))
        .map((c) => c.id),
      goods: l.unitPrice * l.qty,
    }));
  /** Same quote for the checkout preview and for order creation. */
  const quoteShopVoucher = (
    code: string,
    lines: { productId: string; qty: number; unitPrice: number }[],
    shipping: number,
    buyerKey: string,
  ) => {
    const v = vouchersRef.current.find(
      (x) => x.shopId === activeShopId && x.code === normalizeVoucherCode(code),
    );
    if (!v) return { voucher: null, quote: { error: "Kode voucher tidak ditemukan di toko ini." } };
    return {
      voucher: v,
      quote: quoteVoucher(v, {
        lines: voucherLines(lines),
        shipping,
        today: clock().slice(0, 10),
        usage: voucherUsage(v.id, buyerKey),
      }),
    };
  };
  const placeOrders = (
    items: Omit<Order, "id" | "status" | "tracking" | "paidAt">[],
    voucherCode = "",
  ) => {
    const account = currentBuyer();
    if (
      !canBuyerCheckout(account) ||
      !storefrontLive ||
      !items.length ||
      items.some(
        (i) =>
          (isPickupOrder(i) &&
            !shopsRef.current.find((s) => s.id === activeShopId)?.pickupAddress?.trim()) ||
          !buyerMatchesOrder(account, i) ||
          !i.buyer.trim() ||
          !Number.isFinite(i.totalPaid ?? 0) ||
          (i.totalPaid ?? 0) < 0,
      )
    )
      return null;
    if (items.some((i) => isPickupOrder(i) !== isPickupOrder(items[0] ?? i))) return null;
    for (const item of items) {
      const p = catalogRef.current.find(
        (p) => p.id === item.productId && belongsToShop(p, activeShopId),
      );
      const qty = items
        .filter((i) => i.productId === item.productId)
        .reduce((n, i) => n + i.qty, 0);
      if (!p || validateQuantity(p, qty) || !item.variant || !p.variants.includes(item.variant))
        return null;
    }
    const pending = ordersRef.current.some(
      (o) =>
        o.managed &&
        o.status === "Belum bayar" &&
        belongsToShop(o, activeShopId) &&
        items.some((i) => orderBuyerKey(i) === orderBuyerKey(o)),
    );
    if (pending) return null;
    const liveCatalog = effectiveCatalog(
      catalogRef.current.filter((p) => belongsToShop(p, activeShopId)),
      shopsRef.current.find((s) => s.id === activeShopId),
      Date.parse(clock()),
    );
    if (
      items.some(
        (o) =>
          o.unitPrice !== undefined &&
          o.unitPrice !== liveCatalog.find((p) => p.id === o.productId)?.price,
      )
    )
      return null;
    const plan = planShipping(
      items.map((o, index) => ({
        index,
        productId: o.productId,
        qty: o.qty,
        weightKg: catalogRef.current.find((p) => p.id === o.productId)?.weightKg ?? 1,
      })),
    );
    if (plan.error) return null;
    const invoiceId = `INV-${ids.current}`;
    const currentShop = shopsRef.current.find((s) => s.id === activeShopId);
    const primaryBank = accountsRef.current.find(
      (a) => (a.shopId ? a.shopId === activeShopId : a.shop === currentShop?.name) && a.primary,
    );
    const defaultEntity: SalesEntity = {
      key: "A",
      legalName: currentShop?.legalName ?? currentShop?.name ?? "",
      npwp: currentShop?.npwp ?? "",
      address: currentShop?.legalAddress ?? "",
      bank: primaryBank?.bank ?? "",
      accountNumber: primaryBank?.number ?? "",
      accountName: primaryBank?.name ?? "",
    };
    const parts = plan.parcels.flatMap((parcel, parcelIndex) =>
      parcel.lines.flatMap((line) => {
        const o = items[line.index];
        return o
          ? [
              {
                ...o,
                courier: isPickupOrder(o)
                  ? "Ambil di Toko"
                  : (o.parcelCouriers?.[parcel.warehouse.id] ?? o.courier),
                shippingCost:
                  (isPickupOrder(o) ? 0 : parcel.weightKg) *
                  (COURIER_QUOTES.find(
                    (c) => c.label === (o.parcelCouriers?.[parcel.warehouse.id] ?? o.courier),
                  )?.perKg ?? 0),
                qty: line.qty,
                warehouseId: parcel.warehouse.id,
                warehouseName: parcel.warehouse.name,
                originAddress: parcel.warehouse.address,
                parcelWeightKg: parcel.weightKg,
                shipmentId: `${invoiceId}-P${parcelIndex + 1}`,
                invoiceId,
              },
            ]
          : [];
      }),
    );
    const priced = parts.map((o) => ({
      productId: o.productId,
      qty: o.qty,
      unitPrice: o.unitPrice ?? catalogRef.current.find((p) => p.id === o.productId)?.price ?? 0,
    }));
    const goods = priced.reduce((n, l) => n + l.unitPrice * l.qty, 0);
    const shippingTotal = Array.from(
      new Map(parts.map((o) => [o.shipmentId, o.shippingCost ?? 0])).values(),
    ).reduce((n, c) => n + c, 0);
    const code = voucherCode.trim();
    const buyerKey = items[0] ? orderBuyerKey(items[0]) : "";
    const applied = code ? quoteShopVoucher(code, priced, shippingTotal, buyerKey) : null;
    if (applied && (applied.quote.error !== null || !applied.voucher)) return null;
    const quote = applied?.quote.error === null ? applied.quote : null;
    const paid = items.reduce((n, o) => n + (o.totalPaid ?? 0), 0);
    if (paid < goods - (quote?.productDiscount ?? 0)) return null;
    const amounts = allocatePayment(
      paid,
      priced.map((l, index) =>
        Math.max(1, l.unitPrice * l.qty - (quote?.lineDiscounts[index] ?? 0)),
      ),
    );
    const voucherFields = (index: number) =>
      applied?.voucher && quote
        ? {
            voucherId: applied.voucher.id,
            voucherCode: applied.voucher.code,
            voucherDiscount: quote.lineDiscounts[index] ?? 0,
            shippingDiscount: quote.lineShippingDiscounts[index] ?? 0,
          }
        : {};
    const created = parts.map((o, index) => ({
      ...o,
      ...voucherFields(index),
      productName: catalogRef.current.find((p) => p.id === o.productId)?.name ?? o.productId,
      entitySnapshot: {
        ...(currentShop?.dualEntityEnabled
          ? (currentShop.salesEntities?.find(
              (e) =>
                e.key === (catalogRef.current.find((p) => p.id === o.productId)?.entityKey ?? "A"),
            ) ?? defaultEntity)
          : defaultEntity),
      },
      standardPlatformFee: true,
      ...(isPickupOrder(o) ? { pickupAddress: currentShop?.pickupAddress ?? "" } : {}),
      totalPaid: amounts[index] ?? 0,
      shopId: activeShopId,
      id: `TB-${ids.current++}`,
      status: "Belum bayar" as const,
      tracking: "",
      paidAt: "",
      managed: true,
      reservation: true,
      history: [{ status: "Belum bayar" as const, at: clock() }],
    }));
    setWarehouses((ws) =>
      ws.map((w) => ({
        ...w,
        stocks: Object.fromEntries(
          Object.entries(w.stocks).map(([id, qty]) => [
            id,
            qty -
              created
                .filter((o) => o.warehouseId === w.id && o.productId === id)
                .reduce((n, o) => n + o.qty, 0),
          ]),
        ),
      })),
    );
    setOrders((os) => [...created, ...os]);
    setCatalog((cs) =>
      cs.map((p) => ({
        ...p,
        stock: p.stock - created.filter((o) => o.productId === p.id).reduce((n, o) => n + o.qty, 0),
      })),
    );
    created.forEach((o) => log(`${o.id}: dibuat · stok direservasi · batas pembayaran simulasi`));
    if (applied?.voucher) log(`${invoiceId}: voucher ${applied.voucher.code} dipakai`);
    return created.map((o) => o.id);
  };

  /** `allocation` carries the product form's per-warehouse stock; imports without it use the primary warehouse. */
  const saveCatalogItems = (
    input: CatalogItem[],
    replaceId?: string,
    allocation?: Record<string, number>,
  ) => {
    const currentShop = shopsRef.current.find((s) => s.id === activeShopId);
    if (!currentShop || !canAccessSellerCenter(currentShop))
      return "Terima undangan sebelum mengelola produk.";
    if (!input.length || input.some((p) => p.shopId !== activeShopId))
      return "Produk harus berasal dari toko ini.";
    let items = input;
    let allocated: Warehouse[] | null = null;
    if (allocation) {
      const only = input[0];
      if (!only || input.length !== 1) return "Alokasi stok hanya untuk satu produk.";
      const locked = ordersRef.current
        .filter(
          (o) =>
            o.productId === only.id &&
            o.reservation &&
            o.warehouseId &&
            !["Selesai", "Dibatalkan"].includes(o.status),
        )
        .map((o) => o.warehouseId ?? "");
      const plan = allocateProductStock(
        warehousesRef.current,
        activeShopId,
        only.id,
        allocation,
        replaceId ? locked : [],
      );
      if (plan.error) return plan.error;
      items = [{ ...only, stock: plan.total }];
      allocated = plan.warehouses;
    }
    for (const p of items) {
      if (!productEntityAllowed(p.entityKey, currentShop.dualEntityEnabled === true))
        return "Entitas B hanya tersedia setelah persetujuan Webmaster.";
      const result = catalogSchema.safeParse({
        ...p,
        photo: p.photos?.[0] || p.photo || PRODUCT_IMAGES[p.id] || "",
        photos: p.photos ?? [],
        weightKg: p.weightKg ?? 1,
        minBuy: p.minBuy ?? 1,
        maxBuy: p.maxBuy ?? 100,
        poDays: p.poDays ?? 0,
      });
      if (!result.success) return result.error.issues[0]?.message ?? "Produk tidak valid.";
    }
    if (
      replaceId &&
      (items.length !== 1 ||
        !catalogRef.current.some((p) => p.id === replaceId && belongsToShop(p, activeShopId)))
    )
      return "Produk tidak ditemukan di toko ini.";
    if (
      !replaceId &&
      (new Set(items.map((p) => p.id)).size !== items.length ||
        items.some((p) => catalogRef.current.some((c) => c.id === p.id)))
    )
      return "Produk sudah diimpor.";
    const primary = warehousesRef.current.find((w) => w.shopId === activeShopId && w.primary);
    if (allocated) {
      setWarehouses(allocated);
    } else if (replaceId) {
      const old = catalogRef.current.find((p) => p.id === replaceId);
      if (old && items[0]?.stock !== old.stock) return "Ubah stok per lokasi melalui menu Gudang.";
    } else {
      if (!primary) return "Tambahkan gudang utama sebelum mengimpor produk.";
      setWarehouses((ws) =>
        ws.map((w) =>
          w.id === primary.id
            ? {
                ...w,
                stocks: { ...w.stocks, ...Object.fromEntries(items.map((p) => [p.id, p.stock])) },
              }
            : w,
        ),
      );
    }
    setCatalog((cs) =>
      replaceId ? cs.map((p) => (p.id === replaceId ? (items[0] ?? p) : p)) : [...items, ...cs],
    );
    log(`${currentShop.name}: ${items.length} produk disimpan · Seller`);
    return null;
  };

  const requestPhoneReveal = (orderId: string, reason: string, note: string) => {
    const o = ordersRef.current.find((x) => x.id === orderId);
    if (!o) return "Pesanan tidak ditemukan.";
    const blocked =
      phoneRevealBlocker(o, phoneRequestsRef.current, activeShopId) ??
      validatePhoneRevealInput(reason, note);
    if (blocked) return blocked;
    const id = `HP-${Date.now()}-${phoneRequestsRef.current.length + 1}`;
    setPhoneRequests((rs) => [
      {
        id,
        orderId,
        shopId: activeShopId,
        reason,
        note: note.trim(),
        status: "Menunggu",
        requestedAt: clock(),
      },
      ...rs,
    ]);
    log(`${o.id}: seller mengajukan buka nomor HP pembeli · ${reason}`);
    notify(`Webmaster: pengajuan buka nomor HP untuk ${o.id}`);
    return null;
  };
  const decidePhoneReveal = (id: string, approve: boolean, note: string) => {
    const r = phoneRequestsRef.current.find((x) => x.id === id);
    const o = r && ordersRef.current.find((x) => x.id === r.orderId);
    const blocked = phoneDecisionBlocker(r, approve, note, o);
    if (blocked || !r) return blocked ?? "Pengajuan tidak ditemukan.";
    setPhoneRequests((rs) =>
      rs.map((x) =>
        x.id === id
          ? {
              ...x,
              status: approve ? "Disetujui" : "Ditolak",
              decidedAt: clock(),
              ...(note.trim() ? { decisionNote: note.trim() } : {}),
            }
          : x,
      ),
    );
    log(`${r.orderId}: buka nomor HP ${approve ? "disetujui" : "ditolak"} · Webmaster`);
    notify(`${r.orderId}: pengajuan nomor HP ${approve ? "disetujui" : "ditolak"} Webmaster`);
    return null;
  };

  const requestDualEntity = (note: string) => {
    const s = shopsRef.current.find((s) => s.id === activeShopId);
    if (!s || s.dualEntityEnabled || !note.trim()) return "Isi alasan pengajuan untuk toko ini.";
    if (entityRequestsRef.current.some((r) => r.shopId === activeShopId && r.status === "Menunggu"))
      return "Pengajuan masih menunggu Webmaster.";
    setEntityRequests((rs) => [
      {
        id: crypto.randomUUID(),
        shopId: activeShopId,
        note: note.trim(),
        status: "Menunggu",
        requestedAt: clock(),
      },
      ...rs,
    ]);
    log(`${s.name}: mengajukan dua rekening & pajak ke Webmaster`);
    notify(`${s.name}: pengajuan dua rekening menunggu Webmaster`);
    return null;
  };
  const decideDualEntity = (
    id: string,
    approve: boolean,
    entities: SalesEntity[],
    note: string,
  ) => {
    const r = entityRequestsRef.current.find((r) => r.id === id);
    if (!r || r.status !== "Menunggu") return "Pengajuan sudah diputuskan atau tidak ditemukan.";
    if (!shopsRef.current.some((s) => s.id === r.shopId)) return "Toko tidak ditemukan.";
    const error = approve
      ? validateSalesEntities(entities)
      : !note.trim()
        ? "Alasan penolakan wajib."
        : null;
    if (error) return error;
    setEntityRequests((rs) =>
      rs.map((x) =>
        x.id === id
          ? {
              ...x,
              status: approve ? "Disetujui" : "Ditolak",
              decidedAt: clock(),
              decisionNote: note.trim(),
            }
          : x,
      ),
    );
    if (approve)
      setShops((ss) =>
        ss.map((s) =>
          s.id === r.shopId
            ? { ...s, dualEntityEnabled: true, salesEntities: entities.map((e) => ({ ...e })) }
            : s,
        ),
      );
    log(`${r.shopId}: dua rekening ${approve ? "dibuka" : "ditolak"} · Webmaster`);
    notify(`${r.shopId}: dua rekening ${approve ? "disetujui" : "ditolak"} Webmaster`);
    return null;
  };

  const acceptInvitation = (id: string, password: string, confirm: string) => {
    const s = shopsRef.current.find((s) => s.id === id);
    if (!s || !canAcceptInvitation(s) || password.length < 8 || password !== confirm) return false;
    setShops((ss) =>
      ss.map((s) =>
        s.id === id
          ? { ...s, status: "Menyiapkan toko", invitationAccepted: true, setupRequired: true }
          : s,
      ),
    );
    log(`${s.name}: undangan diterima · Seller`);
    notify(`${s.name}: mulai menyiapkan toko`);
    return true;
  };
  const requestCancellation = (id: string, reason: string) => {
    const o = ordersRef.current.find((o) => o.id === id);
    if (!o || !o.paidAt || !canRequestCancellation(o) || o.type !== "online" || !reason.trim())
      return false;
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, cancelRequested: reason.trim() } : o)));
    log(`${id}: pembeli meminta pembatalan, menunggu seller`);
    return true;
  };
  const denyCancellation = (id: string) => {
    const o = ordersRef.current.find((o) => o.id === id);
    if (!o || o.status !== "Diproses" || !o.cancelRequested) return false;
    setOrders((os) =>
      os.map((o) => {
        if (o.id !== id) return o;
        const { cancelRequested, ...rest } = o;
        return rest;
      }),
    );
    log(`${id}: seller menolak pembatalan; pesanan tetap Diproses`);
    notify(`${id}: pembatalan ditolak seller`);
    return true;
  };
  const requestExtension = (id: string, days: number) => {
    const o = ordersRef.current.find((o) => o.id === id);
    if (!o || !o.paidAt || !canRequestExtension(o, days)) return false;
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, extensionRequested: days } : o)));
    log(`${id}: perpanjangan ${days} hari diminta · menunggu pembeli`);
    notify(`${id}: permintaan perpanjangan Pre-Order`);
    return true;
  };
  const decideExtension = (id: string, accept: boolean) => {
    const o = ordersRef.current.find((o) => o.id === id);
    if (
      !o ||
      o.type !== "preorder" ||
      o.status !== "Diproses" ||
      !o.extensionRequested ||
      o.extensionUsed
    )
      return false;
    if (!accept)
      return advanceOrder(id, "tolak", { reason: "Pembeli menolak perpanjangan Pre-Order" });
    setOrders((os) =>
      os.map((x) =>
        x.id === id
          ? {
              ...x,
              poExtensionDays: o.extensionRequested ?? 0,
              extensionRequested: 0,
              extensionUsed: true,
            }
          : x,
      ),
    );
    log(`${id}: pembeli menyetujui perpanjangan Pre-Order`);
    return true;
  };
  const submitWithdrawal = (amount: number, accountId: string, confirmation: string) => {
    const s = shopsRef.current.find((s) => s.id === activeShopId);
    if (!s || !confirmation.trim()) return "Konfirmasi simulasi wajib diisi.";
    const mine = withdrawalsRef.current.filter((w) =>
      w.shopId ? w.shopId === activeShopId : w.shop === s.name,
    );
    const running = mine.some((w) => w.status === "Diajukan");
    const balance =
      mutationsRef.current
        .filter((m) => belongsToShop(m, activeShopId))
        .reduce((n, m) => n + m.amount, 0) -
      mine.filter((w) => w.status === "Diajukan").reduce((n, w) => n + w.amount, 0);
    const account = accountsRef.current.find(
      (a) => a.id === accountId && (a.shopId ? a.shopId === activeShopId : a.shop === s.name),
    );
    const error = validateWithdrawal({ amount, available: balance, account, hasRunning: running });
    if (error || !account) return error ?? "Rekening tidak tersedia.";
    const w: Withdrawal = {
      id: `WD-${ids.current++}`,
      shop: s.name,
      shopId: s.id,
      amount,
      accountId,
      status: "Diajukan",
      requestedAt: clock(),
      legalName: s.legalName,
      bankSnapshot: { bank: account.bank, number: account.number, name: account.name },
    };
    setWithdrawals((ws) => [w, ...ws]);
    log(`${w.id}: penarikan ${amount} diajukan · Seller`);
    notify(`${s.name}: penarikan diajukan`);
    return null;
  };
  const finishWithdrawal = (
    id: string,
    decision: { paid: true; ref: string; file: File } | { paid: false; reason: string },
  ) => {
    const w = withdrawalsRef.current.find((w) => w.id === id);
    if (!w || w.status !== "Diajukan") return "Penarikan ini sudah diselesaikan.";
    if (!decision.paid) {
      if (!decision.reason.trim()) return "Alasan wajib diisi.";
      setWithdrawals((ws) =>
        ws.map((x) =>
          x.id === id
            ? { ...x, status: "Ditolak", rejectedAt: clock(), reason: decision.reason.trim() }
            : x,
        ),
      );
      log(`${id}: ditolak (${decision.reason.trim()}) · Admin Finance`);
      notify(`${w.shop}: dana penarikan kembali ke saldo tersedia`);
      return null;
    }
    const a = accountsRef.current.find((a) => a.id === w.accountId);
    if (
      !a ||
      a.status !== "Terverifikasi" ||
      (a.shopId && w.shopId ? a.shopId !== w.shopId : a.shop !== w.shop)
    )
      return "Rekening tujuan belum terverifikasi atau bukan milik toko.";
    const error = validateDocumentFile(decision.file);
    if (error) return error;
    if (!decision.ref.trim()) return "Referensi transfer wajib diisi.";
    const proof = upload(decision.file);
    const ref = decision.ref.trim();
    setWithdrawals((ws) =>
      ws.map((x) =>
        x.id === id ? { ...x, status: "Dibayar", completedAt: clock(), ref, proof } : x,
      ),
    );
    mutate({
      shopId: w.shopId ?? DEFAULT_SHOP_ID,
      type: "Penarikan",
      at: clock(),
      accountId: w.accountId,
      reference: ref,
      amount: -w.amount,
      note: `${id} · Ref ${ref}`,
    });
    log(`${id}: Dibayar · ${ref} · Admin Finance`);
    notify(`${w.shop}: penarikan dibayar, bukti tersimpan`);
    return null;
  };
  // Only orders created during this prototype session are scheduled: existing settled data is untouched.
  useEffect(() => {
    const run = () => {
      const time = clock();
      orders
        .filter((o) => o.managed)
        .forEach((o) => {
          const action = orderDeadlineAction(o, time);
          if (action) advanceOrder(o.id, action);
          const once = (key: string, message: string) => {
            if (!reminders.current.has(key)) {
              reminders.current.add(key);
              notify(message);
            }
          };
          if (
            o.status === "Siap diambil" &&
            o.pickupReadyAt &&
            Date.parse(time) >= Date.parse(o.pickupReadyAt) + (PICKUP_WINDOW_DAYS - 1) * 86400000
          )
            once(`pickup:${o.id}`, `${o.id}: pengingat, batas ambil satu hari lagi`);
          if (
            o.type === "preorder" &&
            o.status === "Diproses" &&
            Date.parse(time) >=
              Date.parse(o.paidAt) +
                Math.max(0, (o.poDays ?? 0) + (o.poExtensionDays ?? 0) - 2) * 86400000
          )
            once(`po:${o.id}`, `${o.id}: tenggat Pre-Order segera berakhir`);
        });
      returns.forEach((r) => {
        if (returnResponseExpired(r.status, r.requestedAt, time))
          advanceReturn(r.id, "tolak", {
            decision: "Tidak direspons seller dalam 2 hari · eskalasi otomatis",
          });
      });
    };
    run();
    const timer = setInterval(run, 1000);
    return () => clearInterval(timer);
  }, [orders, returns, now]);
  return {
    catalog,
    myCatalog,
    myWarehouses,
    saveWarehouse,
    planShipping,
    setCatalog,
    saveCatalogItems,
    orders,
    myOrders,
    setOrders,
    shops,
    shop,
    setShops,
    activeShopId,
    setActiveShopId,
    withdrawals,
    myWithdrawals,
    setWithdrawals,
    accounts,
    myAccounts,
    setAccounts,
    mutations,
    myMutations,
    mutate,
    returns,
    setReturns,
    entityRequests,
    requestDualEntity,
    decideDualEntity,
    phoneRequests,
    requestPhoneReveal,
    decidePhoneReveal,
    audit,
    log,
    notifications,
    notificationItems,
    markNotificationsRead,
    submitReview,
    notify,
    upload,
    available,
    held,
    locked,
    advanceOrder,
    requestReturn,
    advanceReturn,
    goLiveFor,
    storefrontLive,
    acceptInvitation,
    requestCancellation,
    denyCancellation,
    requestExtension,
    decideExtension,
    submitWithdrawal,
    finishWithdrawal,
    placeOrders,
    vouchers,
    myVouchers,
    saveVoucher,
    setVoucherActive,
    voucherUsage,
    quoteShopVoucher,
    buyer,
    setBuyer,
    signupBuyer,
    loginBuyer,
    addresses,
    saveBuyerAddress,
    deleteBuyerAddress,
    updateBuyerProfile,
    changeBuyerPassword,
    verifyBuyerOtp,
    resendBuyerOtp,
    cancelBuyerSignup,
    pendingBuyerPhone,
    collections,
    setCollections,
    messages,
    sendMessage,
    now,
    setNow,
    clock,
    verificationMissing,
  };
}
const PrototypeContext = createContext<ReturnType<typeof usePrototypeState> | null>(null);
export function PrototypeProvider({ children }: { children: ReactNode }) {
  return (
    <PrototypeContext.Provider value={usePrototypeState()}>{children}</PrototypeContext.Provider>
  );
}
export function usePrototype() {
  const context = useContext(PrototypeContext);
  if (!context) throw new Error("PrototypeProvider is required");
  return context;
}
