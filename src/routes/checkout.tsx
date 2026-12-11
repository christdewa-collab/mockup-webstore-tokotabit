import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ChevronLeft,
  Store,
  Truck,
  QrCode,
  Landmark,
  CheckCircle2,
  TicketPercent,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart } from "@/lib/cart";
import { usePrototype } from "@/lib/prototype";
import { rp } from "@/lib/store-data";
import { COURIER_QUOTES, DEFAULT_ITEM_WEIGHT_KG } from "@/lib/prototype-data";
import { voucherSummary } from "@/lib/vouchers";
import {
  PAYMENT_METHODS,
  checkoutTotal,
  allocatePayment,
  validateCheckout,
  checkoutBuyerIdentity,
  canBuyerCheckout,
  orderBuyerKey,
  belongsToShop,
  type PaymentMethod,
} from "@/lib/workflow";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout & Pembayaran — Tabyte" },
      {
        name: "description",
        content: "Pilih alamat, layanan pengiriman EverPro dan metode pembayaran Midtrans.",
      },
      { property: "og:title", content: "Checkout & Pembayaran — Tabyte" },
      { property: "og:description", content: "Selesaikan pesananmu di Tabyte." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const { lines, total } = useCart();
  const {
    placeOrders,
    orders,
    buyer,
    shop,
    addresses,
    planShipping,
    myVouchers,
    quoteShopVoucher,
    clock,
  } = usePrototype();
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [delivery, setDelivery] = useState<"kurir" | "pickup">("kurir");
  const primaryAddress = addresses.find((a) => a.primary);
  const [courier, setCourier] = useState<string | null>(null);
  const [parcelCouriers, setParcelCouriers] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod>("qris");
  const [form, setForm] = useState({
    name: primaryAddress?.name ?? buyer?.name ?? "",
    phone: primaryAddress?.phone ?? buyer?.phone ?? "",
    address: primaryAddress?.address ?? "",
  });
  const [poAgreed, setPoAgreed] = useState(false);
  const hasPO = lines.some((l) => !!l.product.poDays);
  const [error, setError] = useState("");
  const [done, setDone] = useState<string[] | null>(null);
  const shippingPlan = planShipping(
    lines.map((l, index) => ({
      index,
      productId: l.id,
      qty: l.qty,
      weightKg: l.product.weightKg ?? DEFAULT_ITEM_WEIGHT_KG,
    })),
  );
  const weight = shippingPlan.parcels.reduce((n, p) => n + p.weightKg, 0);
  const quote = COURIER_QUOTES.find((c) => c.id === courier);
  const parcelQuote = (id: string) =>
    COURIER_QUOTES.find((c) => c.id === (parcelCouriers[id] ?? courier));
  const shipping =
    delivery === "pickup"
      ? 0
      : shippingPlan.parcels.reduce(
          (n, p) => n + (parcelQuote(p.warehouse.id)?.perKg ?? 0) * p.weightKg,
          0,
        );
  const shippingKnown =
    delivery === "pickup"
      ? !shippingPlan.error && !!shop?.pickupAddress?.trim()
      : !shippingPlan.error &&
        shippingPlan.parcels.length > 0 &&
        shippingPlan.parcels.every((p) => !!parcelQuote(p.warehouse.id)) &&
        !!form.address.trim();
  const buyerKey = orderBuyerKey({ buyer: buyer?.name ?? "", buyerPhone: buyer?.phone ?? "" });
  const pricedLines = lines.map((l) => ({
    productId: l.id,
    qty: l.qty,
    unitPrice: l.product.price,
  }));
  const tryVoucher = (code: string) =>
    quoteShopVoucher(code, pricedLines, shippingKnown ? shipping : 0, buyerKey);
  const applied = voucherCode ? tryVoucher(voucherCode) : null;
  const voucherQuote = applied?.quote.error === null ? applied.quote : null;
  const productDiscount = voucherQuote?.productDiscount ?? 0;
  const shippingDiscount = voucherQuote?.shippingDiscount ?? 0;
  const sum = checkoutTotal({
    subtotal: total - productDiscount,
    shipping: shipping - shippingDiscount,
    method,
  });
  const today = clock().slice(0, 10);
  const listed = myVouchers.filter(
    (v) => v.active && v.showAtCheckout && v.startDate <= today && v.endDate >= today,
  );
  const applyVoucher = (code: string) => {
    const result = tryVoucher(code);
    if (result.quote.error !== null) {
      setVoucherError(result.quote.error);
      return;
    }
    setVoucherError("");
    setVoucherCode(result.voucher?.code ?? "");
    setVoucherInput("");
  };

  if (!canBuyerCheckout(buyer))
    return <Navigate to="/masuk" search={{ redirect: "/checkout" }} replace />;

  if (done)
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-primary" />
        <h1 className="mb-2 font-display text-2xl font-semibold">Pesanan dibuat</h1>
        <p className="mb-3 text-sm">
          {done.join(", ")} · menunggu pembayaran {PAYMENT_METHODS[method].label}
        </p>
        <p className="mb-2 text-sm">
          Batas pembayaran simulasi: {orders.find((o) => o.id === done[0])?.payDeadline}
        </p>
        <p className="mb-6 text-xs text-muted-foreground">
          Keranjang tetap ada sampai pembayaran diterima. Instruksi QRIS/VA asli dan batas bayar
          akan mengikuti Midtrans setelah terhubung.
        </p>
        <div className="flex justify-center gap-2">
          <Button asChild variant="outline">
            <Link to="/">Belanja lagi</Link>
          </Button>
          <Button asChild>
            <Link to="/pesanan">Pesanan Saya</Link>
          </Button>
        </div>
      </main>
    );
  if (!lines.length)
    return (
      <main className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="mb-4">Keranjangmu kosong.</p>
        <Button asChild>
          <Link to="/">Mulai Belanja</Link>
        </Button>
      </main>
    );

  const submit = () => {
    const err = validateCheckout({
      delivery,
      ...form,
      ...(delivery === "pickup" ? { name: buyer?.name ?? "", phone: buyer?.phone ?? "" } : {}),
      courier: shippingKnown ? "paket-terpilih" : null,
    });
    if (err) {
      setError(err);
      return;
    }
    if (!shippingKnown) {
      setError(shippingPlan.error ?? "Pilih kurir setiap paket.");
      return;
    }
    if (hasPO && !poAgreed) {
      setError("Setujui estimasi kirim Pre-Order sebelum membuat pesanan.");
      return;
    }
    const identity = checkoutBuyerIdentity(buyer, form);
    if (!identity) {
      setError("Masuk atau daftar sebelum checkout.");
      return;
    }
    if (
      shop &&
      orders.some(
        (o) =>
          o.managed &&
          o.status === "Belum bayar" &&
          orderBuyerKey(o) ===
            orderBuyerKey({ buyer: identity.name, buyerPhone: identity.phone }) &&
          belongsToShop(o, shop.id),
      )
    ) {
      setError("Masih ada pesanan menunggu pembayaran. Buka Pesanan Saya.");
      return;
    }
    const deadline = new Date(Date.now() + 86400000).toISOString(); // Prototype only; live expiry must come from Midtrans.
    const allocated = allocatePayment(
      sum.total,
      lines.map((l, index) =>
        Math.max(1, l.qty * l.product.price - (voucherQuote?.lineDiscounts[index] ?? 0)),
      ),
    );
    if (voucherCode && applied?.quote.error) {
      setError(applied.quote.error);
      return;
    }
    const ids = placeOrders(
      lines.map((l, index) => ({
        buyer: identity.name,
        buyerPhone: identity.phone,
        ...(identity.email ? { buyerEmail: identity.email } : {}),
        recipient: {
          name: delivery === "pickup" ? identity.name : form.name.trim(),
          phone: delivery === "pickup" ? identity.phone : form.phone.replace(/\D/g, ""),
          address: delivery === "pickup" ? "" : form.address.trim(),
        },
        paymentMethod: method,
        productId: l.id,
        variant: l.variant,
        qty: l.qty,
        unitPrice: l.product.price,
        totalPaid: allocated[index] ?? 0,
        delivery,
        type: l.product.poDays ? "preorder" : delivery === "pickup" ? "pickup" : "online",
        ...(l.product.poDays ? { poDays: l.product.poDays } : {}),
        courier: delivery === "pickup" ? "Ambil di Toko" : (quote?.label ?? ""),
        parcelCouriers: Object.fromEntries(
          shippingPlan.parcels.map((p) => [
            p.warehouse.id,
            parcelQuote(p.warehouse.id)?.label ?? "",
          ]),
        ),
        payDeadline: deadline,
      })),
      voucherCode,
    );
    if (!ids) {
      setError("Stok, produk, varian, atau toko tidak lagi tersedia. Periksa keranjang.");
      return;
    }
    setDone(ids);
  };
  const opt = (on: boolean) =>
    `flex w-full items-start gap-3 rounded-md border p-4 text-left text-sm transition ${on ? "border-primary bg-brand-surface" : "bg-card hover:border-primary/50"}`;

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-8">
        <Link
          to="/keranjang"
          className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Kembali ke keranjang
        </Link>
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">Checkout</h1>
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">1. Terima barang</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              className={`h-auto justify-start gap-3 whitespace-normal p-4 ${delivery === "kurir" ? "border-primary bg-brand-surface" : ""}`}
              aria-pressed={delivery === "kurir"}
              onClick={() => {
                setDelivery("kurir");
                setError("");
              }}
            >
              <Truck />
              Kirim Kurir
            </Button>
            <Button
              variant="outline"
              className={`h-auto justify-start gap-3 whitespace-normal p-4 ${delivery === "pickup" ? "border-primary bg-brand-surface" : ""}`}
              aria-pressed={delivery === "pickup"}
              disabled={!shop?.pickupAddress?.trim()}
              onClick={() => {
                setDelivery("pickup");
                setError("");
              }}
            >
              <Store />
              Ambil di Toko
            </Button>
          </div>
          {delivery === "pickup" && (
            <div className="space-y-2 border-y py-4 text-sm">
              <p className="font-semibold">{shop?.name}</p>
              <p>{shop?.pickupAddress}</p>
              <p className="text-xs text-muted-foreground">{shop?.hours}</p>
              <p className="text-xs">
                Bayar online dahulu · tanpa ongkir · ambil maksimal 7 hari sejak Siap diambil, lewat
                batas otomatis batal & refund.
              </p>
            </div>
          )}
          <div className="flex gap-2 text-xs">
            <span className="self-center text-muted-foreground">Akun: {buyer?.name}</span>
            <Button asChild variant="link" size="sm">
              <Link to="/masuk" search={{ redirect: "/checkout" }}>
                Akun Saya
              </Link>
            </Button>
          </div>
          {delivery === "kurir" && addresses.length > 0 && (
            <label className="block space-y-2 text-sm">
              Alamat tersimpan
              <select
                aria-label="Pilih alamat tersimpan"
                className="h-10 w-full rounded-md border bg-background px-3"
                defaultValue={primaryAddress?.id ?? ""}
                onChange={(e) => {
                  const a = addresses.find((a) => a.id === e.target.value);
                  if (a) {
                    setForm({ name: a.name, phone: a.phone, address: a.address });
                    setCourier(null);
                    setParcelCouriers({});
                    setParcelCouriers({});
                  }
                }}
              >
                <option value="">Alamat lain</option>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {a.name}
                    {a.primary ? " (utama)" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {delivery === "kurir" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                aria-label="Nama penerima"
                placeholder="Nama penerima"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Input
                aria-label="Nomor HP"
                placeholder="Nomor HP (08…)"
                inputMode="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          )}
          {delivery === "kurir" && (
            <textarea
              aria-label="Alamat lengkap"
              placeholder="Alamat lengkap, kecamatan, kota, kode pos"
              rows={3}
              className="w-full rounded-md border bg-background p-3 text-sm"
              value={form.address}
              onChange={(e) => {
                setForm({ ...form, address: e.target.value });
                setCourier(null);
                setParcelCouriers({});
              }}
            />
          )}
        </section>
        {delivery === "kurir" && (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold">2. Pengiriman · EverPro</h2>
            {shippingPlan.error && (
              <p role="alert" className="text-sm text-sale">
                {shippingPlan.error}
              </p>
            )}
            {shippingPlan.parcels.length > 1 && (
              <div className="divide-y border-y">
                {shippingPlan.parcels.map((p, i) => (
                  <div key={p.warehouse.id} className="space-y-2 py-4">
                    <p className="text-sm font-semibold">
                      Paket {i + 1} · {p.warehouse.name} · {p.weightKg} kg
                    </p>
                    <p className="text-xs text-muted-foreground">{p.warehouse.address}</p>
                    <p className="text-xs">
                      {p.lines
                        .map((l) => `${lines[l.index]?.product.name ?? l.productId} × ${l.qty}`)
                        .join(", ")}
                    </p>
                    <label className="block text-xs">
                      Kurir paket {i + 1}
                      <select
                        aria-label={`Kurir paket ${i + 1}`}
                        value={parcelCouriers[p.warehouse.id] ?? courier ?? ""}
                        className="mt-2 h-10 w-full rounded-md border bg-background px-2 text-sm"
                        onChange={(e) =>
                          setParcelCouriers((cs) => ({ ...cs, [p.warehouse.id]: e.target.value }))
                        }
                      >
                        <option value="">Pilih kurir</option>
                        {COURIER_QUOTES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label} · {rp(c.perKg * p.weightKg)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {parcelQuote(p.warehouse.id) && (
                      <p className="text-sm">
                        Ongkir paket: {rp((parcelQuote(p.warehouse.id)?.perKg ?? 0) * p.weightKg)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {!form.address.trim() ? (
              <p className="text-sm text-muted-foreground">
                Isi alamat dulu untuk melihat tarif kurir.
              </p>
            ) : (
              <div className="space-y-2">
                {shippingPlan.parcels.length === 1 &&
                  COURIER_QUOTES.map((c) => (
                    <Button
                      variant="outline"
                      key={c.id}
                      type="button"
                      aria-pressed={courier === c.id}
                      className={`h-auto whitespace-normal ${opt(courier === c.id)}`}
                      onClick={() => setCourier(c.id)}
                    >
                      <span className="flex-1">
                        <b>{c.label}</b>{" "}
                        <span className="text-xs text-muted-foreground">
                          · {c.eta} · {weight} kg
                        </span>
                      </span>
                      <b>{rp(c.perKg * weight)}</b>
                    </Button>
                  ))}
                <p className="text-[11px] text-muted-foreground">
                  Tarif simulasi prototipe. Selisih berat di ekspedisi ditanggung toko.
                </p>
              </div>
            )}
          </section>
        )}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">3. Pembayaran · Midtrans</h2>
          <div className="space-y-2">
            {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => {
              const pm = PAYMENT_METHODS[m];
              return (
                <Button
                  variant="outline"
                  key={m}
                  type="button"
                  aria-pressed={method === m}
                  className={`h-auto whitespace-normal ${opt(method === m)}`}
                  onClick={() => setMethod(m)}
                >
                  {m === "qris" ? (
                    <QrCode className="h-5 w-5 text-primary" />
                  ) : (
                    <Landmark className="h-5 w-5 text-primary" />
                  )}
                  <span className="flex-1">
                    <b>{pm.label}</b>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Biaya {pm.rate ? `${(pm.rate * 100).toFixed(1)}%` : rp(pm.flat)}
                  </span>
                </Button>
              );
            })}
          </div>
        </section>
        {hasPO && (
          <label className="flex items-start gap-3 border-t pt-4 text-sm">
            <input
              type="checkbox"
              checked={poAgreed}
              onChange={(e) => setPoAgreed(e.target.checked)}
            />
            Saya menyetujui estimasi kirim:{" "}
            {lines
              .filter((l) => l.product.poDays)
              .map((l) => `${l.product.name} ±${l.product.poDays} hari setelah pembayaran`)
              .join("; ")}
          </label>
        )}
      </div>
      <aside className="h-fit space-y-3 border-t pt-5 lg:sticky lg:top-44 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
        <h2 className="font-display text-xl font-semibold">Ringkasan</h2>
        {lines.map((l) => (
          <div key={l.id + l.variant} className="flex justify-between gap-3 text-xs">
            <span>
              {l.qty}× {l.product.name}
              {!!l.product.poDays && (
                <span className="block text-primary">
                  Pre-Order · dikirim ±{l.product.poDays} hari
                </span>
              )}
            </span>
            <span>{rp(l.qty * l.product.price)}</span>
          </div>
        ))}
        <section className="space-y-2 border-t pt-3" aria-label="Voucher toko">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <TicketPercent className="h-4 w-4 text-primary" />
            Voucher toko
          </h3>
          {voucherCode && applied?.voucher ? (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border border-primary bg-brand-surface p-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold">{applied.voucher.code}</p>
                <p>{voucherSummary(applied.voucher)}</p>
                {applied.quote.error && <p className="mt-1 text-sale">{applied.quote.error}</p>}
                {applied.voucher.kind === "ongkir" && !shippingKnown && (
                  <p className="mt-1 text-muted-foreground">
                    Potongan muncul setelah kurir dipilih.
                  </p>
                )}
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                aria-label="Lepas voucher"
                onClick={() => setVoucherCode("")}
              >
                <X />
              </Button>
            </div>
          ) : (
            <>
              {listed.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => applyVoucher(v.code)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-dashed border-primary/50 bg-card p-3 text-left text-xs hover:border-primary"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{voucherSummary(v)}</span>
                    <span className="block text-muted-foreground">
                      {v.minSpend ? `Min. belanja ${rp(v.minSpend)}` : "Tanpa minimal belanja"} ·
                      s/d {v.endDate}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-primary">Pakai</span>
                </button>
              ))}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (voucherInput.trim()) applyVoucher(voucherInput);
                }}
              >
                <Input
                  aria-label="Kode voucher"
                  placeholder="Masukkan kode voucher"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value)}
                  maxLength={20}
                />
                <Button type="submit" variant="outline">
                  Pakai
                </Button>
              </form>
            </>
          )}
          {voucherError && (
            <p role="alert" className="text-xs text-sale">
              {voucherError}
            </p>
          )}
        </section>
        <div className="space-y-2 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{rp(total)}</span>
          </div>
          {productDiscount > 0 && (
            <div className="flex justify-between text-sale">
              <span>Voucher toko</span>
              <span>−{rp(productDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Ongkir</span>
            <span>
              {shippingKnown ? (
                rp(shipping)
              ) : (
                <span className="text-muted-foreground">Pilih kurir</span>
              )}
            </span>
          </div>
          {shippingDiscount > 0 && shippingKnown && (
            <div className="flex justify-between text-sale">
              <span>Potongan ongkir</span>
              <span>−{rp(shippingDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Biaya layanan</span>
            <span>{rp(sum.serviceFee)}</span>
          </div>
          <div className="flex justify-between">
            <span>Biaya pembayaran ({PAYMENT_METHODS[method].label})</span>
            <span>{shippingKnown ? rp(sum.paymentFee) : "—"}</span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t pt-3">
          <span className="font-semibold">Total bayar</span>
          <span className="font-display text-2xl font-bold text-sale">
            {shippingKnown ? rp(sum.total) : "—"}
          </span>
        </div>
        {error && (
          <p role="alert" className="text-xs text-sale">
            {error}
          </p>
        )}
        <Button
          variant="coral"
          size="lg"
          className="h-12 w-full rounded-md font-semibold shadow-none"
          onClick={submit}
        >
          Buat pesanan & bayar
        </Button>
        <p className="text-[11px] text-muted-foreground">
          {shop?.dualEntityEnabled && (
            <span className="mb-2 block">
              Satu pembayaran · invoice terpisah menurut entitas produk A/B.
            </span>
          )}
          Prototipe: tidak ada pembayaran sungguhan. Rencana fee Tabyte 5%; pencairan mengikuti
          penyelesaian pesanan. EverPro dan Midtrans belum tersambung.
        </p>
      </aside>
    </main>
  );
}
