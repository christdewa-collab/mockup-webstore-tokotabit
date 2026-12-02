import { useState } from "react";
import { Phone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype } from "@/lib/prototype";
import { formatDate, maskPhone } from "@/lib/commerce";
import type { Order } from "@/lib/prototype-data";
import { PHONE_REVEAL_REASONS, phoneRevealBlocker, sellerCanSeePhone } from "@/lib/workflow";
import { Field } from "./shop-setup";
import { Empty, PageTitle, Status } from "./shared";

/** Seller-side phone display: masked unless Webmaster approved a reveal for this active order. */
export function useSellerPhone(order: Order | null) {
  const { phoneRequests } = usePrototype();
  const visible = !!order && sellerCanSeePhone(order, phoneRequests);
  return (phone?: string) => (phone ? (visible ? phone : maskPhone(phone)) : "Belum tersedia");
}

export function SellerPhoneReveal({ order }: { order: Order }) {
  const { phoneRequests, requestPhoneReveal, activeShopId } = usePrototype();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(PHONE_REVEAL_REASONS[0]);
  const [note, setNote] = useState("");
  const latest = phoneRequests.find((r) => r.orderId === order.id);
  const visible = sellerCanSeePhone(order, phoneRequests);
  const blocked = phoneRevealBlocker(order, phoneRequests, activeShopId);
  if (visible)
    return (
      <p className="flex items-center gap-1.5 text-xs text-success">
        <ShieldCheck className="h-3.5 w-3.5" />
        Nomor dibuka atas persetujuan Webmaster
        {latest?.decidedAt ? ` · ${formatDate(latest.decidedAt)}` : ""}
      </p>
    );
  return (
    <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-xs">
      {latest && (
        <div className="flex flex-wrap items-center gap-2">
          <Status>{latest.status === "Menunggu" ? "Menunggu Webmaster" : latest.status}</Status>
          <span className="text-muted-foreground">
            {latest.reason} · {formatDate(latest.requestedAt)}
          </span>
        </div>
      )}
      {latest?.status === "Ditolak" && latest.decisionNote && (
        <p className="text-sale">Alasan Webmaster: {latest.decisionNote}</p>
      )}
      {!blocked && !open && (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Phone />
          Ajukan Buka Nomor HP
        </Button>
      )}
      {blocked && !latest && <p className="text-muted-foreground">{blocked}</p>}
      {open && !blocked && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const error = requestPhoneReveal(order.id, reason, note);
            if (error) {
              toast.error(error);
              return;
            }
            setOpen(false);
            setNote("");
            toast.success("Pengajuan dikirim ke Webmaster");
          }}
        >
          <Field label="Kendala pengiriman">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              {PHONE_REVEAL_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Jelaskan kendalanya">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: kurir sudah 2 kali datang tetapi nomor rumah tidak ditemukan."
              required
              minLength={10}
            />
          </Field>
          <p className="text-muted-foreground">
            Nomor tetap disensor sampai Webmaster menyetujui, dan tertutup lagi setelah pesanan
            selesai.
          </p>
          <div className="flex gap-2">
            <Button size="sm" type="submit">
              Kirim pengajuan
            </Button>
            <Button size="sm" type="button" variant="ghost" onClick={() => setOpen(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AdminPhoneRequests() {
  const { phoneRequests, orders, shops, decidePhoneReveal } = usePrototype();
  const [id, setId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const r = phoneRequests.find((x) => x.id === id);
  const o = r && orders.find((x) => x.id === r.orderId);
  const decide = (approve: boolean) => {
    if (!r) return;
    const error = decidePhoneReveal(r.id, approve, note);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(approve ? "Nomor dibuka untuk seller" : "Pengajuan ditolak");
    setId(null);
    setNote("");
  };
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / PRIVASI" title="Pengajuan buka nomor HP" />
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[680px]">
          <thead>
            <tr>
              <th>Pesanan</th>
              <th>Kendala seller</th>
              <th>Diajukan</th>
              <th>Status</th>
              <th>
                <span className="sr-only">Tinjau</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {phoneRequests.map((x) => {
              const ox = orders.find((y) => y.id === x.orderId);
              return (
                <tr key={x.id}>
                  <td>
                    <b>{ox?.invoiceId ?? x.orderId}</b>
                    <p className="text-[10px] text-muted-foreground">
                      {shops.find((s) => s.id === x.shopId)?.name} · {ox?.buyer}
                    </p>
                  </td>
                  <td>
                    {x.reason}
                    <p className="text-[10px] text-muted-foreground">{x.note}</p>
                  </td>
                  <td className="whitespace-nowrap text-xs">{formatDate(x.requestedAt)}</td>
                  <td>
                    <Status>{x.status}</Status>
                  </td>
                  <td>
                    {x.status === "Menunggu" && (
                      <Button size="sm" variant="outline" onClick={() => setId(x.id)}>
                        Tinjau
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!phoneRequests.length && <Empty label="Belum ada pengajuan buka nomor HP" />}
      </div>
      <Dialog
        open={!!r}
        onOpenChange={(v) => {
          if (!v) setId(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Tinjau pengajuan {o?.invoiceId ?? r?.orderId}</DialogTitle>
          <DialogDescription>
            {shops.find((s) => s.id === r?.shopId)?.name} meminta nomor pembeli untuk kendala
            pengiriman.
          </DialogDescription>
          {r && (
            <div className="space-y-4">
              <div className="space-y-1 border-y py-3 text-sm">
                <p className="font-semibold">{r.reason}</p>
                <p className="text-muted-foreground">{r.note}</p>
                <p className="pt-2 text-xs">
                  Pembeli: {o?.buyer} · {o?.buyerPhone ?? "Belum tersedia"}
                </p>
                <p className="text-xs">
                  Penerima: {o?.recipient?.name ?? o?.buyer} ·{" "}
                  {o?.recipient?.phone ?? "Belum tersedia"}
                </p>
                <p className="text-xs">Status pesanan: {o?.status}</p>
              </div>
              <Field label="Catatan keputusan (wajib bila ditolak)">
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => decide(true)}>Setujui & buka nomor</Button>
                <Button variant="outline" onClick={() => decide(false)}>
                  Tolak
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
