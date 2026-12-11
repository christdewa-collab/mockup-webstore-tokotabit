import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CatalogItem } from "./prototype-data";
import { usePrototype } from "./prototype";
import { validateQuantity } from "./workflow";

type Line = { id: string; variant: string; qty: number };
type Ctx = { lines: (Line & { product: CatalogItem })[]; count: number; total: number; add: (id: string, variant: string, qty?: number) => string | null; setQty: (id: string, variant: string, qty: number) => void };
const CartCtx = createContext<Ctx | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const { myCatalog, activeShopId, orders, setOrders } = usePrototype();
  const [carts, setCarts] = useState<Record<string, Line[]>>({});
  const cartsRef = useRef(carts);
  const lines = carts[activeShopId] ?? [];
  const setLines = (change: (ls: Line[]) => Line[]) => {
    const next = { ...cartsRef.current, [activeShopId]: change(cartsRef.current[activeShopId] ?? []) };
    cartsRef.current = next; setCarts(next);
  };
  // Keep the cart while awaiting payment; release lines only after a paid event.
  useEffect(() => {
    const paid = orders.filter(o => o.managed && o.paidAt && !o.cartReleased && (o.shopId === activeShopId));
    if (!paid.length) return;
    setLines(ls => ls.flatMap(l => { const qty = Math.max(0, l.qty - paid.filter(o => o.productId === l.id && o.variant === l.variant).reduce((a, o) => a + o.qty, 0)); return qty ? [{ ...l, qty }] : []; }));
    setOrders(os => os.map(o => paid.some(p => p.id === o.id) ? { ...o, cartReleased: true } : o));
  }, [orders, activeShopId]);
  const value = useMemo<Ctx>(() => {
    const full = lines.flatMap(l => { const product = myCatalog.find(p => p.id === l.id); return product ? [{ ...l, product }] : []; });
    return { lines: full, count: full.reduce((a, l) => a + l.qty, 0), total: full.reduce((a, l) => a + l.qty * l.product.price, 0),
      add: (id, variant, qty = 1) => {
        const p = myCatalog.find(p => p.id === id); if (!p || !p.variants.includes(variant)) return "Produk atau varian tidak tersedia.";
        const total = (cartsRef.current[activeShopId] ?? []).filter(l => l.id === id).reduce((n, l) => n + l.qty, 0) + qty;
        const error = validateQuantity(p, total); if (error) return error;
        setLines(ls => { const f = ls.find(l => l.id === id && l.variant === variant); return f ? ls.map(l => l === f ? { ...l, qty: l.qty + qty } : l) : [...ls, { id, variant, qty }]; }); return null;
      },
      setQty: (id, variant, qty) => {
        if (qty <= 0) { setLines(ls => ls.filter(l => !(l.id === id && l.variant === variant))); return; }
        const p = myCatalog.find(p => p.id === id); if (!p) return;
        const other = (cartsRef.current[activeShopId] ?? []).filter(l => l.id === id && l.variant !== variant).reduce((n, l) => n + l.qty, 0);
        if (validateQuantity(p, qty + other)) return;
        setLines(ls => ls.map(l => l.id === id && l.variant === variant ? { ...l, qty } : l));
      },
    };
  }, [lines, myCatalog, activeShopId]);
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
export const useCart = () => { const c = useContext(CartCtx); if (!c) throw new Error("useCart outside CartProvider"); return c; };
