import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Plus, Trash2, Save, Send, Globe, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype, orderSubtotal } from "@/lib/prototype";
import { sellerReport } from "@/lib/seller-reports";
import { StoreSettings } from "./store-settings";
import { orderBuyerKey } from "@/lib/workflow";
import { rp } from "@/lib/store-data";
import { downloadCsv } from "@/lib/product-import";
import defaultCover from "@/assets/cover-blue.jpg";
import { Field } from "./shop-setup";
import { PageTitle, Empty, Stat, Status } from "./shared";

export function SellerChat() {
  const { myOrders, messages, sendMessage, activeShopId } = usePrototype();
  const people = Array.from(
    new Map(
      myOrders.map((o) => [orderBuyerKey(o), { key: orderBuyerKey(o), name: o.buyer }]),
    ).values(),
  );
  const [selected, setSelected] = useState(people[0]?.key ?? "");
  const [text, setText] = useState("");
  const person = people.find((p) => p.key === selected);
  const conversation = messages.filter((m) => m.shopId === activeShopId && m.buyerKey === selected);
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / CHAT" title="Chat" />
      <p className="mb-5 text-xs text-muted-foreground">
        Percakapan simulasi · Tidak ada pesan dikirim ke pelanggan sungguhan.
      </p>
      <div className="grid border-y bg-background md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="flex gap-1 overflow-auto border-b p-3 md:block md:border-b-0 md:border-r">
          {people.map((p) => (
            <Button
              key={p.key}
              variant={selected === p.key ? "secondary" : "ghost"}
              className="shrink-0 justify-start md:mb-1 md:w-full"
              onClick={() => setSelected(p.key)}
            >
              <MessageCircle />
              <span className="truncate">{p.name}</span>
            </Button>
          ))}
        </div>
        <div className="min-w-0 p-5">
          {person ? (
            <>
              <h2 className="border-b pb-3 font-semibold">{person.name}</h2>
              <div className="min-h-72 space-y-3 py-5">
                {conversation.length ? (
                  conversation.map((m) => (
                    <p
                      key={m.id}
                      className={`max-w-md break-words rounded-md p-3 text-sm ${m.from === "seller" ? "ml-auto bg-primary-soft text-primary" : "bg-muted"}`}
                    >
                      {m.text}
                    </p>
                  ))
                ) : (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada percakapan.
                  </p>
                )}
              </div>
              <form
                className="flex gap-2 border-t pt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const result = z.string().trim().min(1).max(2000).safeParse(text);
                  if (!result.success) return;
                  const error = sendMessage(selected, result.data, "seller");
                  if (error) {
                    toast.error(error);
                    return;
                  }
                  setText("");
                }}
              >
                <Input
                  aria-label="Pesan pelanggan"
                  placeholder="Tulis pesan"
                  maxLength={2000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <Button
                  type="submit"
                  disabled={!text.trim()}
                  size="icon"
                  aria-label="Simpan pesan simulasi"
                  title="Simpan pesan simulasi"
                >
                  <Send />
                </Button>
              </form>
            </>
          ) : (
            <Empty label="Belum ada pelanggan dengan pesanan" />
          )}
        </div>
      </div>
    </>
  );
}

export function SellerDecoration() {
  return <StoreSettings />;
}

export function SellerCollections() {
  const { myCatalog, collections, setCollections, activeShopId } = usePrototype();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const mine = collections.filter((c) => c.shopId === activeShopId);
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / ETALASE" title="Etalase">
        <Button
          variant="coral"
          onClick={() => {
            setEditingId(null);
            setName("");
            setIds([]);
            setOpen(true);
          }}
        >
          <Plus />
          Tambah etalase
        </Button>
      </PageTitle>
      <div className="divide-y border-y bg-background">
        {mine.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <p className="font-semibold">{c.name}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {
                  c.productIds.filter((id) =>
                    myCatalog.some((p) => p.id === id && p.status === "Live"),
                  ).length
                }{" "}
                produk live
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setEditingId(c.id);
                  setName(c.name);
                  setIds(c.productIds);
                  setOpen(true);
                }}
              >
                Kelola
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="Hapus etalase"
                aria-label={`Hapus etalase ${c.name}`}
                onClick={() =>
                  setCollections((cs) =>
                    cs.filter((x) => x.id !== c.id || x.shopId !== activeShopId),
                  )
                }
              >
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </div>
      {!mine.length && <Empty label="Belum ada etalase" />}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>{editingId ? "Kelola etalase" : "Tambah etalase"}</DialogTitle>
          <DialogDescription>Produk dalam etalase toko ini.</DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = z.string().trim().min(1).max(100).safeParse(name);
              if (!parsed.success) return;
              const item = {
                id: editingId ?? crypto.randomUUID(),
                shopId: activeShopId,
                name: parsed.data,
                productIds: ids.filter((id) => myCatalog.some((p) => p.id === id)),
              };
              setCollections((cs) =>
                editingId
                  ? cs.map((c) => (c.id === editingId && c.shopId === activeShopId ? item : c))
                  : [...cs, item],
              );
              setOpen(false);
              toast.success("Etalase tersimpan");
            }}
          >
            <Field label="Nama etalase">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
              />
            </Field>
            <fieldset className="space-y-3 border-y py-4">
              <legend className="text-xs font-medium">Pilih produk</legend>
              {myCatalog.map((p) => (
                <label key={p.id} className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={ids.includes(p.id)}
                    onChange={(e) =>
                      setIds((values) =>
                        e.target.checked ? [...values, p.id] : values.filter((id) => id !== p.id),
                      )
                    }
                  />
                  <span>
                    {p.name}
                    <span className="ml-2 text-xs text-muted-foreground">{p.status}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <Button type="submit" className="w-full">
              Simpan etalase
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function SellerReports() {
  const { myOrders, myCatalog, returns } = usePrototype();
  const [status, setStatus] = useState("Semua");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const report = sellerReport(myOrders, returns, from, to, status);
  const rows = report.rows.map((r) => r.order);
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / LAPORAN" title="Laporan penjualan">
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv(
              "laporan-pesanan.csv",
              Papa.unparse(
                rows.map((o) => ({
                  pesanan: o.id,
                  pembeli: o.buyer,
                  produk: myCatalog.find((p) => p.id === o.productId)?.name ?? o.productId,
                  jumlah: o.qty,
                  gross_barang: report.rows.find((r) => r.order.id === o.id)?.gross ?? 0,
                  voucher_toko: report.rows.find((r) => r.order.id === o.id)?.voucher ?? 0,
                  voucher_ongkir:
                    report.rows.find((r) => r.order.id === o.id)?.shippingVoucher ?? 0,
                  refund_barang: report.rows.find((r) => r.order.id === o.id)?.refund ?? 0,
                  fee_platform: report.rows.find((r) => r.order.id === o.id)?.fee ?? 0,
                  net_penjualan: report.rows.find((r) => r.order.id === o.id)?.net ?? 0,
                  tanggal_bayar: o.paidAt,
                  status: o.status,
                })),
                { escapeFormulae: true },
              ),
            )
          }
        >
          <Download />
          Ekspor CSV
        </Button>
      </PageTitle>
      <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          label="Gross Penjualan"
          value={rp(report.gross)}
          note="Subtotal barang semua invoice dibayar"
        />
        <Stat
          label="Net Penjualan"
          value={rp(report.net)}
          note="Gross − voucher toko − refund barang − fee 5% (dari harga setelah voucher)"
        />
        <Stat
          label="Jumlah Pesanan"
          value={String(report.invoices)}
          note="Invoice yang sudah dibayar"
        />
        <Stat
          label="Jumlah Qty"
          value={String(report.qty)}
          note="Unit dalam invoice dibayar; retur terpisah"
        />
        <Stat
          label="Refund Barang"
          value={rp(report.refund)}
          note={`${report.refundCases} invoice refund / pembatalan dibayar`}
        />
      </div>
      <p className="mb-5 text-xs text-muted-foreground">
        Termasuk pesanan diproses dan dikirim. Net bukan saldo yang sudah dapat ditarik; tidak
        termasuk ongkir dan biaya pembayaran.
      </p>
      <div className="mb-5 grid max-w-xl grid-cols-2 gap-3">
        <Field label="Dari tanggal">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Sampai tanggal">
          <Input type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <Field label="Status laporan">
        <select
          className="mb-5 h-10 w-full max-w-xs rounded-md border bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {["Semua", ...new Set(myOrders.map((o) => o.status))].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[660px]">
          <thead>
            <tr>
              <th>Pesanan</th>
              <th>Produk</th>
              <th>Gross</th>
              <th>Voucher</th>
              <th>Refund</th>
              <th>Fee</th>
              <th>Net</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{myCatalog.find((p) => p.id === o.productId)?.name}</td>
                <td>{rp(report.rows.find((r) => r.order.id === o.id)?.gross ?? 0)}</td>
                <td>
                  {rp(
                    (report.rows.find((r) => r.order.id === o.id)?.voucher ?? 0) +
                      (report.rows.find((r) => r.order.id === o.id)?.shippingVoucher ?? 0),
                  )}
                </td>
                <td>{rp(report.rows.find((r) => r.order.id === o.id)?.refund ?? 0)}</td>
                <td>{rp(report.rows.find((r) => r.order.id === o.id)?.fee ?? 0)}</td>
                <td>{rp(report.rows.find((r) => r.order.id === o.id)?.net ?? 0)}</td>
                <td>
                  <Status>{o.status}</Status>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty label="Belum ada pesanan" />}
      </div>
    </>
  );
}

export function SellerDomain() {
  const { shop, setShops, log } = usePrototype();
  const [domain, setDomain] = useState(shop?.customDomain ?? "");
  if (!shop) return null;
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / DOMAIN" title="Domain toko" />
      <div className="max-w-2xl space-y-6">
        <div className="flex items-center gap-3 border-y py-5">
          <Globe className="h-6 w-6 text-primary" />
          <div>
            <p className="font-semibold">{shop.id}.tabyte.id</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Alamat toko simulasi · DNS belum terhubung
            </p>
          </div>
        </div>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = z
              .string()
              .trim()
              .toLowerCase()
              .max(253)
              .regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/)
              .safeParse(domain);
            if (!parsed.success) {
              toast.error("Nama domain tidak valid.");
              return;
            }
            setShops((ss) =>
              ss.map((s) =>
                s.id === shop.id
                  ? { ...s, customDomain: parsed.data, domainStatus: "Menunggu pemeriksaan DNS" }
                  : s,
              ),
            );
            log(`${shop.name}: domain diajukan, belum terhubung`);
            toast.success("Pengajuan domain tersimpan");
          }}
        >
          <Field label="Domain custom">
            <Input
              placeholder="tokoanda.id"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              maxLength={253}
              required
            />
          </Field>
          {shop.domainStatus && (
            <p className="text-xs text-muted-foreground">
              {shop.domainStatus} · Belum ada pemeriksaan DNS sungguhan.
            </p>
          )}
          <Button type="submit">Ajukan domain</Button>
        </form>
      </div>
    </>
  );
}
