import type { Shop, CatalogItem, Order, FlashSession } from "./prototype-data";
import { belongsToShop } from "./workflow";
export const DEFAULT_CATEGORIES = [
  {
    id: "perkakas",
    category: "perkakas-pilihan",
    label: "PERKAKAS",
    sub: "Alat kerja untuk hasil maksimal.",
    image: "",
    visible: true,
  },
  {
    id: "elektronik",
    category: "elektronik",
    label: "ELEKTRONIK",
    sub: "Teknologi untuk hidup lebih baik.",
    image: "",
    visible: true,
  },
  {
    id: "rumah",
    category: "rumah",
    label: "RUMAH",
    sub: "Lengkapi rumah, lengkapi cerita.",
    image: "",
    visible: true,
  },
];
/** Saved periods; a decoration saved before periods existed counts as one period. */
export function flashSessions(decoration: Shop["decoration"]): FlashSession[] {
  if (decoration?.flashSessions) return decoration.flashSessions;
  if (!decoration?.flashStart || !decoration.flashEnd) return [];
  const prices: Record<string, number> = {};
  for (const id of decoration.flashProductIds ?? []) {
    const price = decoration.flashPrices?.[id];
    if (price !== undefined) prices[id] = price;
  }
  return [{ id: "legacy", start: decoration.flashStart, end: decoration.flashEnd, prices }];
}
export function activeFlashSession(decoration: Shop["decoration"], now: number) {
  if (!decoration?.showFlashSale) return undefined;
  return flashSessions(decoration).find(
    (s) => now >= Date.parse(s.start) && now < Date.parse(s.end),
  );
}
export const flashActive = (decoration: Shop["decoration"], now: number) =>
  !!activeFlashSession(decoration, now);
export function flashSessionStatus(session: Pick<FlashSession, "start" | "end">, now: number) {
  if (!session.start || !session.end) return "Belum dijadwalkan";
  if (now >= Date.parse(session.end)) return "Berakhir";
  return now >= Date.parse(session.start) ? "Sedang berlangsung" : "Akan datang";
}
/** Whole-form check: every period needs a valid schedule, products and lower promo prices. */
export function flashSessionsError(
  sessions: { start: string; end: string; prices: Record<string, number | null> }[],
  catalog: Pick<CatalogItem, "id" | "price">[],
) {
  if (!sessions.length) return "Tambahkan minimal satu periode flash sale.";
  for (const [i, s] of sessions.entries()) {
    const label = `Periode ${i + 1}`;
    if (!s.start || !s.end || !(Date.parse(s.end) > Date.parse(s.start)))
      return `${label}: akhir harus setelah waktu mulai.`;
    const ids = Object.keys(s.prices);
    if (!ids.length) return `${label}: pilih minimal satu produk.`;
    for (const id of ids) {
      const product = catalog.find((p) => p.id === id);
      const price = s.prices[id];
      if (
        !product ||
        price === null ||
        price === undefined ||
        !Number.isInteger(price) ||
        price <= 0 ||
        price >= product.price
      )
        return `${label}: harga promo harus diisi dan lebih rendah dari harga produk.`;
    }
  }
  const sorted = [...sessions].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (const [i, s] of sorted.entries()) {
    const previous = sorted[i - 1];
    if (previous && Date.parse(s.start) < Date.parse(previous.end))
      return "Periode flash sale tidak boleh bertumpuk.";
  }
  return null;
}
export function effectiveCatalog(items: CatalogItem[], shop: Shop | undefined, now: number) {
  const session = activeFlashSession(shop?.decoration, now);
  return items.map((p) => {
    const price = session?.prices[p.id];
    return price !== undefined && price > 0 && price < p.price
      ? { ...p, price, original: Math.max(p.original, p.price), flash: true }
      : { ...p, flash: false };
  });
}
export function reviewBlocker(
  order: Order | undefined,
  shopId: string,
  owner: boolean,
  rating: number,
  text: string,
) {
  if (!order || !belongsToShop(order, shopId) || !owner) return "Pesanan bukan milik akun ini.";
  if (order.status !== "Selesai" || !order.paidAt) return "Ulasan hanya untuk pesanan Selesai.";
  if (order.review) return "Pesanan sudah diulas.";
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !text.trim() ||
    text.trim().length > 1000
  )
    return "Isi rating 1–5 dan ulasan maksimal 1.000 karakter.";
  return null;
}
export function productReviews(orders: Order[], shopId: string, productId: string) {
  const reviews = orders.filter(
    (o) =>
      belongsToShop(o, shopId) && o.productId === productId && o.status === "Selesai" && o.review,
  );
  return {
    reviews,
    average: reviews.length
      ? reviews.reduce((n, o) => n + (o.review?.rating ?? 0), 0) / reviews.length
      : 0,
  };
}
