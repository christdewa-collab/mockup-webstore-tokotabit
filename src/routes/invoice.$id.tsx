import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Printer, ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePrototype } from "@/lib/prototype";
import { buildDigitalInvoices } from "@/lib/invoices";
import { buyerMatchesOrder, isPickupOrder } from "@/lib/workflow";
import { pageMeta } from "@/lib/page-meta";
import { rp, getProduct } from "@/lib/store-data";
import { PickupReceipt } from "@/components/store/pickup-receipt";

export const Route = createFileRoute("/invoice/$id")({
  head: () =>
    pageMeta(
      "Invoice Digital Pembeli",
      "Rincian invoice digital Tabyte, dokumen per entitas dan receipt pengambilan milik akun pembeli.",
    ),
  component: InvoicePage,
});
function InvoicePage() {
  const { id } = Route.useParams();
  const { myOrders, buyer } = usePrototype();
  const invoice = buildDigitalInvoices(myOrders.filter((o) => buyerMatchesOrder(buyer, o))).find(
    (i) => i.id === id,
  );
  const [error, setError] = useState("");
  if (!invoice)
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-2xl font-bold">Invoice tidak tersedia</h1>
        <p className="my-4 text-sm">
          Masuk ke akun pemilik pesanan di toko ini. Data prototipe hilang setelah halaman dimuat
          ulang.
        </p>
        <Button asChild>
          <Link to="/pesanan">Pesanan Saya</Link>
        </Button>
      </main>
    );
  const first = invoice.orders[0];
  const pdf = async (tax = false) => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      let y = 20;
      const line = (text: string, size = 11) => {
        doc.setFontSize(size);
        for (const part of doc.splitTextToSize(text, 175) as string[]) {
          if (y > 275) {
            doc.addPage();
            y = 20;
          }
          doc.text(part, 18, y);
          y += 7;
        }
      };
      line(tax ? "DRAFT FAKTUR PAJAK - BUKAN E-FAKTUR RESMI" : "INVOICE DIGITAL - PROTOTIPE", 15);
      line(invoice.id);
      line(`Referensi satu pembayaran: ${invoice.paymentId}`);
      line(`Penjual: ${invoice.entity?.legalName ?? "Belum tersedia"}`);
      line(`NPWP: ${invoice.entity?.npwp ?? "Belum tersedia"}`);
      line(`Alamat usaha: ${invoice.entity?.address ?? "Belum tersedia"}`);
      line(`Pembeli: ${first?.buyer ?? ""}`);
      line(`Email: ${first?.buyerEmail ?? ""}`);
      for (const o of invoice.orders)
        line(
          `${o.productName ?? getProduct(o.productId)?.name ?? o.productId} - ${o.qty} x ${rp(o.unitPrice ?? getProduct(o.productId)?.price ?? 0)} - ${o.status}`,
        );
      line(`Subtotal barang: ${rp(invoice.goods)}`);
      line(`Voucher: -${rp(invoice.discount)}`);
      if (tax) {
        line(`Nilai barang setelah voucher: ${rp(invoice.goodsAfterDiscount)}`);
        line("Ongkir dibayarkan platform ke ekspedisi, bukan bagian penjualan entitas.");
      } else {
        line(
          `Ongkir & biaya pembayaran teralokasi (bukan pendapatan entitas): ${rp(invoice.total - invoice.goodsAfterDiscount)}`,
        );
        line(`Total invoice: ${rp(invoice.total)}`);
      }
      line(`Refund: ${rp(invoice.refunded)}`);
      if (tax)
        line(
          "Nomor e-Faktur, DPP dan PPN belum tersedia. Penerbitan resmi membutuhkan data pajak yang sah dan integrasi perpajakan.",
        );
      for (const o of invoice.orders.filter(isPickupOrder)) {
        line(`Lokasi pickup: ${o.pickupAddress ?? o.originAddress ?? ""}`);
        if (o.status === "Siap diambil") line(`Kode pickup: ${o.pickupCode ?? "Belum siap"}`);
        if (o.pickupCollectedAt) line(`Sudah diambil: ${o.pickupCollectedAt}`);
      }
      doc.save(`${tax ? "draft-pajak-" : ""}${invoice.id}.pdf`);
    } catch {
      setError("PDF belum bisa diunduh. Gunakan Cetak / Simpan PDF.");
    }
  };
  return (
    <main className="invoice-document mx-auto max-w-3xl space-y-6 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button asChild variant="ghost">
          <Link to="/pesanan">
            <ArrowLeft />
            Pesanan Saya
          </Link>
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            Cetak / Simpan PDF
          </Button>
          <Button onClick={() => void pdf()}>
            <Download />
            Unduh invoice
          </Button>
        </div>
      </div>
      <header className="flex flex-wrap justify-between gap-4 border-y py-6">
        <div>
          <p className="mb-2 text-xs font-semibold text-primary">TABYTE / INVOICE DIGITAL</p>
          <h1 className="text-2xl font-bold">{invoice.id}</h1>
          <p className="mt-2 text-sm">Referensi pembayaran: {invoice.paymentId}</p>
        </div>
        <p className="text-sm font-semibold">{invoice.paid ? "Dibayar" : "Belum bayar"}</p>
      </header>
      <div className="grid gap-5 sm:grid-cols-2">
        <section>
          <h2 className="mb-2 text-xs text-muted-foreground">
            Penjual · Entitas {invoice.entity?.key ?? "A"}
          </h2>
          <p className="font-semibold">{invoice.entity?.legalName}</p>
          <p className="mt-1 break-words text-sm">{invoice.entity?.address}</p>
          <p className="mt-1 text-xs">NPWP: {invoice.entity?.npwp || "Belum tersedia"}</p>
        </section>
        <section>
          <h2 className="mb-2 text-xs text-muted-foreground">Pembeli</h2>
          <p className="font-semibold">{first?.buyer}</p>
          <p className="mt-1 break-words text-sm">{first?.buyerEmail}</p>
        </section>
      </div>
      <section className="divide-y border-y">
        {invoice.orders.map((o) => (
          <div key={o.id} className="flex justify-between gap-3 py-4 text-sm">
            <div className="min-w-0">
              <p className="font-semibold">
                {o.productName ?? getProduct(o.productId)?.name ?? o.productId}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {o.qty} × {rp(o.unitPrice ?? getProduct(o.productId)?.price ?? 0)} · {o.variant} ·{" "}
                {o.status}
              </p>
            </div>
            <p className="shrink-0">
              {rp((o.unitPrice ?? getProduct(o.productId)?.price ?? 0) * o.qty)}
            </p>
          </div>
        ))}
      </section>
      <dl className="ml-auto max-w-sm space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Subtotal</dt>
          <dd>{rp(invoice.goods)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Voucher toko</dt>
          <dd>−{rp(invoice.discount)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Ongkir & biaya pembayaran (di luar penjualan entitas)</dt>
          <dd>{rp(invoice.total - invoice.goods + invoice.discount)}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t pt-3 font-bold">
          <dt>Total invoice</dt>
          <dd>{rp(invoice.total)}</dd>
        </div>
        {invoice.refunded > 0 && (
          <div className="flex justify-between gap-3 text-sale">
            <dt>Refund metode asal</dt>
            <dd>{rp(invoice.refunded)}</dd>
          </div>
        )}
      </dl>
      {invoice.orders.filter(isPickupOrder).map((o) => (
        <PickupReceipt key={o.id} order={o} />
      ))}
      {invoice.paid && (
        <section className="space-y-3 border-t pt-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-primary" />
            Faktur Pajak · Entitas {invoice.entity?.key ?? "A"}
          </h2>
          <p className="text-sm">
            Nilai barang setelah voucher: {rp(invoice.goodsAfterDiscount)}. Ongkir dan biaya
            pembayaran tidak masuk penjualan entitas.
          </p>
          <p className="text-sm">Draft · belum diterbitkan sebagai e-Faktur resmi.</p>
          <p className="text-xs text-muted-foreground">
            Nomor faktur, DPP dan PPN belum tersedia; tidak ada pajak yang dikarang atau dipungut
            oleh prototipe.
          </p>
          <Button className="print:hidden" variant="outline" onClick={() => void pdf(true)}>
            <Download />
            Unduh draft pajak
          </Button>
        </section>
      )}
      {error && (
        <p role="alert" className="text-sm text-sale">
          {error}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Dokumen prototipe, bukan bukti pembayaran nyata. Pencairan rekening, pengiriman WA/email dan
        e-Faktur resmi belum terhubung.
      </p>
    </main>
  );
}
