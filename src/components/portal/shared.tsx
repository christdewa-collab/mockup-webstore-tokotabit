import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ChartNoAxesCombined,
  Package,
  ShoppingBag,
  Store,
  ShieldCheck,
  Wallet,
  FileCheck,
  ScrollText,
  Scale,
  CreditCard,
  ArrowUpRight,
  MessageCircle,
  Paintbrush,
  LayoutGrid,
  Users,
  Globe,
  Bell,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { adminSections } from "@/lib/prototype-data";
import { visibleSellerSections } from "@/lib/customers";
import { usePrototype } from "@/lib/prototype";
import { canAccessSellerCenter } from "@/lib/workflow";

const icons = [
  ChartNoAxesCombined,
  Package,
  ShoppingBag,
  Store,
  FileCheck,
  Wallet,
  Scale,
  ScrollText,
];
const sellerIcons: Record<string, typeof Store> = {
  "": LayoutGrid,
  "flash-sales": Zap,
  products: Package,
  warehouses: Store,
  orders: ShoppingBag,
  chat: MessageCircle,
  decoration: Paintbrush,
  collections: LayoutGrid,
  customers: Users,
  reports: ChartNoAxesCombined,
  finance: Wallet,
  profile: Store,
  domain: Globe,
  business: FileCheck,
};
export function Status({ children }: { children: string }) {
  const good = [
    "Aktif",
    "Live",
    "Selesai",
    "Disetujui",
    "Terverifikasi",
    "Dibayar",
    "Direfund",
    "Sudah diambil",
  ].includes(children);
  const bad = [
    "Perlu revisi",
    "Draft",
    "Ditolak",
    "Dibatalkan",
    "Ditangguhkan",
    "Sengketa",
    "Pengembalian",
    "Nonaktif",
    "Berakhir",
    "Kuota habis",
  ].includes(children);
  return (
    <span
      className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded px-2 py-1 text-[10px] font-semibold ${good ? "bg-mint/35 text-success" : bad ? "bg-sale-soft text-sale" : "bg-sunny/30 text-sunny-foreground"}`}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {children === "Sampai" ? "Terkirim" : children}
    </span>
  );
}
export function PageTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase text-muted-foreground">{eyebrow}</p>
        <h1 className="text-3xl font-extrabold text-brand-ink sm:text-4xl">
          {title}
          <span className="text-coral">.</span>
        </h1>
      </div>
      {children}
    </div>
  );
}
export function Stat({
  label,
  value,
  note,
  icon: Icon = ChartNoAxesCombined,
}: {
  label: string;
  value: string;
  note: string;
  icon?: typeof ChartNoAxesCombined;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-card p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 shrink-0 text-primary" />
      </div>
      <p className="break-words text-xl font-bold text-brand-ink sm:text-2xl">{value}</p>
      <p className="mt-2 text-[10px] text-muted-foreground">{note}</p>
    </div>
  );
}
export function PortalLayout({
  mode,
  section,
  children,
}: {
  mode: "seller" | "admin";
  section: string;
  children: ReactNode;
}) {
  const { shops, shop, activeShopId, setActiveShopId, notificationItems, markNotificationsRead } =
    usePrototype();
  const items = notificationItems.filter((n) => mode === "admin" || n.shopId === activeShopId);
  const unread = items.filter((n) => !n.read).length;
  const sections = mode === "seller" ? visibleSellerSections(shop) : adminSections;
  return (
    <div className="mx-auto grid min-h-[calc(100dvh-100px)] max-w-[1440px] grid-cols-[minmax(0,1fr)] lg:grid-cols-[224px_minmax(0,1fr)]">
      <aside className="min-w-0 border-b bg-card lg:border-b-0 lg:border-r">
        <div className="hidden px-6 py-7 lg:block">
          <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-primary">
            {mode === "seller" ? (
              <Store className="h-5 w-5" />
            ) : (
              <ShieldCheck className="h-5 w-5" />
            )}
          </span>
          <p className="text-sm font-bold text-brand-ink">
            {mode === "seller" ? shop?.name : "Operasional Tabyte"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {mode === "seller" ? "Seller Center" : "Webmaster"}
          </p>
        </div>
        {mode === "seller" && (
          <div className="px-4 py-3">
            <label className="block space-y-2 text-xs">
              <span className="text-muted-foreground">Toko simulasi</span>
              <select
                aria-label="Toko Seller Center"
                value={activeShopId}
                onChange={(e) => setActiveShopId(e.target.value)}
                className="h-10 w-full rounded-md border bg-background px-2"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <nav
          aria-label={mode === "seller" ? "Menu penjual" : "Menu Webmaster"}
          className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:px-4"
        >
          {sections.map((s, i) => {
            const Icon =
              mode === "seller"
                ? (sellerIcons[s.id] ?? Store)
                : s.id === "accounts"
                  ? CreditCard
                  : (icons[i] ?? Store);
            return (
              <Button
                key={s.id}
                asChild
                variant={section === s.id ? "secondary" : "ghost"}
                className={`h-10 shrink-0 justify-start gap-3 text-xs lg:w-full ${section === s.id ? "bg-primary-soft font-semibold text-primary" : "text-muted-foreground"}`}
              >
                {mode === "seller" ? (
                  s.id ? (
                    <Link to="/seller/$section" params={{ section: s.id }}>
                      <Icon />
                      {s.label}
                    </Link>
                  ) : (
                    <Link to="/seller">
                      <Icon />
                      {s.label}
                    </Link>
                  )
                ) : s.id ? (
                  <Link to="/admin/$section" params={{ section: s.id }}>
                    <Icon />
                    {s.label}
                  </Link>
                ) : (
                  <Link to="/admin">
                    <Icon />
                    {s.label}
                  </Link>
                )}
              </Button>
            );
          })}
        </nav>
        <div className="hidden border-t px-6 py-5 lg:block">
          <Button asChild variant="link" className="h-auto p-0 text-xs">
            <Link to="/">
              Lihat toko
              <ArrowUpRight />
            </Link>
          </Button>
          <p className="mt-6 text-[10px] text-muted-foreground">Mode prototipe · Data contoh</p>
        </div>
      </aside>
      <main className="min-w-0 overflow-x-hidden bg-editorial px-4 py-7 sm:px-8 lg:px-10 lg:py-9">
        <div className="mb-5 flex items-center justify-between border-b pb-3">
          <span className="text-sm font-semibold">
            {mode === "seller" ? "Seller Center" : "Webmaster"}
          </span>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                title="Notifikasi"
                aria-label={`Notifikasi, ${unread} belum dibaca`}
                className="relative"
              >
                <Bell />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-sale px-1 text-[10px] text-primary-foreground">
                    {unread}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 max-w-[calc(100vw-32px)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold">Notifikasi</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    mode === "admin"
                      ? shops.forEach((s) => markNotificationsRead(s.id))
                      : markNotificationsRead(activeShopId)
                  }
                >
                  Tandai dibaca
                </Button>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {items.length ? (
                  items.map((n) => (
                    <div
                      key={n.id}
                      className={`border-t py-3 text-xs ${n.read ? "text-muted-foreground" : "font-semibold text-foreground"}`}
                    >
                      <p>{n.text}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {new Date(n.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="py-5 text-sm text-muted-foreground">Belum ada notifikasi.</p>
                )}
              </div>
            </PopoverContent>
          </Popover>
        </div>
        {mode === "seller" && shop && !canAccessSellerCenter(shop) ? (
          <div className="space-y-5">
            <h1 className="text-3xl font-bold">Terima undangan toko</h1>
            <p className="text-sm text-muted-foreground">
              Terima undangan terlebih dahulu untuk masuk ke Seller Center dan menyiapkan produk.
              Toko belum dibuka untuk pembeli.
            </p>
            <Button asChild>
              <Link to="/onboarding">Buka undangan</Link>
            </Button>
          </div>
        ) : (
          <>
            {mode === "seller" &&
              shop &&
              shop.status !== "Aktif" &&
              shop.status !== "Ditangguhkan" && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-5">
                  <p className="max-w-xl text-xs text-muted-foreground">
                    Seller Center sudah dapat digunakan untuk menyiapkan produk dan rekening. Toko
                    belum menerima pesanan sampai seluruh kesiapan terpenuhi.
                  </p>
                  <SectionLink mode="seller" section="products">
                    Siapkan produk
                  </SectionLink>
                </div>
              )}
            {children}
          </>
        )}
      </main>
    </div>
  );
}
export function Empty({ label }: { label: string }) {
  return (
    <div className="border-y py-12 text-center">
      <Package className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
export function SectionLink({
  mode,
  section,
  children,
}: {
  mode: "seller" | "admin";
  section: string;
  children: ReactNode;
}) {
  return (
    <Button asChild variant="link" className="h-auto p-0 text-xs">
      {mode === "seller" ? (
        <Link to="/seller/$section" params={{ section }}>
          {children}
          <ArrowRight />
        </Link>
      ) : (
        <Link to="/admin/$section" params={{ section }}>
          {children}
          <ArrowRight />
        </Link>
      )}
    </Button>
  );
}
