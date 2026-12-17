import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  Store,
  FileCheck,
  Wallet,
  Scale,
  Search,
  Plus,
  ArrowUpRight,
  Check,
  X,
  ShieldCheck,
  Send,
  Ban,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype } from "@/lib/prototype";
import { formatDate } from "@/lib/commerce";
import { rp } from "@/lib/store-data";
import type { Shop } from "@/lib/prototype-data";
import { orderSubtotal, orderGoodsPaid } from "@/lib/prototype";
import {
  REQUIRED_DOCS,
  maskNpwp,
  validateSubdomain,
  validateRefund,
  verificationMissing,
  belongsToShop,
} from "@/lib/workflow";
import { PageTitle, PortalLayout, SectionLink, Stat, Status, Empty } from "./shared";
import { Field } from "./shop-setup";
import { DocumentPreview } from "./documents";
import { AdminPhoneRequests } from "./phone-reveal";
import { AdminEntityRequests } from "./dual-entities";

export function AdminPage({ section = "" }: { section?: string }) {
  return (
    <PortalLayout mode="admin" section={section}>
      {section === "stores" || section === "verif" ? (
        <Shops review={section === "verif"} />
      ) : section === "withdrawals" ? (
        <Withdrawals />
      ) : section === "entities" ? (
        <AdminEntityRequests />
      ) : section === "accounts" ? (
        <Accounts />
      ) : section === "disputes" ? (
        <Disputes />
      ) : section === "phone" ? (
        <AdminPhoneRequests />
      ) : section === "audit" ? (
        <Audit />
      ) : (
        <Dashboard />
      )}
    </PortalLayout>
  );
}
function Dashboard() {
  const { shops, withdrawals, accounts, orders, audit } = usePrototype();
  const pending = shops.filter((s) => s.status === "Menunggu verifikasi");
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / OPERASIONAL" title="Ringkasan platform">
        <span className="text-xs text-muted-foreground">Data contoh</span>
      </PageTitle>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          label="Toko"
          value={String(shops.length)}
          note={`${shops.filter((s) => s.status === "Aktif").length} toko aktif`}
          icon={Store}
        />
        <Stat
          label="Verifikasi usaha"
          value={String(pending.length)}
          note="Menunggu peninjauan"
          icon={FileCheck}
        />
        <Stat
          label="Penarikan"
          value={String(withdrawals.filter((w) => w.status === "Diajukan").length)}
          note="Pengajuan perlu ditinjau"
          icon={Wallet}
        />
        <Stat
          label="Rekening penjual"
          value={String(accounts.filter((a) => a.status === "Menunggu verifikasi").length)}
          note="Menunggu verifikasi"
          icon={ShieldCheck}
        />
      </div>
      <section className="mt-7 grid gap-8 border-y bg-background py-6 sm:px-6 xl:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="mb-5 flex justify-between">
            <h2 className="font-bold">Antrean verifikasi</h2>
            <SectionLink mode="admin" section="verif">
              Tinjau semua
            </SectionLink>
          </div>
          {pending.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 border-b py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                  <Store className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{s.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {s.owner} · {s.city}
                  </p>
                </div>
              </div>
              <Status>{s.status}</Status>
            </div>
          ))}
        </div>
        <div className="border-t pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
          <p className="text-xs text-muted-foreground">Nilai transaksi barang</p>
          <p className="mt-3 text-3xl font-bold text-primary">
            {rp(
              orders
                .filter((o) => o.status === "Selesai")
                .reduce((a, o) => a + orderSubtotal(o), 0),
            )}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Pesanan selesai</p>
          <div className="mt-7 flex items-center gap-3 border-t pt-5">
            <Scale className="h-5 w-5 text-coral" />
            <SectionLink mode="admin" section="disputes">
              Tinjau sengketa retur
            </SectionLink>
          </div>
        </div>
      </section>
      <h2 className="mb-4 mt-8 font-bold">Aktivitas terbaru</h2>
      {audit.slice(0, 4).map((a, i) => (
        <div key={`${a}-${i}`} className="flex items-center gap-3 border-b py-4 text-xs">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
          {a}
        </div>
      ))}
    </>
  );
}
const sel = "h-10 w-full rounded-md border bg-background px-3 text-sm";
function Reason({ name = "reason", label = "Alasan (wajib)" }: { name?: string; label?: string }) {
  return (
    <Field label={label}>
      <textarea
        name={name}
        required
        rows={2}
        className="w-full rounded-md border bg-background p-3 text-sm"
      />
    </Field>
  );
}
function Shops({ review }: { review: boolean }) {
  const { shops, setShops, log, notify, goLiveFor, setActiveShopId, orders } = usePrototype();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<"" | "reject" | "suspend" | "revoke">("");
  const [preview, setPreview] = useState<string | null>(null);
  const selected = shops.find((s) => s.id === selectedId) ?? null;
  const visible = shops.filter(
    (s) =>
      (!review || s.status === "Menunggu verifikasi" || s.status === "Perlu revisi") &&
      `${s.name} ${s.owner}`.toLowerCase().includes(search.toLowerCase()),
  );
  const update = (patch: Partial<Shop>, text: string) => {
    if (!selected) return;
    setShops((s) => s.map((p) => (p.id === selected.id ? { ...p, ...patch } : p)));
    log(`${selected.name}: ${text} · oleh Admin Tabyte`);
    notify(`${selected.name}: ${text}`);
    toast.success("Keputusan tersimpan");
  };
  const addShop = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const sub = String(d.get("sub")).trim().toLowerCase();
    const error = validateSubdomain(
      sub,
      shops.map((s) => s.id),
    );
    if (error) {
      toast.error(error);
      return;
    }
    const shop: Shop = {
      id: sub,
      name: String(d.get("name")),
      owner: String(d.get("owner")),
      email: String(d.get("email")),
      city: "",
      status: "Undangan terkirim",
      description: "",
      businessType: "Perorangan",
      legalName: "",
      npwp: "",
      documents: [],
      profileComplete: false,
      midtransSubId: "",
      whatsapp: String(d.get("wa")),
      setupRequired: true,
    };
    setShops((s) => [...s, shop]);
    log(`Toko ${shop.name} dibuat · undangan simulasi ke ${shop.email} · Admin Tabyte`);
    notify(`${shop.name}: undangan untuk ${shop.email}`);
    setAdding(false);
    toast.success("Toko dibuat (Belum aktif) · undangan terkirim");
  };
  const missing = selected
    ? verificationMissing(selected.businessType, selected.documents, selected.reviewedDocs ?? [])
    : [];
  const golive = selected ? goLiveFor(selected) : [];
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / TOKO" title={review ? "Verifikasi usaha" : "Semua toko"}>
        {!review && (
          <Button variant="coral" onClick={() => setAdding(true)}>
            <Plus />
            Onboarding toko
          </Button>
        )}
      </PageTitle>
      <div className="relative mb-5 max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari toko"
          placeholder="Cari toko atau pemilik"
          className="bg-background pl-9"
        />
      </div>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[680px]">
          <thead>
            <tr>
              <th>Toko</th>
              <th>Pemilik</th>
              <th>NPWP</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.id}>
                <td>
                  <b>{s.name}</b>
                  <p className="mt-1 text-[10px] text-muted-foreground">{s.id}.tabyte.id</p>
                </td>
                <td>
                  {s.owner}
                  <p className="mt-1 text-[10px] text-muted-foreground">{s.email}</p>
                </td>
                <td className="font-mono text-xs">{s.npwp ? maskNpwp(s.npwp) : "—"}</td>
                <td>
                  <Status>{s.status}</Status>
                </td>
                <td>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedId(s.id);
                      setMode("");
                      setPreview(null);
                    }}
                  >
                    Tinjau
                    <ArrowUpRight />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <Empty label="Tidak ada toko dalam antrean" />}
      </div>
      <Dialog
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setSelectedId(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>{selected?.name}</DialogTitle>
          <DialogDescription>
            {selected?.businessType} · {selected?.legalName || "Nama legal belum diisi"}
          </DialogDescription>
          {selected && (
            <>
              <div className="flex items-center gap-2">
                <Status>{selected.status}</Status>
                {selected.verifiedBy && (
                  <span className="text-[10px] text-muted-foreground">
                    Diverifikasi oleh {selected.verifiedBy}
                  </span>
                )}
              </div>
              <div className="space-y-3 border-y py-4">
                <p className="text-xs font-semibold">Checklist pemeriksaan dokumen</p>
                {REQUIRED_DOCS[selected.businessType].map((doc) => (
                  <div key={doc} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          aria-label={`Dokumen ${doc} sesuai`}
                          disabled={
                            selected.status !== "Menunggu verifikasi" ||
                            !selected.documents.includes(doc)
                          }
                          checked={selected.reviewedDocs?.includes(doc) ?? false}
                          onChange={(e) =>
                            update(
                              {
                                reviewedDocs: e.target.checked
                                  ? [...(selected.reviewedDocs ?? []), doc]
                                  : (selected.reviewedDocs ?? []).filter((d) => d !== doc),
                              },
                              `${doc}: ${e.target.checked ? "sesuai" : "belum sesuai"}`,
                            )
                          }
                        />
                        {doc}
                      </label>
                      {selected.documents.includes(doc) ? (
                        <Button size="sm" variant="ghost" onClick={() => setPreview(doc)}>
                          <Eye />
                          Preview {doc}
                        </Button>
                      ) : (
                        <span className="text-xs text-sale">Belum diunggah</span>
                      )}
                    </div>
                  </div>
                ))}
                {preview && (
                  <DocumentPreview
                    key={preview}
                    {...(selected.uploads?.[preview]
                      ? { attachment: selected.uploads[preview] }
                      : {})}
                    label={preview}
                  />
                )}
              </div>
              {!review && (
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="font-semibold">Akses menu Customers</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Menu Customers hanya muncul di Seller Center toko ini bila dibuka.
                    </span>
                  </span>
                  <Switch
                    aria-label="Akses menu Customers"
                    checked={selected.customersEnabled ?? false}
                    onCheckedChange={(v) =>
                      update(
                        { customersEnabled: v },
                        `akses menu Customers ${v ? "dibuka" : "ditutup"}`,
                      )
                    }
                  />
                </label>
              )}
              {!review && (
                <details className="border-y py-3">
                  <summary className="cursor-pointer text-sm font-semibold">
                    Detail pembeli & pengiriman
                  </summary>
                  <div className="divide-y">
                    {orders
                      .filter((o) => belongsToShop(o, selected.id))
                      .map((o) => (
                        <div key={o.id} className="space-y-1 py-3 text-xs">
                          <p className="font-semibold">
                            {o.invoiceId ?? o.id} · {o.buyer}
                          </p>
                          <p>Telepon pembeli: {o.buyerPhone ?? "Belum tersedia"}</p>
                          <p>Penerima: {o.recipient?.name ?? o.buyer}</p>
                          <p>Telepon penerima: {o.recipient?.phone ?? "Belum tersedia"}</p>
                          <p className="break-words">
                            {o.recipient?.address ?? "Alamat belum tersedia"}
                          </p>
                          {o.shipmentId && (
                            <p>
                              {o.shipmentId} · {o.warehouseName} ·{" "}
                              {o.tracking || "Resi belum tersedia"}
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                </details>
              )}
              {selected.status === "Undangan terkirim" && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => update({}, "undangan simulasi dikirim ulang")}
                  >
                    <Send />
                    Kirim ulang undangan
                  </Button>
                  <Button asChild onClick={() => setActiveShopId(selected.id)}>
                    <Link to="/onboarding">Buka undangan seller</Link>
                  </Button>
                </div>
              )}
              {selected.status === "Menunggu verifikasi" &&
                (mode === "reject" ? (
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      const reasons = Object.fromEntries(
                        REQUIRED_DOCS[selected.businessType]
                          .map((doc) => [doc, String(d.get(doc) ?? "").trim()])
                          .filter(([, reason]) => reason),
                      );
                      if (!Object.keys(reasons).length) {
                        toast.error("Isi alasan untuk minimal satu dokumen.");
                        return;
                      }
                      const reason = Object.entries(reasons)
                        .map(([doc, r]) => `${doc}: ${r}`)
                        .join("; ");
                      update(
                        {
                          status: "Perlu revisi",
                          reason,
                          documentReasons: reasons,
                          reviewedDocs: (selected.reviewedDocs ?? []).filter(
                            (doc) => !reasons[doc],
                          ),
                        },
                        `verifikasi perlu revisi (${reason})`,
                      );
                      setMode("");
                    }}
                  >
                    {REQUIRED_DOCS[selected.businessType].map((doc) => (
                      <Field key={doc} label={`Alasan revisi ${doc}`}>
                        <Input name={doc} />
                      </Field>
                    ))}
                    <Button type="submit" variant="outline">
                      Kirim penolakan
                    </Button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    {missing.length > 0 && (
                      <p className="text-xs text-sale">Unggah dan periksa: {missing.join(", ")}</p>
                    )}
                    <div className="flex gap-3">
                      <Button
                        className="flex-1"
                        disabled={missing.length > 0}
                        onClick={() => {
                          if (
                            verificationMissing(
                              selected.businessType,
                              selected.documents,
                              selected.reviewedDocs ?? [],
                            ).length
                          )
                            return;
                          update(
                            {
                              status: "Terverifikasi",
                              verifiedBy: "Admin Tabyte",
                              reason: undefined,
                              documentReasons: {},
                            },
                            "usaha terverifikasi",
                          );
                        }}
                      >
                        <Check />
                        Setujui
                      </Button>
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setMode("reject")}
                      >
                        <X />
                        Tolak
                      </Button>
                    </div>
                  </div>
                ))}
              {(selected.status === "Terverifikasi" || selected.status === "Aktif") && (
                <form
                  className="flex items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = String(new FormData(e.currentTarget).get("sub"));
                    update({ midtransSubId: v }, "Midtrans Sub ID diisi");
                  }}
                >
                  <Field label="Midtrans Sub ID">
                    <Input name="sub" defaultValue={selected.midtransSubId} required />
                  </Field>
                  <Button type="submit" variant="outline">
                    Simpan
                  </Button>
                </form>
              )}
              {selected.status === "Terverifikasi" && (
                <div className="space-y-2">
                  <p className="text-xs text-sale">Toko pembeli belum aktif: {golive.join(", ")}</p>
                  <p className="text-xs text-muted-foreground">
                    Seller Center tersedia sejak undangan diterima. Seller dapat mengunggah produk
                    sebelum toko aktif.
                  </p>
                  <Button asChild variant="outline" onClick={() => setActiveShopId(selected.id)}>
                    <Link to="/seller/$section" params={{ section: "products" }}>
                      Siapkan produk di Seller Center
                    </Link>
                  </Button>
                </div>
              )}
              {(selected.status === "Aktif" || selected.status === "Terverifikasi") &&
                (mode === "suspend" || mode === "revoke" ? (
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const r = String(new FormData(e.currentTarget).get("reason")).trim();
                      if (!r) return;
                      update(
                        mode === "suspend"
                          ? { status: "Ditangguhkan", reason: r }
                          : { status: "Perlu revisi", reason: r, verifiedBy: undefined },
                        `${mode === "suspend" ? "ditangguhkan" : "verifikasi dicabut"} (${r})`,
                      );
                      setMode("");
                    }}
                  >
                    <Reason />
                    <Button type="submit" variant="outline">
                      Konfirmasi {mode === "suspend" ? "tangguhkan" : "cabut verifikasi"}
                    </Button>
                  </form>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setMode("suspend")}>
                      <Ban />
                      Tangguhkan
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setMode("revoke")}>
                      <X />
                      Cabut verifikasi
                    </Button>
                  </div>
                ))}
              {selected.status === "Ditangguhkan" && (
                <Button
                  variant="outline"
                  onClick={() =>
                    update(
                      {
                        status: selected.verifiedBy ? "Terverifikasi" : "Perlu revisi",
                        reason: undefined,
                      },
                      "penangguhan dicabut · kesiapan diperiksa ulang",
                    )
                  }
                >
                  Aktifkan kembali
                </Button>
              )}
              {selected.status !== "Undangan terkirim" && (
                <Button asChild variant="outline" onClick={() => setActiveShopId(selected.id)}>
                  <Link to="/seller">Buka Seller Center toko ini</Link>
                </Button>
              )}
              {selected.customDomain && (
                <p className="text-xs">
                  Domain: {selected.customDomain} · {selected.domainStatus}
                </p>
              )}
              {selected.reason && (
                <p className="text-xs text-muted-foreground">Alasan terakhir: {selected.reason}</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogTitle>Onboarding toko</DialogTitle>
          <DialogDescription>
            Toko dibuat berstatus Belum aktif dan undangan dikirim ke pemilik.
          </DialogDescription>
          <form className="space-y-4" onSubmit={addShop}>
            <Field label="Nama toko">
              <Input name="name" required />
            </Field>
            <Field label="Subdomain (tidak bisa diubah)">
              <Input name="sub" required pattern="[a-z0-9-]{3,30}" />
            </Field>
            <Field label="Nama pemilik">
              <Input name="owner" required />
            </Field>
            <Field label="Email pemilik">
              <Input name="email" type="email" required />
            </Field>
            <Field label="WhatsApp">
              <Input name="wa" inputMode="tel" required />
            </Field>
            <Button type="submit" className="w-full">
              Buat toko & kirim undangan
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
function Withdrawals() {
  const { withdrawals, accounts, shops, finishWithdrawal } = usePrototype();
  const [id, setId] = useState<string | null>(null);
  const [mode, setMode] = useState<"pay" | "reject">("pay");
  const w = withdrawals.find((x) => x.id === id);
  const acc = w && accounts.find((a) => a.id === w.accountId);
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / KEUANGAN" title="Penarikan saldo" />
      <p className="mb-4 text-xs text-muted-foreground">
        Perlu diproses: {withdrawals.filter((x) => x.status === "Diajukan").length} · maks. 1×24 jam
        kerja
      </p>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[640px]">
          <thead>
            <tr>
              <th>Pengajuan</th>
              <th>Toko / Perusahaan</th>
              <th>Rekening tujuan</th>
              <th>Tgl pengajuan</th>
              <th>Tgl completed</th>
              <th>Jumlah</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {withdrawals.map((x) => (
              <tr key={x.id}>
                <td>
                  {x.id}
                  {x.ref && <p className="text-[10px] text-muted-foreground">Ref {x.ref}</p>}
                </td>
                <td>
                  {x.shop}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {x.legalName ??
                      shops.find((s) => s.id === x.shopId || s.name === x.shop)?.legalName ??
                      "—"}
                  </p>
                </td>
                <td>
                  {x.bankSnapshot?.bank ?? accounts.find((a) => a.id === x.accountId)?.bank ?? "—"}
                  <p className="text-xs">
                    {x.bankSnapshot?.number ??
                      accounts.find((a) => a.id === x.accountId)?.number ??
                      "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    A/N{" "}
                    {x.bankSnapshot?.name ??
                      accounts.find((a) => a.id === x.accountId)?.name ??
                      "—"}
                  </p>
                </td>
                <td className="text-xs">{formatDate(x.requestedAt)}</td>
                <td className="text-xs">{formatDate(x.completedAt)}</td>
                <td className="whitespace-nowrap font-semibold">{rp(x.amount)}</td>
                <td>
                  <Status>{x.status}</Status>
                  {x.reason && (
                    <p className="mt-1 text-xs text-sale">
                      {x.reason} · {formatDate(x.rejectedAt)}
                    </p>
                  )}
                </td>
                <td>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setId(x.id);
                      setMode("pay");
                    }}
                  >
                    Detail
                  </Button>
                  {x.status === "Diajukan" && (
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        onClick={() => {
                          setId(x.id);
                          setMode("pay");
                        }}
                      >
                        <Check />
                        Proses
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setId(x.id);
                          setMode("reject");
                        }}
                      >
                        <X />
                        Tolak
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!withdrawals.length && <Empty label="Belum ada penarikan diajukan" />}
      </div>
      <Dialog
        open={!!w}
        onOpenChange={(v) => {
          if (!v) setId(null);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {mode === "pay" ? "Transfer penarikan" : "Tolak penarikan"} {w?.id}
          </DialogTitle>
          <DialogDescription>
            {w?.shop} · {w && rp(w.amount)} →{" "}
            {acc ? `${acc.bank} ${acc.number} (${acc.status})` : "rekening tidak ditemukan"}
          </DialogDescription>
          {w && (
            <div className="space-y-2 border-y py-3 text-sm">
              <p>{w.legalName ?? "—"}</p>
              <p>
                {w.bankSnapshot?.bank} · {w.bankSnapshot?.number} · A/N {w.bankSnapshot?.name}
              </p>
              <p>Pengajuan: {formatDate(w.requestedAt)}</p>
              <p>Completed: {formatDate(w.completedAt)}</p>
              {w.ref && <p>Ref: {w.ref}</p>}
              {w.reason && <p>{w.reason}</p>}
              {w.proof && <DocumentPreview attachment={w.proof} label="Bukti transfer" />}
            </div>
          )}
          {w?.status === "Diajukan" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                let error: string | null;
                if (mode === "pay") {
                  const file = d.get("proof");
                  if (!(file instanceof File)) {
                    toast.error("Bukti transfer wajib diunggah.");
                    return;
                  }
                  error = finishWithdrawal(w.id, { paid: true, ref: String(d.get("ref")), file });
                } else
                  error = finishWithdrawal(w.id, { paid: false, reason: String(d.get("reason")) });
                if (error) {
                  toast.error(error);
                  return;
                }
                setId(null);
                toast.success("Penarikan diperbarui");
              }}
            >
              {mode === "pay" ? (
                <>
                  <Field label="Ref. transfer">
                    <Input name="ref" required />
                  </Field>
                  <Field label="Bukti transfer">
                    <Input name="proof" type="file" accept=".pdf,.jpg,.jpeg,.png" required />
                  </Field>
                </>
              ) : (
                <Reason />
              )}
              <Button
                type="submit"
                className="w-full"
                disabled={mode === "pay" && acc?.status !== "Terverifikasi"}
              >
                {mode === "pay" ? "Tandai Dibayar" : "Tolak & kembalikan dana"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function Accounts() {
  const { accounts, setAccounts, log, notify } = usePrototype();
  const [tab, setTab] = useState("Menunggu verifikasi");
  const [id, setId] = useState<string | null>(null);
  const [reject, setReject] = useState(false);
  const a = accounts.find((x) => x.id === id);
  const tabs = ["Menunggu verifikasi", "Terverifikasi", "Ditolak"];
  const set = (patch: Partial<(typeof accounts)[number]>, text: string) => {
    if (!a) return;
    setAccounts((as) => as.map((p) => (p.id === a.id ? { ...p, ...patch } : p)));
    log(`Rekening ${a.bank} ${a.shop}: ${text} · Admin Finance`);
    notify(`${a.shop}: rekening ${a.bank} ${text}`);
    setId(null);
    toast.success("Rekening diperbarui");
  };
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / KEUANGAN" title="Rekening penjual" />
      <div className="mb-5 flex flex-wrap gap-1">
        {tabs.map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? "secondary" : "ghost"}
            onClick={() => setTab(t)}
          >
            {t}{" "}
            <span className="text-[10px] text-muted-foreground">
              {accounts.filter((x) => x.status === t).length}
            </span>
          </Button>
        ))}
      </div>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[640px]">
          <thead>
            <tr>
              <th>Toko</th>
              <th>Bank</th>
              <th>Pemilik / Rekening</th>
              <th>Nama beda</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {accounts
              .filter((x) => x.status === tab)
              .map((x) => (
                <tr key={x.id}>
                  <td>{x.shop}</td>
                  <td className="font-bold">{x.bank}</td>
                  <td>
                    {x.name}
                    <p className="mt-1 text-xs text-muted-foreground">{x.number}</p>
                  </td>
                  <td>
                    {x.nameMismatch ? (
                      <span className="text-xs font-semibold text-sale">Ya</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Tidak</span>
                    )}
                  </td>
                  <td>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setId(x.id);
                        setReject(false);
                      }}
                    >
                      <Eye />
                      Tinjau
                    </Button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {!accounts.some((x) => x.status === tab) && <Empty label="Tidak ada rekening" />}
      </div>
      <Dialog
        open={!!a}
        onOpenChange={(v) => {
          if (!v) setId(null);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {a?.bank} · {a?.shop}
          </DialogTitle>
          <DialogDescription>
            {a?.name} · {a?.number}
          </DialogDescription>
          {a && (
            <>
              <DocumentPreview
                {...(a.attachment ? { attachment: a.attachment } : {})}
                label={`Bukti ${a.bank}: ${a.proof}`}
              />
              {a.nameMismatch && (
                <p className="text-xs text-sale">Nama pemilik berbeda dengan nama legal toko.</p>
              )}
              {reject ? (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const r = String(new FormData(e.currentTarget).get("reason")).trim();
                    if (!r) return;
                    set({ status: "Ditolak", reason: r, primary: false }, `ditolak (${r})`);
                  }}
                >
                  <Reason />
                  <Button type="submit" variant="outline">
                    Kirim penolakan
                  </Button>
                </form>
              ) : a.status === "Menunggu verifikasi" ? (
                <div className="flex gap-3">
                  <Button
                    className="flex-1"
                    onClick={() => {
                      if (!a.proof) {
                        toast.error("Bukti rekening wajib tersedia.");
                        return;
                      }
                      set(
                        {
                          status: "Terverifikasi",
                          reason: undefined,
                          primary: !accounts.some((p) => p.shop === a.shop && p.primary),
                        },
                        "terverifikasi · notifikasi prototipe",
                      );
                    }}
                  >
                    <Check />
                    Sesuai
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={() => setReject(true)}>
                    <X />
                    Tolak
                  </Button>
                </div>
              ) : (
                a.status === "Terverifikasi" && (
                  <Button variant="outline" onClick={() => setReject(true)}>
                    Cabut verifikasi
                  </Button>
                )
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function Disputes() {
  const { returns, orders, advanceReturn } = usePrototype();
  const [id, setId] = useState<string | null>(null);
  const r = returns.find((x) => x.id === id);
  const o = r && orders.find((x) => x.id === r.orderId);
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / PESANAN" title="Sengketa retur" />
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[600px]">
          <thead>
            <tr>
              <th>Retur</th>
              <th>Alasan</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {returns.map((x) => {
              const ox = orders.find((y) => y.id === x.orderId);
              return (
                <tr key={x.id}>
                  <td>
                    <b>{x.id}</b>
                    <p className="text-[10px] text-muted-foreground">
                      {x.orderId} · {ox?.buyer}
                    </p>
                  </td>
                  <td>
                    {x.reason}
                    {x.decision && (
                      <p className="text-[10px] text-muted-foreground">{x.decision}</p>
                    )}
                  </td>
                  <td>
                    <Status>{x.status}</Status>
                  </td>
                  <td>
                    {x.status === "Sengketa" && (
                      <Button size="sm" variant="outline" onClick={() => setId(x.id)}>
                        Mediasi
                        <ArrowUpRight />
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Dialog
        open={!!r}
        onOpenChange={(v) => {
          if (!v) setId(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Mediasi {r?.id}</DialogTitle>
          <DialogDescription>
            Pesanan {o?.id} · {o?.buyer} · {o && rp(orderSubtotal(o))}
          </DialogDescription>
          {r && o && (
            <>
              <div className="space-y-3 border-y py-4 text-sm">
                <div>
                  <p className="font-semibold">Bukti pembeli</p>
                  <p className="text-muted-foreground">
                    {r.reason} · {r.evidence}
                  </p>
                  <DocumentPreview
                    {...(r.attachment ? { attachment: r.attachment } : {})}
                    label="Video unboxing pembeli"
                  />
                </div>
                <div>
                  <p className="font-semibold">Penjual</p>
                  <p className="text-muted-foreground">
                    Menolak atau tidak merespons dalam 2 hari.
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">Dana order ditahan selama sengketa.</p>
              </div>
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  const decision = String(d.get("decision"));
                  const note = String(d.get("reason")).trim();
                  if (!note) return;
                  const sub = orderGoodsPaid(o);
                  if (decision === "tolak")
                    advanceReturn(r.id, "putuskan-tolak", { decision: `Ditolak: ${note}` });
                  else {
                    const refund = decision === "penuh" ? sub : Number(d.get("amount"));
                    const error = validateRefund(refund, sub, note);
                    if (error) {
                      toast.error(error);
                      return;
                    }
                    advanceReturn(r.id, "putuskan-refund", {
                      refund,
                      decision: `Refund ${rp(refund)}: ${note}`,
                    });
                  }
                  setId(null);
                  toast.success("Keputusan tersimpan");
                }}
              >
                <Field label="Keputusan">
                  <select name="decision" className={sel}>
                    <option value="penuh">Refund penuh</option>
                    <option value="sebagian">Refund sebagian</option>
                    <option value="tolak">Tolak</option>
                  </select>
                </Field>
                <Field label="Jumlah refund sebagian (Rp)">
                  <Input name="amount" type="number" min="1" max={orderGoodsPaid(o)} />
                </Field>
                <Reason />
                <Button type="submit">Simpan keputusan</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function Audit() {
  const { audit } = usePrototype();
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / SISTEM" title="Catatan aktivitas" />
      <div className="border-y bg-background px-5">
        {audit.map((text, i) => (
          <div key={`${text}-${i}`} className="flex gap-4 border-b py-5 last:border-b-0">
            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
            <div>
              <p className="text-sm">{text}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Aktivitas prototipe</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
