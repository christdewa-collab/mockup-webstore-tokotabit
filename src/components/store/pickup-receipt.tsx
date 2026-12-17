import { useEffect, useRef } from "react";
import { ShieldCheck, Store } from "lucide-react";
import type { Order } from "@/lib/prototype-data";
import { pickupDeadline } from "@/lib/workflow";
import { formatDate } from "@/lib/commerce";

export function PickupReceipt({ order }: { order: Order }) {
  const barcode = useRef<SVGSVGElement>(null);
  const active = order.status === "Siap diambil";
  useEffect(() => {
    let cancelled = false;
    if (active && order.pickupCode)
      import("jsbarcode").then(({ default: render }) => {
        if (!cancelled && barcode.current && order.pickupCode)
          render(barcode.current, order.pickupCode, {
            format: "CODE128",
            width: 1.7,
            height: 60,
            displayValue: false,
            margin: 12,
          });
      });
    return () => {
      cancelled = true;
    };
  }, [active, order.pickupCode]);
  return (
    <section className="space-y-3 border-y py-4" aria-label="Receipt pengambilan">
      <h2 className="flex items-center gap-2 font-semibold">
        <Store className="h-5 w-5 text-primary" />
        Bukti Ambil di Toko
      </h2>
      {order.pickupAddress && <p className="break-words text-sm">{order.pickupAddress}</p>}
      {active ? (
        <>
          <svg
            ref={barcode}
            role="img"
            aria-label={`Barcode pengambilan ${order.pickupCode}`}
            className="h-24 w-full max-w-sm"
          />
          <p className="break-all font-mono text-2xl font-bold text-primary">{order.pickupCode}</p>
          <p className="text-xs">
            Batas ambil:{" "}
            {order.pickupReadyAt
              ? formatDate(pickupDeadline(order.pickupReadyAt))
              : "7 hari sejak siap"}
          </p>
          <p className="text-xs text-muted-foreground">
            Tunjukkan kode kepada seller. Lewat 7 hari, pesanan otomatis dibatalkan dan dana
            direfund.
          </p>
        </>
      ) : order.pickupCollectedAt ? (
        <p className="flex items-center gap-2 text-sm text-success">
          <ShieldCheck className="h-4 w-4" />
          Sudah diambil · {formatDate(order.pickupCollectedAt)} · kode sudah digunakan
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {order.status === "Dibatalkan"
            ? "Pesanan dibatalkan. Kode tidak berlaku."
            : "Kode tersedia setelah status Siap diambil."}
        </p>
      )}
      {order.receiptDelivery && (
        <p className="text-xs text-muted-foreground">
          Pengiriman receipt WA/email: belum terhubung. Receipt tersedia di akun ini.
        </p>
      )}
    </section>
  );
}
