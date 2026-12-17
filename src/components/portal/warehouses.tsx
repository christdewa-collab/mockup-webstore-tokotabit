import { WarehouseAddress } from "./warehouse-address";
import { useState } from "react";
import { Plus, Pencil, Warehouse as WarehouseIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype } from "@/lib/prototype";
import type { Warehouse } from "@/lib/warehouses";
import { Field } from "./shop-setup";
import { PageTitle, Status } from "./shared";
export function Warehouses() {
  const { myWarehouses, myCatalog, activeShopId, shop, saveWarehouse } = usePrototype();
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / GUDANG" title="Gudang toko">
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus />
          Tambah gudang
        </Button>
      </PageTitle>
      <div className="divide-y border-y">
        {myWarehouses.map((w) => (
          <section key={w.id} className="py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <WarehouseIcon className="h-6 w-6 text-primary" />
                <h2 className="font-bold">{w.name}</h2>
                {w.primary && <span className="text-xs text-primary">UTAMA</span>}
                <Status>{w.active ? "Aktif" : "Nonaktif"}</Status>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setEditing(w);
                  setOpen(true);
                }}
              >
                <Pencil />
                Kelola gudang & stok
              </Button>
            </div>
            <p className="mt-3 text-sm">
              {w.address} · {w.city}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {[w.village, w.district, w.province].filter(Boolean).join(" · ")} · {w.phone}
            </p>
            {w.latitude !== undefined && w.longitude !== undefined && (
              <a
                className="mt-2 inline-block text-xs text-primary"
                href={`https://www.google.com/maps?q=${w.latitude},${w.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                Lihat lokasi · {w.latitude}, {w.longitude}
              </a>
            )}
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-[380px]">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Stok tersedia</th>
                  </tr>
                </thead>
                <tbody>
                  {myCatalog.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{w.stocks[p.id] ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-auto">
          <DialogTitle>{editing ? "Kelola gudang" : "Tambah gudang"}</DialogTitle>
          <DialogDescription>
            Stok tersedia per lokasi; pesanan aktif melindungi perubahan gudang.
          </DialogDescription>
          <form
            key={editing?.id ?? "new"}
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const next: Warehouse = {
                id: editing?.id ?? crypto.randomUUID(),
                shopId: activeShopId,
                name: String(d.get("name")).trim(),
                address: String(d.get("address")).trim(),
                city: String(d.get("city")).trim(),
                province: String(d.get("province") ?? "").trim(),
                district: String(d.get("district") ?? "").trim(),
                village: String(d.get("village") ?? "").trim(),
                latitude: Number(d.get("latitude")),
                longitude: Number(d.get("longitude")),
                phone: String(d.get("phone")).trim(),
                active: d.get("active") === "on",
                primary: d.get("primary") === "on",
                stocks: Object.fromEntries(
                  myCatalog.map((p) => [p.id, Number(d.get(`stock-${p.id}`))]),
                ),
              };
              const err = saveWarehouse(next);
              if (err) toast.error(err);
              else {
                setOpen(false);
                toast.success("Gudang tersimpan");
              }
            }}
          >
            {[
              ["name", "Nama gudang", editing?.name ?? ""],
              ["address", "Alamat gudang", editing?.address ?? shop?.pickupAddress ?? ""],

              ["phone", "Telepon gudang", editing?.phone ?? shop?.whatsapp ?? ""],
            ].map(([key, label, value]) => (
              <Field key={key} label={label ?? "Gudang"}>
                <Input name={key} defaultValue={value} required />
              </Field>
            ))}
            <WarehouseAddress key={editing?.id ?? "new"} warehouse={editing} />
            <div className="flex gap-4 text-sm">
              <label className="flex gap-2">
                <input type="checkbox" name="active" defaultChecked={editing?.active ?? true} />
                Aktif
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  name="primary"
                  defaultChecked={editing?.primary ?? !myWarehouses.length}
                />
                Gudang utama
              </label>
            </div>
            <fieldset className="space-y-3 border-t pt-4">
              <legend className="font-bold text-sm">Stock opname gudang ini</legend>
              <p className="text-xs text-muted-foreground">
                Sesuaikan jumlah fisik per produk. Stok baru juga bisa dialokasikan dari form
                produk.
              </p>
              {myCatalog.map((p) => (
                <Field key={p.id} label={p.name}>
                  <Input
                    name={`stock-${p.id}`}
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={editing?.stocks[p.id] ?? 0}
                    required
                  />
                </Field>
              ))}
            </fieldset>
            <Button type="submit">Simpan gudang</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
