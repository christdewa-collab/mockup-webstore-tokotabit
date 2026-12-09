import { useState } from "react";
import { Plus, Shuffle, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype } from "@/lib/prototype";
import { CATEGORIES, rp } from "@/lib/store-data";
import {
  randomVoucherCode,
  voucherSummary,
  type Voucher,
  type VoucherKind,
  type VoucherScope,
} from "@/lib/vouchers";
import { Field } from "./shop-setup";
import { PageTitle, Empty, Status } from "./shared";

const control = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const SCOPE_LABEL: Record<VoucherScope, string> = {
  semua: "Semua produk",
  produk: "Produk tertentu",
  kategori: "Kategori tertentu",
  etalase: "Etalase tertentu",
};
const plusDays = (iso: string, days: number) =>
  new Date(new Date(`${iso}T00:00:00Z`).getTime() + days * 86400000).toISOString().slice(0, 10);

export function SellerVouchers() {
  const { myVouchers, setVoucherActive, voucherUsage, clock } = usePrototype();
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [open, setOpen] = useState(false);
  const today = clock().slice(0, 10);
  const state = (v: Voucher) =>
    !v.active
      ? "Nonaktif"
      : today < v.startDate
        ? "Belum mulai"
        : today > v.endDate
          ? "Berakhir"
          : voucherUsage(v.id).total >= v.quota
            ? "Kuota habis"
            : "Aktif";
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / VOUCHER" title="Voucher toko">
        <Button
          variant="coral"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus />
          Buat voucher
        </Button>
      </PageTitle>
      <p className="mb-5 max-w-3xl text-xs text-muted-foreground">
        Voucher ditanggung toko. Fee Tabyte 5% dihitung dari harga jual setelah voucher toko, tidak
        dari harga coret dan tidak dari ongkir. Potongan ongkir dibayar dari pendapatan toko.
      </p>
      <div className="overflow-x-auto border-y bg-background">
        <table className="min-w-[860px]">
          <thead>
            <tr>
              <th>Voucher</th>
              <th>Potongan</th>
              <th>Min. belanja</th>
              <th>Berlaku untuk</th>
              <th>Periode</th>
              <th>Terpakai</th>
              <th>Status</th>
              <th>Aktif</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {myVouchers.map((v) => (
              <tr key={v.id}>
                <td>
                  <p className="font-semibold">{v.name}</p>
                  <p className="font-mono text-xs text-primary">{v.code}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {v.singleUse
                      ? "Kode unik sekali pakai"
                      : v.showAtCheckout
                        ? "Tampil di checkout"
                        : "Hanya lewat kode"}
                    {v.onePerBuyer ? " · 1 pembeli 1x" : ""}
                  </p>
                </td>
                <td className="text-xs">{voucherSummary(v)}</td>
                <td className="text-xs">{v.minSpend ? rp(v.minSpend) : "—"}</td>
                <td className="text-xs">
                  {SCOPE_LABEL[v.scope]}
                  {v.scope !== "semua" && ` (${v.targetIds.length})`}
                </td>
                <td className="whitespace-nowrap text-xs">
                  {v.startDate} – {v.endDate}
                </td>
                <td className="text-xs">
                  {voucherUsage(v.id).total}/{v.quota}
                </td>
                <td>
                  <Status>{state(v)}</Status>
                </td>
                <td>
                  <Switch
                    checked={v.active}
                    aria-label={`Aktifkan voucher ${v.code}`}
                    onCheckedChange={(on) => setVoucherActive(v.id, on)}
                  />
                </td>
                <td>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditing(v);
                      setOpen(true);
                    }}
                  >
                    Ubah
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!myVouchers.length && <Empty label="Belum ada voucher" />}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogTitle>{editing ? "Ubah voucher" : "Buat voucher"}</DialogTitle>
          <DialogDescription>
            Atur jenis potongan, minimal belanja, produk yang berlaku, dan periode.
          </DialogDescription>
          {open && (
            <VoucherForm
              key={editing?.id ?? "new"}
              initial={editing}
              today={today}
              onSaved={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function VoucherForm({
  initial,
  today,
  onSaved,
}: {
  initial: Voucher | null;
  today: string;
  onSaved: () => void;
}) {
  const { saveVoucher, activeShopId, myCatalog, collections } = usePrototype();
  const [v, setV] = useState<Voucher>(
    initial ?? {
      id: crypto.randomUUID(),
      shopId: activeShopId,
      name: "",
      code: "",
      kind: "persen",
      value: 10,
      maxDiscount: 25000,
      minSpend: 0,
      scope: "semua",
      targetIds: [],
      startDate: today,
      endDate: plusDays(today, 30),
      quota: 100,
      singleUse: false,
      onePerBuyer: true,
      showAtCheckout: true,
      active: true,
    },
  );
  const [error, setError] = useState("");
  const set = (patch: Partial<Voucher>) => setV((x) => ({ ...x, ...patch }));
  const num = (value: string) => (value === "" ? 0 : Math.floor(Number(value)));
  const myCollections = collections.filter((c) => c.shopId === activeShopId);
  const usedCategories = CATEGORIES.filter((c) => myCatalog.some((p) => p.category === c.id));
  const targets =
    v.scope === "produk"
      ? myCatalog.map((p) => ({ id: p.id, label: p.name }))
      : v.scope === "kategori"
        ? usedCategories.map((c) => ({ id: c.id, label: c.label }))
        : v.scope === "etalase"
          ? myCollections.map((c) => ({ id: c.id, label: c.name }))
          : [];
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const err = saveVoucher(v);
        if (err) {
          setError(err);
          return;
        }
        toast.success("Voucher tersimpan");
        onSaved();
      }}
    >
      <Field label="Nama voucher">
        <Input
          value={v.name}
          maxLength={60}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Contoh: Diskon akhir tahun"
          required
        />
      </Field>
      <Field label="Jenis voucher">
        <select
          className={control}
          value={v.kind}
          onChange={(e) => {
            const kind = e.target.value as VoucherKind;
            set({
              kind,
              value: kind === "persen" ? 10 : kind === "nominal" ? 10000 : 0,
              maxDiscount: kind === "nominal" ? 0 : 20000,
            });
          }}
        >
          <option value="persen">Diskon persen (%)</option>
          <option value="nominal">Potongan nominal (Rp)</option>
          <option value="ongkir">Potongan ongkir</option>
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        {v.kind === "persen" && (
          <>
            <Field label="Diskon (%)">
              <Input
                type="number"
                min="1"
                max="90"
                value={v.value || ""}
                onChange={(e) => set({ value: num(e.target.value) })}
                required
              />
            </Field>
            <Field label="Maksimal potongan (Rp)">
              <Input
                type="number"
                min="1"
                value={v.maxDiscount || ""}
                onChange={(e) => set({ maxDiscount: num(e.target.value) })}
                required
              />
            </Field>
          </>
        )}
        {v.kind === "nominal" && (
          <Field label="Nominal potongan (Rp)">
            <Input
              type="number"
              min="1"
              value={v.value || ""}
              onChange={(e) => set({ value: num(e.target.value) })}
              required
            />
          </Field>
        )}
        {v.kind === "ongkir" && (
          <Field label="Maksimal potongan ongkir (Rp)">
            <Input
              type="number"
              min="1"
              value={v.maxDiscount || ""}
              onChange={(e) => set({ maxDiscount: num(e.target.value) })}
              required
            />
          </Field>
        )}
        <Field label="Minimal belanja (Rp)">
          <Input
            type="number"
            min="0"
            value={v.minSpend || ""}
            placeholder="0 = tanpa minimal"
            onChange={(e) => set({ minSpend: num(e.target.value) })}
          />
        </Field>
      </div>
      <Field label="Berlaku untuk">
        <select
          className={control}
          value={v.scope}
          onChange={(e) => set({ scope: e.target.value as VoucherScope, targetIds: [] })}
        >
          {(Object.keys(SCOPE_LABEL) as VoucherScope[]).map((s) => (
            <option key={s} value={s}>
              {SCOPE_LABEL[s]}
            </option>
          ))}
        </select>
      </Field>
      {v.scope !== "semua" && (
        <fieldset className="max-h-52 space-y-2 overflow-y-auto rounded-md border p-3">
          <legend className="px-1 text-xs font-medium">
            Pilih {SCOPE_LABEL[v.scope].toLowerCase()}
          </legend>
          {targets.map((t) => (
            <label key={t.id} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={v.targetIds.includes(t.id)}
                onChange={(e) =>
                  set({
                    targetIds: e.target.checked
                      ? [...v.targetIds, t.id]
                      : v.targetIds.filter((id) => id !== t.id),
                  })
                }
              />
              {t.label}
            </label>
          ))}
          {!targets.length && (
            <p className="text-xs text-muted-foreground">
              {v.scope === "etalase"
                ? "Belum ada etalase. Buat dulu di menu Etalase."
                : "Belum ada data."}
            </p>
          )}
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mulai">
          <Input
            type="date"
            value={v.startDate}
            onChange={(e) => set({ startDate: e.target.value })}
            required
          />
        </Field>
        <Field label="Berakhir">
          <Input
            type="date"
            value={v.endDate}
            min={v.startDate}
            onChange={(e) => set({ endDate: e.target.value })}
            required
          />
        </Field>
      </div>
      <fieldset className="space-y-3 rounded-md border p-3">
        <legend className="px-1 text-xs font-medium">Kode & pemakaian</legend>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={v.singleUse}
            onChange={(e) =>
              set(
                e.target.checked
                  ? {
                      singleUse: true,
                      quota: 1,
                      showAtCheckout: false,
                      code: v.code || randomVoucherCode(),
                    }
                  : { singleUse: false, quota: 100, showAtCheckout: true },
              )
            }
          />
          <span>
            Kode unik sekali pakai
            <span className="block text-xs text-muted-foreground">
              Hanya bisa dipakai 1 kali oleh siapa pun, tidak tampil di checkout.
            </span>
          </span>
        </label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <Field label="Kode voucher">
            <Input
              value={v.code}
              maxLength={20}
              className="font-mono uppercase"
              onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, "") })}
              placeholder="HEMAT10"
              required
            />
          </Field>
          <Button
            type="button"
            variant="outline"
            onClick={() => set({ code: randomVoucherCode() })}
            aria-label="Buat kode acak"
          >
            <Shuffle />
            Acak
          </Button>
        </div>
        {!v.singleUse && (
          <>
            <Field label="Kuota pemakaian">
              <Input
                type="number"
                min="1"
                value={v.quota || ""}
                onChange={(e) => set({ quota: num(e.target.value) })}
                required
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={v.showAtCheckout}
                onChange={(e) => set({ showAtCheckout: e.target.checked })}
              />
              Tampilkan di checkout
            </label>
          </>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={v.onePerBuyer}
            onChange={(e) => set({ onePerBuyer: e.target.checked })}
          />
          1 pembeli hanya boleh pakai 1 kali
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-xs text-sale">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full">
        <TicketPercent />
        Simpan voucher
      </Button>
    </form>
  );
}
