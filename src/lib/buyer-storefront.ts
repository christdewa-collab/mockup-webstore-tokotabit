import type { CatalogItem } from "./prototype-data";

/** Catalog browsing is presentation-only and never changes products or prices. */
export function filterStorefrontProducts(products: CatalogItem[], query: string, category: string) {
  const words = query.trim().toLocaleLowerCase("id-ID").split(/\s+/).filter(Boolean);
  const categories = category === "perkakas-pilihan" ? ["perkakas", "listrik", "las", "cat", "taman", "keamanan"] : [category];
  return products.filter(p => p.status === "Live" && (!category || categories.includes(p.category)) && words.every(word => `${p.name} ${p.desc}`.toLocaleLowerCase("id-ID").includes(word)));
}

export type BuyerDestination = "/" | "/checkout" | "/pesanan";
export function buyerDestination(value: unknown): BuyerDestination {
  return value === "/" || value === "/checkout" ? value : "/pesanan";
}