import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { PackageSearch, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Status } from "@/components/portal/shared";
import { ProductTile } from "./parts";
import { usePrototype, orderSubtotal, orderGoodsPaid } from "@/lib/prototype";
import { rp } from "@/lib/store-data";
import {
  BUYER_ORDER_TABS,
  matchesBuyerOrderTab,
  isPickupOrder,
  type BuyerOrderTab,
} from "@/lib/workflow";
import type { Order } from "@/lib/prototype-data";

export function BuyerOrderList({
  orders,
  onOpen,
}: {
  orders: Order[];
  onOpen: (id: string) => void;
}) {
  const { buyer, shop, returns, myCatalog } = usePrototype();
  const [tab, setTab] = useState<BuyerOrderTab>("all");
  const filtered = orders.filter((o) =>
    matchesBuyerOrderTab(
      o,
      tab,
      returns.find((r) => r.orderId === o.id),
    ),
  );
  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs text-muted-foreground">{shop?.name}</p>
          <h1 className="text-3xl font-bold text-brand-ink">
            Pesanan Saya<span className="text-coral">.</span>
          </h1>
          {buyer && <p className="mt-2 text-sm text-muted-foreground">{buyer.name}</p>}
        </div>
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          const found = BUYER_ORDER_TABS.find((t) => t.id === value);
          if (found) setTab(found.id);
        }}
      >
        <div className="overflow-x-auto border-b">
          <TabsList
            aria-label="Status pesanan"
            className="flex h-auto w-max min-w-full justify-start gap-1 rounded-none bg-transparent p-0"
          >
            {BUYER_ORDER_TABS.map((t) => (
              <TabsTrigger
                key={t.id}
                value={t.id}
                className="h-11 min-w-0 shrink-0 gap-1 rounded-none border-b-2 border-transparent px-1 text-xs data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:shadow-none lg:px-3"
              >
                {t.label}
                <span className="min-w-4 text-center tabular-nums text-muted-foreground">
                  {
                    new Set(
                      orders
                        .filter((o) =>
                          matchesBuyerOrderTab(
                            o,
                            t.id,
                            returns.find((r) => r.orderId === o.id),
                          ),
                        )
                        .map((o) => o.invoiceId ?? o.id),
                    ).size
                  }
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {BUYER_ORDER_TABS.map((t) => (
          <TabsContent key={t.id} value={t.id} className="mt-0">
            {t.id === tab &&
              (filtered.length ? (
                <div className="divide-y border-b">
                  {filtered.map((o) => {
                    const product = myCatalog.find((p) => p.id === o.productId);
                    const ret = returns.find((r) => r.orderId === o.id);
                    const refund =
                      ret?.status === "Direfund"
                        ? (ret.refund ?? orderGoodsPaid(o))
                        : o.status === "Dibatalkan" && o.paidAt
                          ? (o.totalPaid ?? orderSubtotal(o))
                          : 0;
                    return (
                      <article key={o.id} className="py-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-muted-foreground">
                            {o.invoiceId ?? o.id} {o.shipmentId ? `· ${o.shipmentId}` : ""}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Status>{o.status}</Status>
                            {ret && <Status>{ret.status}</Status>}
                          </div>
                        </div>
                        <div className="flex items-start gap-3 sm:gap-5">
                          {product && (
                            <Link
                              to="/produk/$id"
                              params={{ id: product.id }}
                              className="w-20 shrink-0 overflow-hidden rounded-md border sm:w-24"
                            >
                              <ProductTile p={product} />
                            </Link>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">{product?.name ?? o.productId}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {o.variant ? `${o.variant} · ` : ""}
                              {o.qty} barang
                            </p>
                            <p className="mt-2 text-sm font-medium">
                              {rp(o.unitPrice ?? product?.price ?? 0)} × {o.qty}
                            </p>
                            <p className="mt-2 text-xs text-muted-foreground">
                              {isPickupOrder(o) ? "Ambil di toko" : o.courier}
                              {o.type === "preorder" ? ` · Pre-Order ±${o.poDays ?? 0} hari` : ""}
                            </p>
                            {o.warehouseId && (
                              <p className="mt-2 text-xs text-muted-foreground">
                                {o.warehouseName} · {o.parcelWeightKg} kg · Ongkir paket{" "}
                                {rp(o.shippingCost ?? 0)}
                              </p>
                            )}
                            {refund > 0 && (
                              <p className="mt-2 text-xs font-medium text-success">
                                Refund {rp(refund)} melalui metode pembayaran asal (simulasi)
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                          <p className="mr-auto text-xs text-muted-foreground">
                            Total barang{" "}
                            <b className="ml-2 text-sm text-foreground">{rp(orderSubtotal(o))}</b>
                          </p>
                          <Button
                            variant={o.status === "Belum bayar" ? "default" : "outline"}
                            size="sm"
                            onClick={() => onOpen(o.id)}
                          >
                            {o.status === "Belum bayar" ? "Detail pembayaran" : "Detail pesanan"}
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="border-b py-14 text-center">
                  <PackageSearch className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
                  <h2 className="text-lg font-semibold">
                    {!buyer
                      ? "Masuk untuk melihat pesananmu"
                      : tab === "all"
                        ? "Belum ada pesanan"
                        : `Belum ada pesanan ${t.label.toLowerCase()}`}
                  </h2>
                  <Button asChild variant={!buyer ? "default" : "outline"} className="mt-5">
                    {!buyer ? (
                      <Link to="/masuk" search={{ redirect: "/pesanan" }}>
                        <UserRound />
                        Login Pembeli
                      </Link>
                    ) : (
                      <Link to="/">Belanja sekarang</Link>
                    )}
                  </Button>
                </div>
              ))}
          </TabsContent>
        ))}
      </Tabs>
      <p className="mt-6 text-xs text-muted-foreground">
        Mode prototipe · Akun, pesanan, dan refund hanya simulasi.
      </p>
    </>
  );
}
