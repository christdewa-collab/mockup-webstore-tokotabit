import { StoreSettings } from "./store-settings";
import { useState, type FormEvent } from "react";
import {
  Plus,
  Pencil,
  Search,
  ArrowUpRight,
  Package,
  Truck,
  Wallet,
  Check,
  CreditCard,
  X,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype } from "@/lib/prototype";
import { formatDate } from "@/lib/commerce";
import { CATEGORIES, rp } from "@/lib/store-data";
import { PRODUCT_IMAGES } from "@/lib/store-presentation";
import type { CatalogItem, Order, Account, Attachment } from "@/lib/prototype-data";
import { orderSubtotal, orderGoodsPaid, orderEarning } from "@/lib/prototype";
import {
  SELLER_PROCESS_DAYS,
  AUTO_COMPLETE_DAYS,
  PICKUP_WINDOW_DAYS,
  MIN_WITHDRAWAL,
  MAX_ACCOUNTS,
  addDays,
  allowedActions,
  canAddAccount,
  canDeleteAccount,
  namesMatch,
  isPickupOrder,
  validateWithdrawal,
  validateRefund,
  canRequestExtension,
  canRequestReturn,
  preorderLate,
  orderDeadlineAction,
  type ReturnShippingPayer,
  type OrderAction,
} from "@/lib/workflow";
import { Field, ProfileForm, BusinessForm } from "./shop-setup";
import { DocumentInput, DocumentPreview } from "./documents";
import { Link } from "@tanstack/react-router";
import { PageTitle, PortalLayout, SectionLink, Stat, Status, Empty } from "./shared";
import { Warehouses } from "./warehouses";
import { activeStock } from "@/lib/warehouses";
import { SellerPhoneReveal, useSellerPhone } from "./phone-reveal";
import { AccountStatement } from "./account-statement";
import { ProductImport } from "./product-import";
import {
  SellerChat,
  SellerDecoration,
  SellerCollections,
  SellerReports,
  SellerDomain,
} from "./seller-tools";
import { SellerVouchers } from "./vouchers";
import { SellerCustomers } from "./customers";
import { SellerEntityRequest } from "./dual-entities";

export function SellerPage({ section = "" }: { section?: string }) {
  const { activeShopId } = usePrototype();
  return (
    <PortalLayout mode="seller" section={section}>
      <div key={activeShopId}>
        {section === "products" ? (
          <Catalog />
        ) : section === "warehouses" ? (
          <Warehouses />
        ) : section === "orders" ? (
          <Orders />
        ) : section === "profile" ? (
          <Profile />
        ) : section === "business" ? (
          <Business />
        ) : section === "finance" ? (
          <Finance />
        ) : section === "chat" ? (
          <SellerChat />
        ) : section === "decoration" ? (
          <SellerDecoration />
        ) : section === "flash-sales" ? (
          <StoreSettings flashOnly />
        ) : section === "collections" ? (
          <SellerCollections />
        ) : section === "vouchers" ? (
          <SellerVouchers />
        ) : section === "reports" ? (
          <SellerReports />
        ) : section === "domain" ? (
          <SellerDomain />
        ) : section === "customers" ? (
          <SellerCustomers />
        ) : (
          <Dashboard />
        )}
      </div>
    </PortalLayout>
  );
}
function Dashboard() {
  const { myOrders: orders, myCatalog: catalog, shop, available, goLiveFor } = usePrototype();
  const missing = shop ? goLiveFor(shop) : [];
  const sales = orders
    .filter((o) => o.status === "Selesai")
    .reduce((a, o) => a + orderSubtotal(o), 0);
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / RINGKASAN" title={`Halo, ${shop?.name ?? "Penjual"}`}>
        <Status>{shop?.status ?? "Menyiapkan toko"}</Status>
      </PageTitle>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Penjualan" value={rp(sales)} note="Pesanan selesai" />
        <Stat
          label="Pesanan perlu diproses"
          value={String(orders.filter((o) => o.status === "Dibayar").length)}
          note={`Terima dalam ${SELLER_PROCESS_DAYS} hari kerja`}
          icon={Truck}
        />
        <Stat
          label="Produk aktif"
          value={String(catalog.filter((p) => p.status === "Live").length)}
          note="Tampil di katalog toko"
          icon={Package}
        />
        <Stat
          label="Saldo tersedia"
          value={rp(available)}
          note="Dari pesanan selesai"
          icon={Wallet}
        />
      </div>
      <section className="mt-7 grid gap-8 border-y bg-background py-6 sm:px-5 xl:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Aktivitas penjualan</h2>
            <span className="text-xs text-muted-foreground">7 hari terakhir</span>
          </div>
          <div className="mt-6 flex h-44 items-end justify-between gap-3 border-b px-2">
            {[38, 62, 49, 78, 55, 91, 72].map((height, i) => (
              <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2">
                <div
                  className={`w-full rounded-t ${i === 5 ? "bg-coral" : "bg-primary/80"}`}
                  style={{ height: `${height}%` }}
                />
                <span className="text-center text-[10px] text-muted-foreground">
                  {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"][i]}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t pt-5 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0">
          <h2 className="mb-4 font-bold">Checklist go-live</h2>
          {[
            "Profil toko lengkap",
            "Usaha terverifikasi",
            "Rekening terverifikasi",
            "Midtrans Sub ID terisi",
            "Minimal 1 produk Live berfoto",
          ].map((t) => (
            <div key={t} className="flex items-center gap-3 border-b py-3 text-xs">
              {missing.includes(t) ? (
                <X className="h-4 w-4 text-sale" />
              ) : (
                <Check className="h-4 w-4 text-success" />
              )}
              {t}
            </div>
          ))}
          <div className="mt-4">
            <SectionLink mode="seller" section="products">
              Kelola produk
            </SectionLink>
          </div>
        </div>
      </section>
      <div className="mb-4 mt-8 flex justify-between">
        <h2 className="font-bold">Pesanan terbaru</h2>
        <SectionLink mode="seller" section="orders">
          Semua pesanan
        </SectionLink>
      </div>
      <OrderTable orders={orders.slice(0, 3)} />
    </>
  );
}
function Catalog() {
  const {
    myCatalog: catalog,
    myWarehouses,
    saveCatalogItems,
    activeShopId,
    shop,
    upload,
  } = usePrototype();
  const stockWarehouses = myWarehouses
    .filter((w) => w.active)
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  const [alloc, setAlloc] = useState<Record<string, string>>({});
  const allocTotal = stockWarehouses.reduce((n, w) => n + (Number(alloc[w.id]) || 0), 0);
  const startAlloc = (p: CatalogItem | null) =>
    setAlloc(
      Object.fromEntries(
        stockWarehouses.map((w, i) => [w.id, String(p ? (w.stocks[p.id] ?? 0) : i === 0 ? 1 : 0)]),
      ),
    );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [preorder, setPreorder] = useState(false);
  const visible = catalog.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "Semua" || p.status === filter),
  );
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const price = Number(data.get("price"));
    const poDays = Number(data.get("poDays"));
    if (preorder && (!Number.isInteger(poDays) || poDays < 3 || poDays > 14)) {
      toast.error("Pre-Order harus 3–14 hari.");
      return;
    }
    const item: CatalogItem = {
      shopId: activeShopId,
      entityKey: shop?.dualEntityEnabled && data.get("entityKey") === "B" ? "B" : "A",
      photo: photos[0] ?? "",
      photos,
      poDays: preorder ? poDays : 0,
      weightKg: Number(data.get("weight")),
      minBuy: Number(data.get("minBuy")),
      maxBuy: Number(data.get("maxBuy")),
      id: editing?.id ?? `produk-${crypto.randomUUID()}`,
      name: String(data.get("name")).trim(),
      price,
      original: editing?.original ?? price,
      stock: allocTotal,
      category: String(data.get("category")),
      status: String(data.get("status")) === "Live" ? "Live" : "Draft",
      rating: editing?.rating ?? 0,
      sold: editing?.sold ?? 0,
      emoji: "",
      tone: "primary",
      city: shop?.city ?? "",
      desc: editing?.desc ?? "",
      variants: editing?.variants ?? ["Standar"],
    };
    if (item.status === "Live" && !item.photo) {
      toast.error("Produk Live wajib foto.");
      return;
    }
    if (item.minBuy && item.maxBuy && item.minBuy > item.maxBuy) {
      toast.error("Minimal beli tidak boleh lebih besar dari maksimal.");
      return;
    }
    const allocation = Object.fromEntries(
      stockWarehouses.map((w) => [w.id, Number(alloc[w.id] ?? 0)]),
    );
    const failure = saveCatalogItems([item], editing?.id, allocation);
    if (failure) {
      toast.error(failure);
      return;
    }
    setOpen(false);
    toast.success("Produk tersimpan");
  };
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / KATALOG" title="Produk toko">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload />
            Upload massal
          </Button>
          <Button
            variant="coral"
            onClick={() => {
              setEditing(null);
              startAlloc(null);
              setPhotos([]);
              setPreorder(false);
              setOpen(true);
            }}
          >
            <Plus />
            Tambah produk
          </Button>
        </div>
      </PageTitle>
      <ProductImport open={importOpen} onOpenChange={setImportOpen} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1">
          {["Semua", "Live", "Draft"].map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "secondary" : "ghost"}
              onClick={() => setFilter(f)}
              className={filter === f ? "bg-primary-soft text-primary" : ""}
            >
              {f}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Cari produk toko"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk"
            className="bg-background pl-9"
          />
        </div>
      </div>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[640px]">
          <thead>
            <tr>
              <th>Produk</th>
              <th>Harga</th>
              <th>Stok</th>
              <th>Status</th>
              <th>
                <span className="sr-only">Ubah</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="flex items-center gap-3">
                    {p.photo || PRODUCT_IMAGES[p.id] ? (
                      <img
                        src={p.photo || PRODUCT_IMAGES[p.id]}
                        alt=""
                        className="h-14 w-14 object-contain"
                      />
                    ) : (
                      <Package className="h-14 w-14 p-3 text-primary" />
                    )}
                    <div>
                      <p className="max-w-64 font-medium">{p.name}</p>
                      {shop?.dualEntityEnabled && (
                        <p className="mt-1 text-xs text-primary">Entitas {p.entityKey ?? "A"}</p>
                      )}
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {CATEGORIES.find((c) => c.id === p.category)?.label}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap font-semibold">{rp(p.price)}</td>
                <td>
                  <p className="font-semibold">{activeStock(myWarehouses, activeShopId, p.id)}</p>
                  {stockWarehouses.length > 1 && (
                    <p className="text-[10px] text-muted-foreground">
                      Total {stockWarehouses.length} gudang
                    </p>
                  )}
                </td>
                <td>
                  <Status>{p.status}</Status>
                </td>
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Ubah ${p.name}`}
                    title="Ubah produk"
                    onClick={() => {
                      setEditing(p);
                      startAlloc(p);
                      setPhotos(
                        p.photos ??
                          (p.photo || PRODUCT_IMAGES[p.id]
                            ? [p.photo || PRODUCT_IMAGES[p.id] || ""]
                            : []),
                      );
                      setPreorder(!!p.poDays);
                      setOpen(true);
                    }}
                  >
                    <Pencil />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <Empty label="Tidak ada produk yang cocok" />}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>{editing ? "Ubah produk" : "Tambah produk"}</DialogTitle>
          <DialogDescription>Detail katalog toko.</DialogDescription>
          <form onSubmit={save} className="space-y-4">
            <Field label="Nama produk">
              <Input name="name" required defaultValue={editing?.name} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Harga (Rp)">
                <Input name="price" type="number" min="1" required defaultValue={editing?.price} />
              </Field>
              {stockWarehouses.length > 1 ? (
                <Field label="Total stok">
                  <Input aria-label="Total stok" readOnly value={allocTotal} />
                </Field>
              ) : (
                <Field label="Stok">
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    required
                    disabled={!stockWarehouses[0]}
                    value={stockWarehouses[0] ? (alloc[stockWarehouses[0].id] ?? "") : ""}
                    onChange={(e) => {
                      const w = stockWarehouses[0];
                      if (w) setAlloc({ [w.id]: e.target.value });
                    }}
                  />
                </Field>
              )}
            </div>
            {stockWarehouses.length > 1 && (
              <fieldset className="space-y-2 rounded-md border p-3">
                <legend className="px-1 text-xs font-bold">Alokasi stok per gudang</legend>
                {stockWarehouses.map((w) => (
                  <label
                    key={w.id}
                    className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate">
                      {w.name} ({w.city}){w.primary ? " · utama" : ""}
                    </span>
                    <Input
                      aria-label={`Stok ${w.name}`}
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={alloc[w.id] ?? ""}
                      onChange={(e) => setAlloc((a) => ({ ...a, [w.id]: e.target.value }))}
                    />
                  </label>
                ))}
                <p className="border-t pt-2 text-sm font-semibold">
                  Total stok produk: {allocTotal}
                </p>
              </fieldset>
            )}
            {!stockWarehouses.length && (
              <p className="text-xs text-sale">
                Tambahkan gudang aktif di menu Gudang sebelum mengatur stok.
              </p>
            )}
            {shop?.dualEntityEnabled && (
              <Field label="Entitas rekening & pajak">
                <select
                  name="entityKey"
                  aria-label="Entitas rekening & pajak"
                  defaultValue={editing?.entityKey ?? "A"}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="A">
                    Entitas A · {shop.salesEntities?.find((e) => e.key === "A")?.legalName}
                  </option>
                  <option value="B">
                    Entitas B · {shop.salesEntities?.find((e) => e.key === "B")?.legalName}
                  </option>
                </select>
              </Field>
            )}
            <Field label="Kategori">
              <select
                name="category"
                defaultValue={editing?.category ?? "perkakas"}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Foto produk (minimal 3)">
              <Input
                aria-label="Foto produk"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.some((f) => !f.type.startsWith("image/") || !f.size)) {
                    toast.error("Pilih foto yang valid.");
                    return;
                  }
                  setPhotos((xs) => [...xs, ...files.map((f) => upload(f).url)]);
                  e.target.value = "";
                }}
              />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((url, i) => (
                <div key={url + i}>
                  <img
                    src={url}
                    alt={`Foto ${i + 1}`}
                    className="aspect-square w-full rounded-md border object-contain"
                  />
                  <p className="my-1 text-xs">{i === 0 ? "Foto utama" : `Foto ${i + 1}`}</p>
                  <div className="flex gap-1">
                    {i > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setPhotos((xs) => [url, ...xs.filter((_, k) => k !== i)])}
                      >
                        Utama
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Hapus foto ${i + 1}`}
                      title="Hapus foto"
                      onClick={() => setPhotos((xs) => xs.filter((_, k) => k !== i))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Berat (kg)">
                <Input
                  name="weight"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={editing?.weightKg ?? 1}
                  required
                />
              </Field>
              <Field label="Minimal beli">
                <Input
                  name="minBuy"
                  type="number"
                  min="1"
                  defaultValue={editing?.minBuy ?? 1}
                  required
                />
              </Field>
              <Field label="Maksimal beli">
                <Input
                  name="maxBuy"
                  type="number"
                  min="1"
                  defaultValue={editing?.maxBuy ?? 100}
                  required
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="preorder"
                checked={preorder}
                onChange={(e) => setPreorder(e.target.checked)}
              />
              Pre-Order
            </label>
            {preorder && (
              <Field label="Lama proses Pre-Order (hari)">
                <Input
                  name="poDays"
                  type="number"
                  min="3"
                  max="14"
                  defaultValue={editing?.poDays || 7}
                  required
                />
              </Field>
            )}
            <Field label="Status">
              <select
                name="status"
                defaultValue={editing?.status ?? "Live"}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option>Draft</option>
                <option>Live</option>
              </select>
            </Field>
            <Button type="submit" className="w-full">
              Simpan produk
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

const sel = "h-10 w-full rounded-md border bg-background px-3 text-sm";
function OrderTable({ orders, action }: { orders: Order[]; action?: (order: Order) => void }) {
  const { catalog } = usePrototype();
  return (
    <div className="overflow-x-auto border-y bg-background">
      <table className="min-w-[680px]">
        <thead>
          <tr>
            <th>Pesanan / Pembeli</th>
            <th>Produk</th>
            <th>Total barang</th>
            <th>Status</th>
            {action && <th />}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const p = catalog.find((p) => p.id === o.productId);
            return (
              <tr key={o.id}>
                <td>
                  <b>{o.id}</b>
                  <p className="mt-1 text-xs text-muted-foreground">{o.buyer}</p>
                </td>
                <td>
                  <p className="max-w-52">{p?.name}</p>
                  <span className="text-[10px] text-muted-foreground">
                    {o.qty} barang · {TYPE_LABEL[o.type]} · {o.courier}
                  </span>
                </td>
                <td className="whitespace-nowrap font-semibold">{rp(orderSubtotal(o))}</td>
                <td>
                  <Status>{o.status}</Status>
                  {o.tracking && (
                    <p className="mt-1 text-[10px] text-muted-foreground">{o.tracking}</p>
                  )}
                </td>
                {action && (
                  <td>
                    <Button variant="outline" size="sm" onClick={() => action(o)}>
                      Detail
                      <ArrowUpRight />
                    </Button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!orders.length && <Empty label="Belum ada pesanan pada status ini" />}
    </div>
  );
}
const TYPE_LABEL = {
  online: "Kirim kurir",
  pickup: "Ambil di toko",
  preorder: "Pre-Order",
} as const;
const FLOW: Record<Order["type"], string[]> = {
  online: ["Belum bayar", "Dibayar", "Diproses", "Dikirim", "Terkirim", "Selesai"],
  pickup: ["Belum bayar", "Dibayar", "Diproses", "Siap diambil", "Selesai"],
  preorder: ["Belum bayar", "Dibayar", "Diproses", "Dikirim", "Terkirim", "Selesai"],
};
const ACTION_LABEL: Record<OrderAction, string> = {
  bayar: "Simulasi: pembayaran lunas (Midtrans)",
  "lewat-batas-bayar": "Simulasi: lewat batas waktu",
  terima: "Terima pesanan",
  tolak: "Tolak pesanan",
  "siap-diambil": "Siap diambil",
  serahkan: "Cocokkan kode & serahkan",
  kirim: "Input resi & kirim",
  "tandai-sampai": "Tandai sudah sampai",
  selesai: "Simulasi pembeli: Pesanan selesai",
  "ajukan-retur": "Simulasi pembeli: ajukan retur",
  "batal-pembeli": "Simulasi pembeli: batalkan",
  "lewat-batas-proses": "Simulasi: batas proses terlewati",
  "lewat-batas-pickup": "Simulasi: batas ambil terlewati",
};
function Orders() {
  const {
    myOrders: orders,
    catalog,
    returns,
    requestReturn,
    advanceOrder,
    advanceReturn,
    log,
    clock,
    requestExtension,
    denyCancellation,
  } = usePrototype();
  const [filter, setFilter] = useState("Semua");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectReturn, setRejectReturn] = useState(false);
  const [pending, setPending] = useState<OrderAction | null>(null);
  const [error, setError] = useState("");
  const [payer, setPayer] = useState<ReturnShippingPayer>("pembeli");
  const selected = orders.find((o) => o.id === selectedId) ?? null;
  const phoneOf = useSellerPhone(selected);
  const ret = selected ? returns.find((r) => r.orderId === selected.id) : undefined;
  const filters = [
    "Semua",
    "Belum bayar",
    "Dibayar",
    "Diproses",
    "Siap diambil",
    "Dikirim",
    "Terkirim",
    "Pengembalian",
    "Selesai",
    "Dibatalkan",
  ];
  const run = (a: OrderAction, form?: FormData) => {
    if (!selected) return;
    setError("");
    const extra: Partial<Order> = {};
    if (a === "tolak") {
      const reason = String(form?.get("reason") ?? "").trim();
      if (!reason) {
        setError("Alasan wajib diisi.");
        return;
      }
      extra.reason = reason;
    }
    if (a === "kirim") {
      const tracking = String(form?.get("tracking") ?? "").trim();
      if (!tracking) {
        setError("Nomor resi ekspedisi wajib diisi.");
        return;
      }
      extra.tracking = tracking;
    }
    if (a === "serahkan") {
      extra.pickupCode = String(form?.get("code") ?? "").trim();
      if (extra.pickupCode !== selected.pickupCode) {
        setError("Kode ambil tidak cocok.");
        return;
      }
    }
    if (a === "ajukan-retur") {
      const file = form?.get("video");
      if (!(file instanceof File)) {
        setError("Wajib unggah video unboxing.");
        return;
      }
      const err = requestReturn(selected.id, {
        reason: String(form?.get("rreason") ?? ""),
        video: file,
        uncut: form?.get("uncut") === "on",
      });
      if (err) {
        setError(err);
        return;
      }
      setPending(null);
      toast.success("Retur diajukan · dana ditahan");
      return;
    }
    if (advanceOrder(selected.id, a, extra)) {
      toast.success(
        a === "tolak" ? "Pesanan ditolak · refund penuh otomatis" : "Status pesanan diperbarui",
      );
      setPending(null);
    }
  };
  const actions = selected
    ? allowedActions(selected.type, selected.status)
        .filter((a) => !a.startsWith("lewat-") || orderDeadlineAction(selected, clock()) === a)
        .filter(
          (a) =>
            a !== "siap-diambil" ||
            (isPickupOrder(selected) && (!selected.managed || selected.status === "Diproses")),
        )
        .filter((a) => a !== "kirim" || !isPickupOrder(selected))
        .filter(
          (a) =>
            a !== "tolak" ||
            selected.status !== "Diproses" ||
            selected.type === "preorder" ||
            !!selected.cancelRequested,
        )
        .filter((a) => a !== "ajukan-retur" || canRequestReturn(selected, clock()))
        .filter(
          (a) =>
            a !== "batal-pembeli" ||
            selected.status !== "Diproses" ||
            preorderLate(selected, clock()),
        )
    : [];
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / TRANSAKSI" title="Pesanan" />
      <div className="mb-5 flex flex-wrap gap-1">
        {filters.map((f) => (
          <Button
            key={f}
            variant={filter === f ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter(f)}
          >
            {f}
            {f !== "Semua" && (
              <span className="text-[10px] text-muted-foreground">
                {orders.filter((o) => (o.status === "Sampai" ? "Terkirim" : o.status) === f).length}
              </span>
            )}
          </Button>
        ))}
      </div>
      <OrderTable
        orders={orders.filter(
          (o) => filter === "Semua" || (o.status === "Sampai" ? "Terkirim" : o.status) === filter,
        )}
        action={(o) => {
          setSelectedId(o.id);
          setPending(null);
          setRejectReturn(false);
          setError("");
        }}
      />
      <Dialog
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setSelectedId(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Pesanan {selected?.invoiceId ?? selected?.id}</DialogTitle>
          <DialogDescription>
            {selected?.buyer} · {selected && TYPE_LABEL[selected.type]} · {selected?.courier}
          </DialogDescription>
          {selected && (
            <>
              <div className="space-y-2 border-y py-4 text-sm">
                <img
                  src={
                    catalog.find((p) => p.id === selected.productId)?.photo ||
                    PRODUCT_IMAGES[selected.productId]
                  }
                  alt="Produk pesanan"
                  className="h-24 w-24 rounded-md border object-contain"
                />
                {selected.warehouseId && (
                  <div className="border-b pb-3 text-xs">
                    <p className="font-semibold">
                      {selected.shipmentId} · {selected.warehouseName}
                    </p>
                    <p className="mt-1">Asal: {selected.originAddress}</p>
                    <p className="mt-1">
                      Berat paket: {selected.parcelWeightKg} kg · Ongkir paket:{" "}
                      {rp(selected.shippingCost ?? 0)}
                    </p>
                  </div>
                )}
                <p className="text-xs">
                  Pembeli: {selected.buyer} · {phoneOf(selected.buyerPhone)}
                </p>
                <p className="text-xs">
                  Varian: {selected.variant ?? "—"} · Harga:{" "}
                  {rp(
                    selected.unitPrice ??
                      catalog.find((p) => p.id === selected.productId)?.price ??
                      0,
                  )}
                </p>
                <p className="font-medium">
                  {catalog.find((p) => p.id === selected.productId)?.name}
                </p>
                <p>
                  {selected.qty} barang · {rp(orderSubtotal(selected))}
                </p>
                {!!selected.voucherId && (
                  <div className="rounded-md border bg-brand-surface p-3 text-xs">
                    <p className="font-semibold">Voucher toko {selected.voucherCode}</p>
                    {!!selected.voucherDiscount && (
                      <p className="mt-1">Potongan harga −{rp(selected.voucherDiscount)}</p>
                    )}
                    {!!selected.shippingDiscount && (
                      <p className="mt-1">
                        Potongan ongkir −{rp(selected.shippingDiscount)} (ditanggung toko)
                      </p>
                    )}
                    <p className="mt-1">
                      Dasar fee Tabyte {rp(orderGoodsPaid(selected))} (harga jual − voucher toko,
                      tanpa ongkir)
                    </p>
                  </div>
                )}
                {selected.status !== "Dibatalkan" && (
                  <p className="text-xs text-muted-foreground">
                    Pendapatan toko{" "}
                    {rp(
                      orderEarning(
                        selected,
                        ret?.status === "Direfund" ? (ret.refund ?? orderGoodsPaid(selected)) : 0,
                      ),
                    )}{" "}
                    {isPickupOrder(selected) && !selected.standardPlatformFee
                      ? "(pickup historis tanpa fee platform)"
                      : selected.voucherId
                        ? `(harga setelah voucher − fee 5%${selected.shippingDiscount ? " − potongan ongkir" : ""})`
                        : "(subtotal − fee 5%)"}
                  </p>
                )}
                {selected.status === "Belum bayar" && (
                  <p className="text-xs">Stok direservasi · batas bayar {selected.payDeadline}</p>
                )}
                {selected.status === "Dibayar" && selected.type === "online" && (
                  <p className="text-xs">
                    Terima atau tolak dalam {SELLER_PROCESS_DAYS} hari kerja.
                  </p>
                )}
                {selected.type === "preorder" && selected.paidAt && (
                  <p className="text-xs">
                    Pre-Order · tenggat kirim{" "}
                    {addDays(
                      selected.paidAt,
                      (selected.poDays ?? 0) + (selected.poExtensionDays ?? 0),
                    )}{" "}
                    (bayar + {selected.poDays} hari)
                  </p>
                )}
                {selected.type === "preorder" &&
                  selected.status === "Diproses" &&
                  !selected.extensionUsed &&
                  !selected.extensionRequested && (
                    <form
                      className="flex items-end gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const days = Number(new FormData(e.currentTarget).get("days"));
                        if (!canRequestExtension(selected, days)) return;
                        requestExtension(selected.id, days);
                      }}
                    >
                      <Field label="Tambahan hari Pre-Order">
                        <Input name="days" type="number" min="1" required />
                      </Field>
                      <Button variant="outline" type="submit">
                        Minta perpanjangan
                      </Button>
                    </form>
                  )}
                {selected.status === "Siap diambil" && (
                  <p className="text-xs">
                    Kode ambil terkirim ke pembeli · batas ambil {PICKUP_WINDOW_DAYS} hari
                  </p>
                )}
                {(selected.status === "Sampai" || selected.status === "Terkirim") && (
                  <p className="text-xs">
                    Otomatis selesai {AUTO_COMPLETE_DAYS} hari setelah sampai.
                  </p>
                )}
                {selected.tracking && (
                  <a
                    className="block text-xs font-medium text-primary underline"
                    href={`https://cekresi.com/?noresi=${selected.tracking}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Lacak resi {selected.tracking}
                  </a>
                )}
                {selected.cancelRequested && selected.status === "Diproses" && (
                  <div className="space-y-2">
                    <p className="text-xs text-sale">
                      Pembeli meminta pembatalan: {selected.cancelRequested}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => denyCancellation(selected.id)}
                    >
                      Tolak permintaan pembatalan
                    </Button>
                  </div>
                )}
                {selected.reason && <p className="text-xs text-sale">Alasan: {selected.reason}</p>}
                {selected.recipient && (
                  <div className="space-y-1 border-t pt-3 text-xs">
                    <p className="font-semibold">
                      {isPickupOrder(selected) ? "Pengambil" : "Penerima"}:{" "}
                      {selected.recipient.name}
                    </p>
                    <p>{phoneOf(selected.recipient.phone)}</p>
                    <p className="break-words text-muted-foreground">
                      {selected.recipient.address}
                    </p>
                  </div>
                )}
                {(selected.recipient || selected.buyerPhone) && (
                  <SellerPhoneReveal order={selected} />
                )}
                {selected.status !== "Dibatalkan" && (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/pesanan">Lihat dari sisi pembeli</Link>
                  </Button>
                )}
                <ol className="flex flex-wrap gap-1 pt-2">
                  {(selected.type === "preorder" && isPickupOrder(selected)
                    ? ["Belum bayar", "Diproses", "Siap diambil", "Selesai"]
                    : FLOW[selected.type]
                  ).map((st) => (
                    <li
                      key={st}
                      className={`rounded px-2 py-1 text-[10px] ${st === selected.status ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {st}
                    </li>
                  ))}
                </ol>
              </div>
              {ret && (
                <div className="space-y-3 rounded-md border p-4 text-sm">
                  <div className="flex justify-between">
                    <b>Retur {ret.id}</b>
                    <Status>{ret.status}</Status>
                  </div>
                  <DocumentPreview
                    {...(ret.attachment ? { attachment: ret.attachment } : {})}
                    label="Video unboxing"
                  />
                  <p className="text-xs text-muted-foreground">
                    {ret.reason} · video unboxing {ret.evidence}
                    {ret.uncut ? " (tanpa cut)" : ""} ·{" "}
                    {ret.status === "Direfund" || ret.status === "Ditolak"
                      ? "dana sudah diselesaikan"
                      : "dana ditahan"}
                    {ret.returnShippingPayer
                      ? ` · ongkir balik ditanggung ${ret.returnShippingPayer}`
                      : ""}{" "}
                    · refund melalui metode asal (simulasi)
                  </p>
                  {ret.status === "Diajukan" && (
                    <div className="space-y-2">
                      <fieldset className="flex flex-wrap gap-4 text-xs">
                        <legend className="mb-1 font-medium">Ongkir kirim balik ditanggung</legend>
                        {(["pembeli", "seller"] as const).map((v) => (
                          <label key={v} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name="payer"
                              checked={payer === v}
                              onChange={() => setPayer(v)}
                            />
                            {v === "pembeli" ? "Pembeli" : "Seller (toko)"}
                          </label>
                        ))}
                      </fieldset>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            advanceReturn(ret.id, "setujui", { returnShippingPayer: payer });
                            toast.success("Retur disetujui");
                          }}
                        >
                          Setujui retur
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setRejectReturn(true)}>
                          Tolak
                        </Button>
                      </div>
                    </div>
                  )}
                  {rejectReturn && ret.status === "Diajukan" && (
                    <form
                      className="space-y-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const reason = String(new FormData(e.currentTarget).get("reason")).trim();
                        if (!reason) return;
                        if (advanceReturn(ret.id, "tolak", { decision: reason })) {
                          setRejectReturn(false);
                          toast("Retur diteruskan ke Webmaster");
                        }
                      }}
                    >
                      <Field label="Alasan menolak retur">
                        <Input name="reason" required />
                      </Field>
                      <Button type="submit" variant="outline">
                        Tolak & ajukan mediasi
                      </Button>
                    </form>
                  )}
                  {ret.status === "Disetujui" && (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/pesanan">Pembeli isi resi kirim balik</Link>
                    </Button>
                  )}
                  {ret.status === "Barang dikirim balik" && (
                    <form
                      className="space-y-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const d = new FormData(e.currentTarget);
                        const refund = Number(d.get("refund"));
                        const decision = String(d.get("reason"));
                        const error = validateRefund(refund, orderGoodsPaid(selected), decision);
                        if (error) {
                          toast.error(error);
                          return;
                        }
                        if (advanceReturn(ret.id, "terima-barang", { refund, decision }))
                          toast.success("Refund melalui metode asal (simulasi)");
                      }}
                    >
                      <p className="text-xs">Resi balik: {ret.tracking}</p>
                      <Field label="Jumlah refund (Rp)">
                        <Input
                          name="refund"
                          type="number"
                          min="1"
                          max={orderGoodsPaid(selected)}
                          defaultValue={orderGoodsPaid(selected)}
                          required
                        />
                      </Field>
                      <Field label="Alasan refund sebagian">
                        <Input name="reason" />
                      </Field>
                      <Button size="sm" type="submit">
                        Terima & cek barang → refund
                      </Button>
                    </form>
                  )}
                </div>
              )}
              {pending ? (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(pending, new FormData(e.currentTarget));
                  }}
                >
                  {pending === "kirim" ? (
                    <Field label="Nomor resi ekspedisi">
                      <Input name="tracking" required />
                    </Field>
                  ) : pending === "tolak" ? (
                    <Field label="Alasan penolakan">
                      <Input name="reason" />
                    </Field>
                  ) : pending === "ajukan-retur" ? (
                    <>
                      <Field label="Alasan retur">
                        <select
                          name="rreason"
                          className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                        >
                          <option value="">Pilih alasan</option>
                          <option>Rusak/cacat</option>
                          <option>Tidak sesuai deskripsi</option>
                          <option>Barang kurang</option>
                          <option>Salah kirim</option>
                        </select>
                      </Field>
                      <Field label="Video unboxing (wajib, tanpa cut)">
                        <Input name="video" type="file" accept="video/*" />
                      </Field>
                      <label className="flex items-start gap-2 text-xs">
                        <input type="checkbox" name="uncut" className="mt-0.5" />
                        Saya menyatakan video direkam utuh sejak paket masih tersegel, tanpa jeda
                        atau potongan.
                      </label>
                    </>
                  ) : (
                    <Field label="Kode ambil dari pembeli">
                      <Input
                        name="code"
                        aria-label="Kode ambil dari pembeli"
                        autoComplete="off"
                        required
                      />
                    </Field>
                  )}
                  {error && <p className="text-xs text-sale">{error}</p>}
                  <div className="flex gap-2">
                    <Button type="submit">Konfirmasi</Button>
                    <Button type="button" variant="ghost" onClick={() => setPending(null)}>
                      Batal
                    </Button>
                  </div>
                  {pending === "serahkan" && (
                    <p className="text-[10px] text-muted-foreground">
                      Kode tersedia pada receipt milik pembeli, bukan ditampilkan kepada seller.
                    </p>
                  )}
                </form>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {actions.map((a) => (
                    <Button
                      key={a}
                      size="sm"
                      variant={
                        a === "tolak" || a.startsWith("lewat") || a === "ajukan-retur"
                          ? "outline"
                          : a === "bayar" || a === "selesai"
                            ? "secondary"
                            : "default"
                      }
                      onClick={() =>
                        a === "kirim" || a === "tolak" || a === "serahkan" || a === "ajukan-retur"
                          ? setPending(a)
                          : run(a)
                      }
                    >
                      {a === "kirim" && <Truck />}
                      {ACTION_LABEL[a]}
                    </Button>
                  ))}
                  {!actions.length && !ret && (
                    <p className="text-sm text-muted-foreground">
                      Tidak ada aksi untuk status ini.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function Profile() {
  const { shop } = usePrototype();
  if (!shop) return null;
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / IDENTITAS" title="Profil toko" />
      <ProfileForm key={shop.id} shop={shop} />
    </>
  );
}
function Business() {
  const { shop } = usePrototype();
  if (!shop) return null;
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / VERIFIKASI" title="Info usaha" />
      <div className="mb-5">
        <Status>{shop.status}</Status>
      </div>
      <dl className="grid max-w-3xl gap-5 border-y py-5 sm:grid-cols-2">
        {[
          ["Nama toko", shop.name],
          ["Jenis usaha", shop.businessType],
          ["Nama perusahaan / legal", shop.legalName],
          ["Alamat legal", shop.legalAddress ?? "—"],
          ["NPWP", shop.npwp],
          ["NITKU", shop.nitku ?? "—"],
          ["Verifikator", shop.verifiedBy ?? "Belum diverifikasi"],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-2 break-words text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 max-w-3xl divide-y">
        {shop.documents.map((doc) => (
          <details key={doc} className="py-4">
            <summary className="cursor-pointer text-sm font-medium">
              {doc} ·{" "}
              {shop.reviewedDocs?.includes(doc) || ["Aktif", "Terverifikasi"].includes(shop.status)
                ? "Disetujui"
                : "Menunggu review"}
            </summary>
            <div className="mt-3">
              <DocumentPreview
                {...(shop.uploads?.[doc] ? { attachment: shop.uploads[doc] } : {})}
                label={doc}
              />
            </div>
          </details>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">
        Perubahan data legal melalui Webmaster. Pengajuan dan revisi dokumen dilakukan saat
        onboarding.
      </p>
    </>
  );
}
function Finance() {
  const {
    myWithdrawals: withdrawals,
    submitWithdrawal,
    myAccounts: accounts,
    setAccounts,
    myMutations: mutations,
    available,
    held,
    locked,
    shop,
    log,
    notify,
  } = usePrototype();
  const mine = accounts;
  const [open, setOpen] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const verified = mine.filter((a) => a.status === "Terverifikasi");
  const [proof, setProof] = useState<Attachment | null>(null);
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [password, setPassword] = useState("");
  const running = withdrawals.some((w) => w.status === "Diajukan");
  const chosen = mine.find(
    (a) => a.id === (accountId || verified.find((a) => a.primary)?.id || verified[0]?.id),
  );
  const error = amount
    ? validateWithdrawal({
        amount: Number(amount),
        available,
        account: chosen,
        hasRunning: running,
      })
    : null;
  const remove = (a: Account) => {
    const why = withdrawals.some((w) => w.status === "Diajukan" && w.accountId === a.id)
      ? "Rekening sedang dipakai penarikan."
      : canDeleteAccount(a, mine, running);
    if (why) {
      toast.error(why);
      return;
    }
    setAccounts((as) => {
      const rest = as.filter((x) => x.id !== a.id);
      return a.primary
        ? rest.map((x, i) =>
            x.shop === a.shop &&
            x.status === "Terverifikasi" &&
            i === rest.findIndex((y) => y.shop === a.shop && y.status === "Terverifikasi")
              ? { ...x, primary: true }
              : x,
          )
        : rest;
    });
    log(`Rekening ${a.bank} ${a.number} dihapus`);
    toast.success("Rekening dihapus");
  };
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / KEUANGAN" title="Saldo & rekening" />
      <SellerEntityRequest />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Saldo tersedia" value={rp(available)} note="Bisa ditarik" icon={Wallet} />
        <Stat label="Saldo tertunda" value={rp(held)} note="Cair saat pesanan Selesai" />
        <Stat
          label="Dalam proses penarikan"
          value={rp(locked)}
          note="Dana dikunci"
          icon={CreditCard}
        />
      </div>
      <div className="my-6 flex flex-wrap gap-3">
        <Button
          variant="coral"
          disabled={running}
          onClick={() => {
            setAmount("");
            setPassword("");
            setOpen(true);
          }}
        >
          <Wallet />
          Tarik saldo
        </Button>
        <Button
          variant="outline"
          disabled={!canAddAccount(mine)}
          onClick={() => {
            setProof(null);
            setBankOpen(true);
          }}
        >
          <Plus />
          Tambah rekening
        </Button>
        {running && (
          <span className="self-center text-xs text-muted-foreground">
            Satu penarikan berjalan per toko.
          </span>
        )}
        {!canAddAccount(mine) && (
          <span className="self-center text-xs text-muted-foreground">
            Maksimal {MAX_ACCOUNTS} rekening.
          </span>
        )}
      </div>
      <h2 className="mb-4 font-bold">Rekening penarikan</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {mine.map((a) => (
          <div key={a.id} className="rounded-lg border bg-card p-5">
            <div className="flex justify-between gap-2">
              <b>
                {a.bank}
                {a.primary && <span className="ml-2 text-[10px] text-primary">UTAMA</span>}
              </b>
              <Status>{a.status}</Status>
            </div>
            <p className="mt-5 font-semibold">
              {a.number.length > 4 ? `•••• ${a.number.slice(-4)}` : a.number}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {a.name}
              {a.nameMismatch && " · nama beda dengan nama legal"}
            </p>
            {a.reason && <p className="mt-1 text-xs text-sale">{a.reason}</p>}
            <div className="mt-3 flex gap-1">
              {!a.primary && a.status === "Terverifikasi" && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setAccounts((as) =>
                      as.map((x) =>
                        (x.shopId ? x.shopId === a.shopId : x.shop === a.shop)
                          ? { ...x, primary: x.id === a.id }
                          : x,
                      ),
                    );
                    log(`Rekening utama ${a.shop}: ${a.bank}`);
                  }}
                >
                  <Star />
                  Jadikan utama
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Hapus rekening ${a.bank}`}
                disabled={
                  !!canDeleteAccount(a, mine, running) ||
                  withdrawals.some((w) => w.status === "Diajukan" && w.accountId === a.id)
                }
                onClick={() => remove(a)}
              >
                <Trash2 />
                Hapus
              </Button>
            </div>
          </div>
        ))}
      </div>
      <AccountStatement />
      <h2 className="mb-4 mt-8 font-bold">Riwayat penarikan</h2>
      <div className="overflow-x-auto border-y bg-background">
        <table>
          <thead>
            <tr>
              <th>Pengajuan</th>
              <th>Rekening tujuan</th>
              <th>Tgl pengajuan</th>
              <th>Tgl completed</th>
              <th>Jumlah</th>
              <th>Status</th>
              <th>Ref. transfer</th>
            </tr>
          </thead>
          <tbody>
            {withdrawals.map((w) => (
              <tr key={w.id}>
                <td>{w.id}</td>
                <td>
                  {w.bankSnapshot?.bank ?? mine.find((a) => a.id === w.accountId)?.bank}
                  <p className="text-xs">{w.bankSnapshot?.number ?? "—"}</p>
                  <p className="text-xs">{w.bankSnapshot?.name ?? "—"}</p>
                </td>
                <td>{formatDate(w.requestedAt)}</td>
                <td>{formatDate(w.completedAt)}</td>
                <td className="whitespace-nowrap">{rp(w.amount)}</td>
                <td>
                  <Status>{w.status}</Status>
                  {w.reason && <p className="mt-1 text-[10px] text-sale">{w.reason}</p>}
                </td>
                <td>
                  {w.ref ?? "—"}
                  {w.proof && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-primary">
                        Bukti transfer
                      </summary>
                      <DocumentPreview attachment={w.proof} label="Bukti transfer" />
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!withdrawals.length && <Empty label="Belum ada penarikan" />}
      </div>
      <h2 className="mb-4 mt-8 font-bold">Mutasi saldo</h2>
      <div className="overflow-x-auto border-y bg-background">
        <table>
          <thead>
            <tr>
              <th>Tipe</th>
              <th>Keterangan</th>
              <th>Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {mutations.map((m) => (
              <tr key={m.id}>
                <td>{m.type}</td>
                <td>{m.note}</td>
                <td
                  className={`whitespace-nowrap font-semibold ${m.amount < 0 ? "text-sale" : "text-success"}`}
                >
                  {m.amount < 0 ? "−" : "+"}
                  {rp(Math.abs(m.amount))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Tarik saldo</DialogTitle>
          <DialogDescription>
            Saldo tersedia {rp(available)} · minimal {rp(MIN_WITHDRAWAL)} · biaya gratis.
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                !amount ||
                !chosen ||
                !password ||
                validateWithdrawal({
                  amount: Number(amount),
                  available,
                  account: chosen,
                  hasRunning: running,
                })
              )
                return;
              const error = submitWithdrawal(Number(amount), chosen.id, password);
              if (error) {
                toast.error(error);
                return;
              }
              setOpen(false);
              toast.success("Penarikan diajukan · diproses maks. 1×24 jam kerja");
            }}
          >
            <Field label="Jumlah (Rp)">
              <div className="flex gap-2">
                <Input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  type="number"
                  inputMode="numeric"
                  aria-invalid={!!error}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAmount(String(available))}
                >
                  Tarik semua
                </Button>
              </div>
            </Field>
            {error && (
              <p role="alert" className="text-xs text-sale">
                {error}
              </p>
            )}
            <Field label="Rekening tujuan">
              <select
                value={chosen?.id ?? ""}
                onChange={(e) => setAccountId(e.target.value)}
                className={sel}
              >
                {verified.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.bank} · {a.number}
                    {a.primary ? " (utama)" : ""}
                  </option>
                ))}
              </select>
            </Field>
            {amount && !error && (
              <p className="text-sm">
                Diterima di rekening: <b>{rp(Number(amount))}</b>
              </p>
            )}
            <Field label="Kata sandi akun">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <Button
              type="submit"
              className="w-full"
              disabled={!!error || !amount || !password || !chosen}
            >
              Ajukan penarikan
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={bankOpen} onOpenChange={setBankOpen}>
        <DialogContent>
          <DialogTitle>Tambah rekening</DialogTitle>
          <DialogDescription>
            Diverifikasi finance maks. 1×24 jam kerja sebelum bisa dipakai.
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const name = String(d.get("name")).trim();
              if (!proof || !canAddAccount(mine)) {
                toast.error("Unggah bukti rekening dan periksa batas rekening.");
                return;
              }
              setAccounts((a) => [
                ...a,
                {
                  id: `AC-${Date.now()}`,
                  shop: shop?.name ?? "",
                  shopId: shop?.id ?? "",
                  bank: String(d.get("bank")),
                  name,
                  number: String(d.get("number")),
                  status: "Menunggu verifikasi",
                  primary: false,
                  nameMismatch: !namesMatch(name, shop?.legalName ?? ""),
                  proof: proof.name,
                  attachment: proof,
                },
              ]);
              log("Rekening penarikan baru diajukan · notifikasi keamanan prototipe");
              notify(`${shop?.name}: rekening baru menunggu Finance`);
              setBankOpen(false);
              setProof(null);
              toast.success("Rekening menunggu verifikasi");
            }}
          >
            <Field label="Bank">
              <select name="bank" className={sel}>
                {["BCA", "Mandiri", "BNI", "BRI", "CIMB Niaga", "Permata"].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Field>
            <Field label="Nama pemilik">
              <Input name="name" required />
            </Field>
            <Field label="Nomor rekening">
              <Input name="number" inputMode="numeric" pattern="[0-9]+" required />
            </Field>
            <DocumentInput
              label="Bukti rekening (JPG/PNG/PDF, maks. 4 MB)"
              bankProof
              {...(proof ? { value: proof } : {})}
              onChange={setProof}
            />
            <Field label="Kata sandi akun">
              <Input type="password" required autoComplete="current-password" />
            </Field>
            <Button type="submit">Simpan rekening</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
