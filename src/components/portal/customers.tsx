import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { usePrototype } from "@/lib/prototype";
import { shopCustomers } from "@/lib/customers";
import { formatDate, maskPhone } from "@/lib/commerce";
import { rp } from "@/lib/store-data";
import { Empty, PageTitle } from "./shared";

export function SellerCustomers() {
  const { shop, orders, returns, activeShopId } = usePrototype();
  const [search, setSearch] = useState("");
  if (!shop?.customersEnabled)
    return (
      <>
        <PageTitle eyebrow="SELLER CENTER / CUSTOMERS" title="Customers" />
        <Empty label="Menu Customers belum dibuka oleh Webmaster untuk toko ini." />
      </>
    );
  const customers = shopCustomers(orders, returns, activeShopId).filter((c) =>
    c.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / CUSTOMERS" title="Customers" />
      <div className="relative mb-5 max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari pelanggan"
          placeholder="Cari nama pelanggan"
          className="bg-background pl-9"
        />
      </div>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[640px]">
          <thead>
            <tr>
              <th>Pelanggan</th>
              <th>WhatsApp</th>
              <th>Invoice dibayar</th>
              <th>Belanja barang</th>
              <th>Terakhir bayar</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.key}>
                <td className="font-semibold">{c.name}</td>
                <td className="font-mono text-xs">{c.phone ? maskPhone(c.phone) : "—"}</td>
                <td>{c.invoices}</td>
                <td>{rp(c.spent)}</td>
                <td>{c.last ? formatDate(c.last) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!customers.length && <Empty label="Belum ada pelanggan dengan invoice dibayar." />}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Belanja barang dihitung dari invoice dibayar setelah voucher toko dan refund barang, tanpa
        ongkir. Nomor WhatsApp tetap disamarkan.
      </p>
    </>
  );
}
