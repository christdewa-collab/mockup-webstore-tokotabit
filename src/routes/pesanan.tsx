import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype, orderSubtotal, orderGoodsPaid } from "@/lib/prototype";
import { rp } from "@/lib/store-data";
import {
  addDays,
  buyerMatchesOrder,
  isPickupOrder,
  canReviewOrder,
  canRequestCancellation,
  canRequestReturn,
  preorderLate,
  PAYMENT_METHODS,
} from "@/lib/workflow";
import { pageMeta } from "@/lib/page-meta";
import { Field } from "@/components/portal/shop-setup";
import { Status } from "@/components/portal/shared";
import { DocumentPreview } from "@/components/portal/documents";
import { ProductTile } from "@/components/store/parts";
import { formatDate } from "@/lib/commerce";
import { orderBuyerKey } from "@/lib/workflow";
import { BuyerOrderList } from "@/components/store/buyer-order-list";
export const Route = createFileRoute("/pesanan")({
  head: () =>
    pageMeta(
      "Pesanan Saya",
      "Lihat rincian pesanan, pembayaran, pengiriman, retur dan refund metode asal di Tabyte.",
    ),
  component: BuyerOrders,
});
function BuyerOrders() {
  const {
    myOrders: orders,
    returns,
    buyer,
    advanceOrder,
    requestReturn,
    advanceReturn,
    setOrders,
    clock,
    log,
    decideExtension,
    requestCancellation,
    myCatalog,
    messages,
    sendMessage,
    activeShopId,
  } = usePrototype();
  const [id, setId] = useState<string | null>(null);
  const [returning, setReturning] = useState(false);
  const [error, setError] = useState("");
  const ownOrders = orders.filter((o) => buyerMatchesOrder(buyer, o));
  const order = ownOrders.find((o) => o.id === id);
  const ret = order && returns.find((r) => r.orderId === order.id);
  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <BuyerOrderList
        orders={ownOrders}
        onOpen={(orderId) => {
          setId(orderId);
          setReturning(false);
          setError("");
        }}
      />
      <Dialog
        open={!!order}
        onOpenChange={(v) => {
          if (!v) setId(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>Pesanan {order?.invoiceId ?? order?.id}</DialogTitle>
          <DialogDescription>
            {order?.buyer} · {order?.courier}
          </DialogDescription>
          {order && (
            <>
              {myCatalog.find((p) => p.id === order.productId) && (
                <div className="flex items-start gap-3 border-y py-3">
                  <div className="w-24 shrink-0">
                    <ProductTile
                      p={
                        myCatalog.find((p) => p.id === order.productId) ??
                        myCatalog[0] ?? {
                          id: "",
                          name: "",
                          price: 0,
                          original: 0,
                          category: "",
                          emoji: "",
                          tone: "primary",
                          rating: 0,
                          sold: 0,
                          city: "",
                          stock: 0,
                          desc: "",
                          variants: [],
                        }
                      }
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {myCatalog.find((p) => p.id === order.productId)?.name}
                    </p>
                    <p className="mt-2 text-xs">
                      {order.variant ?? "Standar"} · {order.qty} unit
                    </p>
                    <p className="mt-2 text-sm">
                      {rp(
                        order.unitPrice ??
                          myCatalog.find((p) => p.id === order.productId)?.price ??
                          0,
                      )}{" "}
                      × {order.qty}
                    </p>
                  </div>
                </div>
              )}
              <Status>{order.status}</Status>
              {order.shipmentId && (
                <div className="space-y-1 border-y py-3 text-xs">
                  <p className="font-semibold">
                    {order.shipmentId} · {order.warehouseName}
                  </p>
                  <p>Asal: {order.originAddress}</p>
                  <p>
                    {order.parcelWeightKg} kg · Ongkir paket: {rp(order.shippingCost ?? 0)}
                  </p>
                </div>
              )}
              <p className="text-sm">
                Total barang <b>{rp(orderSubtotal(order))}</b>
                {!!order.voucherId && (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Voucher toko {order.voucherCode}
                    {order.voucherDiscount ? ` · potongan −${rp(order.voucherDiscount)}` : ""}
                    {order.shippingDiscount
                      ? ` · potongan ongkir −${rp(order.shippingDiscount)}`
                      : ""}
                  </span>
                )}
                {order.totalPaid !== undefined && (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Total pembayaran {rp(order.totalPaid)}
                  </span>
                )}
              </p>
              {order.reason && (
                <p className="text-xs text-muted-foreground">Alasan: {order.reason}</p>
              )}
              {order.status === "Dibatalkan" && !ret && (
                <p className="text-sm">
                  {order.paidAt
                    ? `Refund penuh ${rp(order.totalPaid ?? orderSubtotal(order))} melalui metode pembayaran asal (simulasi).`
                    : "Pesanan dibatalkan sebelum pembayaran. Tidak ada dana yang dikembalikan."}
                </p>
              )}
              {order.status === "Belum bayar" && (
                <div className="space-y-2 text-sm">
                  <p>Batas pembayaran simulasi: {order.payDeadline}</p>
                  <p className="text-xs text-muted-foreground">
                    Instruksi QRIS/VA asli tersedia setelah Midtrans dihubungkan. Belum ada
                    pembayaran sungguhan.
                  </p>
                  <Button
                    onClick={() => {
                      if (!advanceOrder(order.id, "bayar"))
                        setError("Pembayaran tidak bisa dikonfirmasi.");
                    }}
                  >
                    Simulasi pembayaran lunas
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (!advanceOrder(order.id, "batal-pembeli"))
                        setError("Status pesanan sudah berubah. Periksa kembali.");
                    }}
                  >
                    Batalkan pesanan
                  </Button>
                </div>
              )}
              {order.status === "Dibayar" && (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!advanceOrder(order.id, "batal-pembeli"))
                      setError("Status pesanan sudah berubah. Periksa kembali.");
                  }}
                >
                  Batalkan & refund penuh
                </Button>
              )}
              {isPickupOrder(order) && order.status === "Siap diambil" && (
                <div className="space-y-3">
                  <p className="text-sm">Kode ambil</p>
                  <p className="text-3xl font-bold text-primary">{order.pickupCode}</p>
                  <p className="text-xs">
                    Batas ambil{" "}
                    {order.pickupReadyAt ? addDays(order.pickupReadyAt, 3) : "3 hari setelah siap"}{" "}
                    · tanpa komplain, otomatis selesai.
                  </p>
                  {order.complaint ? (
                    <p className="text-xs text-sale">
                      Komplain tercatat. Penyelesaian otomatis ditahan.
                    </p>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setOrders((os) =>
                          os.map((o) =>
                            o.id === order.id &&
                            o.status === "Siap diambil" &&
                            buyerMatchesOrder(buyer, o)
                              ? { ...o, complaint: true }
                              : o,
                          ),
                        );
                        log(`${order.id}: komplain pickup · penyelesaian otomatis ditahan`);
                      }}
                    >
                      Ajukan komplain pickup
                    </Button>
                  )}
                </div>
              )}
              {order.tracking && (
                <a
                  href={`https://cekresi.com/?noresi=${encodeURIComponent(order.tracking)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-primary underline"
                >
                  Lacak resi {order.tracking}
                </a>
              )}
              {order.recipient && (
                <div className="space-y-1 border-t pt-3 text-xs">
                  <p className="font-semibold">
                    {isPickupOrder(order) ? "Pengambil" : "Penerima"}: {order.recipient.name}
                  </p>
                  <p>{order.recipient.phone}</p>
                  <p className="break-words text-muted-foreground">{order.recipient.address}</p>
                </div>
              )}
              {order.paymentMethod && (
                <p className="text-xs">Pembayaran: {PAYMENT_METHODS[order.paymentMethod].label}</p>
              )}
              {order.type === "preorder" && order.paidAt && (
                <div className="space-y-3 text-sm">
                  <p>
                    Pre-Order · tenggat kirim{" "}
                    {addDays(order.paidAt, (order.poDays ?? 0) + (order.poExtensionDays ?? 0))}
                  </p>
                  {preorderLate(order, clock()) && (
                    <Button
                      variant="outline"
                      onClick={() => advanceOrder(order.id, "batal-pembeli")}
                    >
                      Terlambat: batalkan & refund penuh
                    </Button>
                  )}
                  {order.status === "Diproses" &&
                    !!order.extensionRequested &&
                    !order.extensionUsed && (
                      <>
                        <p>Seller meminta tambahan {order.extensionRequested} hari.</p>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => {
                              decideExtension(order.id, true);
                            }}
                          >
                            Setujui perpanjangan
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              decideExtension(order.id, false);
                            }}
                          >
                            Tolak & batalkan
                          </Button>
                        </div>
                      </>
                    )}
                </div>
              )}
              {canRequestCancellation(order) && order.type === "online" && (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const reason = String(new FormData(e.currentTarget).get("reason")).trim();
                    if (!reason) return;
                    requestCancellation(order.id, reason);
                  }}
                >
                  <Field label="Alasan pembatalan">
                    <Input name="reason" required />
                  </Field>
                  <Button type="submit" variant="outline">
                    Minta pembatalan ke seller
                  </Button>
                </form>
              )}
              {order.status === "Diproses" && order.cancelRequested && (
                <p className="text-xs text-muted-foreground">
                  Pembatalan menunggu seller: {order.cancelRequested}
                </p>
              )}
              {canReviewOrder(order) && (
                <form
                  className="space-y-3 border-t pt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    const rating = Number(d.get("rating"));
                    const text = String(d.get("text")).trim();
                    if (!text || rating < 1 || rating > 5) return;
                    setOrders((os) =>
                      os.map((o) =>
                        o.id === order.id && canReviewOrder(o)
                          ? { ...o, review: { rating, text } }
                          : o,
                      ),
                    );
                    log(`${order.id}: ulasan pembeli tersimpan`);
                  }}
                >
                  <Field label="Rating">
                    <select
                      name="rating"
                      className="h-10 w-full rounded-md border bg-background px-3"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} bintang
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Ulasan">
                    <Input name="text" required />
                  </Field>
                  <Button type="submit">Kirim ulasan</Button>
                </form>
              )}
              {order.review && (
                <p className="text-sm">
                  Ulasan: {order.review.rating} bintang · {order.review.text}
                </p>
              )}
              {(order.status === "Sampai" || order.status === "Terkirim") && (
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => advanceOrder(order.id, "selesai")}>Pesanan selesai</Button>
                  {canRequestReturn(order, clock()) && (
                    <Button variant="outline" onClick={() => setReturning(true)}>
                      Ajukan pengembalian
                    </Button>
                  )}
                </div>
              )}
              {returning && (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    const video = d.get("video");
                    if (!(video instanceof File)) {
                      setError("Video wajib diunggah.");
                      return;
                    }
                    const err = requestReturn(order.id, {
                      reason: String(d.get("reason")),
                      video,
                      uncut: d.get("uncut") === "on",
                    });
                    if (err) {
                      setError(err);
                      return;
                    }
                    setReturning(false);
                  }}
                >
                  <Field label="Alasan retur">
                    <select
                      name="reason"
                      required
                      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    >
                      <option value="">Pilih alasan</option>
                      <option>Rusak/cacat</option>
                      <option>Tidak sesuai deskripsi</option>
                      <option>Salah kirim</option>
                    </select>
                  </Field>
                  <Field label="Video unboxing tanpa potongan">
                    <Input
                      name="video"
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      required
                    />
                  </Field>
                  <label className="flex items-start gap-2 text-xs">
                    <input name="uncut" type="checkbox" required />
                    Video utuh sejak paket tersegel, tanpa jeda atau potongan.
                  </label>
                  <Button type="submit">Kirim pengajuan</Button>
                </form>
              )}
              {ret && (
                <div className="space-y-3 border-t pt-4">
                  <Status>{ret.status}</Status>
                  <p className="text-sm">{ret.reason}</p>
                  {ret.status === "Direfund" && (
                    <p className="text-sm font-medium text-success">
                      Refund {rp(ret.refund ?? orderGoodsPaid(order))} melalui metode pembayaran
                      asal (simulasi).
                    </p>
                  )}
                  <DocumentPreview
                    {...(ret.attachment ? { attachment: ret.attachment } : {})}
                    label="Video unboxing"
                  />
                  {ret.returnShippingPayer && (
                    <p className="text-xs">
                      Ongkir balik ditanggung{" "}
                      {ret.returnShippingPayer === "seller" ? "toko" : "pembeli"}
                    </p>
                  )}
                  {ret.tracking && <p className="text-xs">Resi kirim balik: {ret.tracking}</p>}
                  {ret.status === "Disetujui" && (
                    <form
                      className="space-y-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const tracking = String(
                          new FormData(e.currentTarget).get("tracking"),
                        ).trim();
                        if (!advanceReturn(ret.id, "kirim-balik", { tracking }))
                          setError("Resi kirim balik wajib diisi.");
                      }}
                    >
                      <Field label="Resi kirim balik">
                        <Input name="tracking" required />
                      </Field>
                      <Button type="submit">Barang sudah dikirim balik</Button>
                    </form>
                  )}
                  {ret.decision && <p className="text-xs">Keputusan: {ret.decision}</p>}
                </div>
              )}
              {(order.history?.length ?? 0) > 0 && (
                <ol className="space-y-2 border-t pt-3">
                  {order.history?.map((h, i) => (
                    <li key={i} className="text-xs">
                      <b>{h.status}</b> · {formatDate(h.at)}
                    </li>
                  ))}
                </ol>
              )}
              {order.arrivedAt && (
                <p className="text-xs">Batas komplain: {formatDate(addDays(order.arrivedAt, 3))}</p>
              )}
              {["Selesai", "Dibatalkan"].includes(order.status) && (
                <Button asChild variant="outline">
                  <Link to="/produk/$id" params={{ id: order.productId }}>
                    Beli lagi
                  </Link>
                </Button>
              )}
              <details className="border-t pt-3">
                <summary className="cursor-pointer text-sm font-semibold">Chat penjual</summary>
                <div className="space-y-2 py-3">
                  {messages
                    .filter((m) => m.shopId === activeShopId && m.buyerKey === orderBuyerKey(order))
                    .map((m) => (
                      <p key={m.id} className="break-words rounded-md bg-muted p-2 text-sm">
                        {m.from === "seller" ? "Penjual" : "Anda"}: {m.text}
                      </p>
                    ))}
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const text = String(new FormData(form).get("message"));
                    const err = sendMessage(orderBuyerKey(order), text, "buyer");
                    if (err) setError(err);
                    else {
                      setError("");
                      form.reset();
                    }
                  }}
                >
                  <Input
                    name="message"
                    aria-label="Pesan untuk penjual"
                    maxLength={2000}
                    required
                  />
                  <Button type="submit">Kirim</Button>
                </form>
              </details>
              {error && (
                <p role="alert" className="text-xs text-sale">
                  {error}
                </p>
              )}
              <Button asChild variant="ghost">
                <Link to="/">Kembali ke toko</Link>
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
