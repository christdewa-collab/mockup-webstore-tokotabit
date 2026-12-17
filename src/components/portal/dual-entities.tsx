import { useState } from "react";
import { LockKeyhole, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePrototype, orderEarning } from "@/lib/prototype";
import { rp } from "@/lib/store-data";
import { type SalesEntity, type EntityKey } from "@/lib/workflow";
import { Field } from "./shop-setup";
import { PageTitle, Status } from "./shared";

export function SellerEntityRequest() {
  const { shop, entityRequests, requestDualEntity, myOrders } = usePrototype();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const latest = entityRequests.find((r) => r.shopId === shop?.id);
  return (
    <section className="my-6 space-y-3 border-y py-5">
      <h2 className="flex items-center gap-2 font-semibold">
        {shop?.dualEntityEnabled ? (
          <ShieldCheck className="h-5 w-5 text-primary" />
        ) : (
          <LockKeyhole className="h-5 w-5 text-primary" />
        )}
        Dua rekening & faktur pajak
      </h2>
      {shop?.dualEntityEnabled ? (
        <>
          <Status>Disetujui</Status>
          <p className="text-sm">Dibuka oleh Webmaster. Alokasi A/B tersedia di produk.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {shop.salesEntities?.map((e) => (
              <div className="border-l pl-3 text-xs" key={e.key}>
                <p className="font-semibold">
                  Entitas {e.key} · {e.legalName}
                </p>
                <p className="mt-1">
                  {e.bank} · {e.accountNumber}
                </p>
                <p className="mt-1">NPWP: {e.npwp}</p>
                <p className="mt-2">
                  Penjualan selesai:{" "}
                  {rp(
                    myOrders
                      .filter((o) => o.entitySnapshot?.key === e.key && o.status === "Selesai")
                      .reduce((n, o) => n + orderEarning(o), 0),
                  )}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Alokasi simulasi setelah fee · bukan transfer bank.
                </p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">
            Pengaturan hanya dilakukan Webmaster berdasarkan permintaan seller.
          </p>
          {latest && (
            <div className="space-y-2">
              <Status>{latest.status}</Status>
              <p className="text-xs">{latest.decisionNote || latest.note}</p>
            </div>
          )}
          {latest?.status !== "Menunggu" && (
            <form
              className="flex flex-col items-start gap-3 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                const result = requestDualEntity(note);
                setError(result ?? "");
                if (!result) setNote("");
              }}
            >
              <Input
                className="flex-1"
                aria-label="Alasan pengajuan dua rekening"
                placeholder="Alasan penggunaan dua rekening"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                required
              />
              <Button type="submit" variant="outline">
                <Send />
                Ajukan ke Webmaster
              </Button>
            </form>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-xs text-sale">
          {error}
        </p>
      )}
    </section>
  );
}
const blank = (key: EntityKey): SalesEntity => ({
  key,
  legalName: "",
  npwp: "",
  address: "",
  bank: "",
  accountNumber: "",
  accountName: "",
});
export function AdminEntityRequests() {
  const { shops, entityRequests, decideDualEntity, accounts } = usePrototype();
  const [selectedId, setSelectedId] = useState("");
  const [entities, setEntities] = useState<SalesEntity[]>([blank("A"), blank("B")]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const selected = entityRequests.find((r) => r.id === selectedId);
  const choose = (id: string) => {
    const r = entityRequests.find((r) => r.id === id);
    const s = shops.find((s) => s.id === r?.shopId);
    const bank = accounts.find(
      (a) => a.primary && (a.shopId ? a.shopId === s?.id : a.shop === s?.name),
    );
    setSelectedId(id);
    setError("");
    setNote(r?.decisionNote ?? "");
    setEntities(
      s?.salesEntities?.map((e) => ({ ...e })) ?? [
        {
          ...blank("A"),
          legalName: s?.legalName ?? "",
          npwp: s?.npwp ?? "",
          address: s?.legalAddress ?? s?.pickupAddress ?? "",
          bank: bank?.bank ?? "",
          accountNumber: bank?.number ?? "",
          accountName: bank?.name ?? "",
        },
        blank("B"),
      ],
    );
  };
  const decide = (approve: boolean) => {
    if (!selected) return;
    const result = decideDualEntity(selected.id, approve, entities, note);
    setError(result ?? "");
    if (!result) setSelectedId("");
  };
  return (
    <>
      <PageTitle eyebrow="WEBMASTER / REKENING & PAJAK" title="Dua rekening & pajak" />
      <p className="mb-5 text-sm text-muted-foreground">
        Pengajuan seller · hanya Webmaster membuka dan menetapkan kedua profil entitas.
      </p>
      {!entityRequests.length && <p className="border-y py-8 text-sm">Belum ada pengajuan.</p>}
      <div className="divide-y border-y">
        {entityRequests.map((r) => (
          <div className="flex flex-wrap items-center justify-between gap-3 py-4" key={r.id}>
            <div>
              <p className="font-semibold">
                {shops.find((s) => s.id === r.shopId)?.name ?? r.shopId}
              </p>
              <p className="mt-1 max-w-xl break-words text-xs">{r.note}</p>
              <div className="mt-2">
                <Status>{r.status}</Status>
              </div>
            </div>
            <Button variant="outline" onClick={() => choose(r.id)}>
              {r.status === "Menunggu" ? "Tinjau pengajuan" : "Lihat keputusan"}
            </Button>
          </div>
        ))}
      </div>
      {selected && (
        <section className="mt-7 space-y-5 border-t pt-6">
          <h2 className="text-xl font-bold">{shops.find((s) => s.id === selected.shopId)?.name}</h2>
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              decide(true);
            }}
          >
            <div className="grid gap-6 xl:grid-cols-2">
              {entities.map((entity) => (
                <fieldset
                  key={entity.key}
                  className="min-w-0 space-y-3 border-l pl-4"
                  disabled={selected.status !== "Menunggu"}
                >
                  <legend className="mb-3 font-semibold">Entitas {entity.key}</legend>
                  {(
                    [
                      ["legalName", "Nama badan / usaha"],
                      ["npwp", "NPWP"],
                      ["address", "Alamat pajak"],
                      ["bank", "Bank"],
                      ["accountNumber", "Nomor rekening"],
                      ["accountName", "Atas nama rekening"],
                    ] as const
                  ).map(([key, label]) => (
                    <Field key={key} label={`${label} ${entity.key}`}>
                      <Input
                        aria-label={`${label} ${entity.key}`}
                        value={entity[key]}
                        required
                        maxLength={key === "address" ? 500 : 200}
                        onChange={(e) =>
                          setEntities((es) =>
                            es.map((x) =>
                              x.key === entity.key ? { ...x, [key]: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </Field>
                  ))}
                </fieldset>
              ))}
            </div>
            <Field label="Catatan keputusan">
              <Input
                aria-label="Catatan keputusan"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            {selected.status === "Menunggu" ? (
              <div className="flex flex-wrap gap-2">
                <Button type="submit">
                  <ShieldCheck />
                  Setujui & buka fitur
                </Button>
                <Button type="button" variant="outline" onClick={() => decide(false)}>
                  Tolak pengajuan
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSelectedId("")}>
                  Tutup
                </Button>
              </div>
            ) : (
              <p className="text-sm">{selected.decisionNote || "Keputusan tersimpan"}</p>
            )}
            {error && (
              <p role="alert" className="text-sm text-sale">
                {error}
              </p>
            )}
          </form>
        </section>
      )}
      <p className="mt-6 text-xs text-muted-foreground">
        Prototipe · persetujuan tidak menghubungkan rekening nyata. Pembagian pembayaran dan
        e-Faktur resmi belum terhubung.
      </p>
    </>
  );
}
