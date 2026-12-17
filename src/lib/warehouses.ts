export type Warehouse = {
  id: string;
  shopId: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  province?: string;
  district?: string;
  village?: string;
  latitude?: number;
  longitude?: number;
  active: boolean;
  primary: boolean;
  stocks: Record<string, number>;
};
export type WarehouseLine = { productId: string; qty: number; weightKg: number; index: number };
export type WarehouseParcel = { warehouse: Warehouse; lines: WarehouseLine[]; weightKg: number };
/** Prefer one complete origin; otherwise split stock across active origins, primary first. */
export function planWarehouses(
  warehouses: Warehouse[],
  shopId: string,
  lines: WarehouseLine[],
): { parcels: WarehouseParcel[]; error: string | null } {
  const available = warehouses
    .filter((w) => w.shopId === shopId && w.active)
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  if (!lines.length) return { parcels: [], error: null };
  const need: Record<string, number> = {};
  for (const line of lines) {
    if (
      !Number.isInteger(line.qty) ||
      line.qty < 1 ||
      !Number.isFinite(line.weightKg) ||
      line.weightKg <= 0
    )
      return { parcels: [], error: "Jumlah atau berat tidak valid." };
    need[line.productId] = (need[line.productId] ?? 0) + line.qty;
  }
  const complete = available.find((w) =>
    Object.entries(need).every(([id, qty]) => (w.stocks[id] ?? 0) >= qty),
  );
  const origins = complete ? [complete] : available;
  const stock = new Map(origins.map((w) => [w.id, { ...w.stocks }]));
  const split = new Map<string, WarehouseLine[]>();
  for (const line of lines) {
    let remaining = line.qty;
    for (const w of origins) {
      const current = stock.get(w.id);
      if (!current) continue;
      const qty = Math.min(remaining, current[line.productId] ?? 0);
      if (qty <= 0) continue;
      current[line.productId] = (current[line.productId] ?? 0) - qty;
      split.set(w.id, [...(split.get(w.id) ?? []), { ...line, qty }]);
      remaining -= qty;
      if (!remaining) break;
    }
    if (remaining)
      return { parcels: [], error: `Stok gudang aktif tidak cukup untuk ${line.productId}.` };
  }
  return {
    error: null,
    parcels: origins.flatMap((w) => {
      const assigned = split.get(w.id);
      return assigned
        ? [
            {
              warehouse: w,
              lines: assigned,
              weightKg: Math.max(
                1,
                Math.ceil(assigned.reduce((n, l) => n + l.qty * l.weightKg, 0)),
              ),
            },
          ]
        : [];
    }),
  };
}
/** Total sellable stock of a product across a shop's active warehouses. */
export const activeStock = (warehouses: Warehouse[], shopId: string, productId: string) =>
  warehouses
    .filter((w) => w.shopId === shopId && w.active)
    .reduce((n, w) => n + (w.stocks[productId] ?? 0), 0);
/**
 * Apply a product form's per-warehouse stock. Active warehouses missing from the allocation keep
 * their current quantity; warehouses with active reservations for the product cannot change.
 */
export function allocateProductStock(
  warehouses: Warehouse[],
  shopId: string,
  productId: string,
  allocation: Record<string, number>,
  locked: string[] = [],
): { warehouses: Warehouse[]; total: number; error: string | null } {
  const active = warehouses.filter((w) => w.shopId === shopId && w.active);
  const fail = (error: string) => ({ warehouses, total: 0, error });
  if (!active.length) return fail("Tambahkan gudang aktif di menu Gudang sebelum mengatur stok.");
  for (const [id, qty] of Object.entries(allocation)) {
    const w = active.find((x) => x.id === id);
    if (!w) return fail("Gudang tidak aktif atau bukan milik toko ini.");
    if (!Number.isInteger(qty) || qty < 0)
      return fail("Stok per gudang harus bilangan bulat minimal 0.");
    if (locked.includes(id) && (w.stocks[productId] ?? 0) !== qty)
      return fail(`${w.name} memiliki pesanan aktif untuk produk ini; stoknya dikunci sementara.`);
  }
  const next = warehouses.map((w) => {
    const qty = allocation[w.id];
    return w.shopId === shopId && w.active && qty !== undefined
      ? { ...w, stocks: { ...w.stocks, [productId]: qty } }
      : w;
  });
  return { warehouses: next, total: activeStock(next, shopId, productId), error: null };
}

export function coordinateError(latitude: number, longitude: number): string | null {
  return !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
    ? "Latitude harus -90 sampai 90 dan longitude -180 sampai 180."
    : null;
}
