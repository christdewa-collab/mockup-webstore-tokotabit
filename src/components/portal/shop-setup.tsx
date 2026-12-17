import { cloneElement, isValidElement, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePrototype } from "@/lib/prototype";
import type { Shop, Attachment } from "@/lib/prototype-data";
import {
  REQUIRED_DOCS,
  missingDocs,
  profileMissing,
  canSubmitBusiness,
  type BusinessType,
} from "@/lib/workflow";
import {
  DEFAULT_RETURN_POLICY,
  OPERATING_DAYS,
  OPERATING_TIMES,
  validateOpening,
} from "@/lib/commerce";
import { DocumentInput } from "./documents";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const control =
    isValidElement<{ "aria-label"?: string }>(children) && children.type === "select"
      ? cloneElement(children, { "aria-label": label })
      : children;
  return (
    <label className="block space-y-2">
      <span className="text-xs font-medium">{label}</span>
      {control}
    </label>
  );
}
const control = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export function ProfileForm({ shop, onSaved }: { shop: Shop; onSaved?: () => void }) {
  const { setShops, accounts, setAccounts, withdrawals, setWithdrawals, log } = usePrototype();
  const [logo, setLogo] = useState(shop.logo ?? "");
  const [logoMode, setLogoMode] = useState<"image" | "text">(
    shop.logoMode ?? (shop.logo ? "image" : "text"),
  );
  const [logoText, setLogoText] = useState(shop.logoText ?? "");
  const [error, setError] = useState("");
  return (
    <form
      className="max-w-2xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const patch = {
          name: String(d.get("name")).trim(),
          city: String(d.get("city")).trim(),
          email: String(d.get("email")),
          description: String(d.get("description")).trim(),
          logo,
          logoMode,
          logoText: logoText.trim(),
          postalCode: String(d.get("postal")),
          whatsapp: String(d.get("wa")),
          pickupAddress: String(d.get("address")),
          hours: `${d.getAll("days").join(", ")} ${d.get("open")}–${d.get("close")}`,
          returnPolicy: String(d.get("policy")),
          pickupEnabled: false,
          opening: {
            days: d.getAll("days").map(String),
            open: String(d.get("open")),
            close: String(d.get("close")),
          },
        };
        if (!validateOpening(patch.opening.days, patch.opening.open, patch.opening.close)) {
          setError("Pilih hari operasional dan jam tutup setelah jam buka.");
          return;
        }
        const missing = profileMissing(patch);
        if (missing.length) {
          setError(`Lengkapi: ${missing.join(", ")}`);
          return;
        }
        setShops((ss) =>
          ss.map((s) =>
            s.id === shop.id ? { ...s, ...patch, profileComplete: true, setupRequired: true } : s,
          ),
        );
        if (shop.name !== patch.name) {
          setAccounts(
            accounts.map((a) =>
              a.shopId === shop.id || (!a.shopId && a.shop === shop.name)
                ? { ...a, shop: patch.name, shopId: shop.id }
                : a,
            ),
          );
          setWithdrawals(
            withdrawals.map((w) =>
              w.status === "Diajukan" &&
              (w.shopId === shop.id || (!w.shopId && w.shop === shop.name))
                ? { ...w, shop: patch.name, shopId: shop.id }
                : w,
            ),
          );
        }
        log(`${shop.name}: profil dilengkapi · Seller`);
        toast.success("Profil tersimpan");
        onSaved?.();
      }}
    >
      <Field label="Subdomain (tidak bisa diubah)">
        <Input value={`${shop.id}.tabyte.id`} readOnly />
      </Field>
      <fieldset className="space-y-3">
        <legend className="mb-3 text-xs font-medium">Logo toko (wajib)</legend>
        <Tabs
          value={logoMode}
          onValueChange={(value) => setLogoMode(value === "image" ? "image" : "text")}
        >
          <TabsList aria-label="Jenis logo toko">
            <TabsTrigger value="image">Unggah gambar</TabsTrigger>
            <TabsTrigger value="text">Ketik teks</TabsTrigger>
          </TabsList>
        </Tabs>
        {logoMode === "image" ? (
          <Field label="Gambar logo toko">
            <Input
              type="file"
              accept="image/png,image/jpeg"
              aria-label="Logo toko"
              required={!logo}
              onChange={(e) => {
                const file = e.target.files?.[0];
                setError("");
                if (file && /image\/(png|jpeg)/.test(file.type)) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") setLogo(reader.result);
                  };
                  reader.readAsDataURL(file);
                } else if (file) {
                  setError("Unggah logo dalam format PNG atau JPG.");
                }
              }}
            />
          </Field>
        ) : (
          <Field label="Teks logo toko">
            <Input
              value={logoText}
              maxLength={40}
              required
              onChange={(e) => setLogoText(e.target.value)}
              placeholder="Nama atau tulisan logo toko"
            />
          </Field>
        )}
        {logoMode === "image" && logo && (
          <img src={logo} alt="Logo toko" className="h-14 w-32 object-contain" />
        )}
        {logoMode === "text" && logoText.trim() && (
          <div className="flex min-h-14 w-40 items-center justify-center rounded bg-brand-surface p-2 text-center text-lg font-bold leading-tight text-brand-ink break-all">
            {logoText.trim()}
          </div>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama toko">
          <Input name="name" defaultValue={shop.name} required />
        </Field>
        <Field label="Email toko">
          <Input name="email" type="email" defaultValue={shop.email} required />
        </Field>
        <Field label="Kota asal pengiriman">
          <Input name="city" defaultValue={shop.city} required />
        </Field>
        <Field label="Kode pos asal">
          <Input name="postal" pattern="[0-9]{5}" defaultValue={shop.postalCode} required />
        </Field>
        <Field label="WhatsApp toko">
          <Input name="wa" pattern="[+0-9 ()-]{9,16}" defaultValue={shop.whatsapp} required />
        </Field>
      </div>
      <fieldset className="space-y-3 border-y py-4">
        <legend className="text-sm font-semibold">Jam operasional</legend>
        <div className="flex flex-wrap gap-3">
          {OPERATING_DAYS.map((day) => (
            <label key={day} className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                name="days"
                value={day}
                defaultChecked={
                  shop.opening?.days.includes(day) ?? OPERATING_DAYS.slice(0, 5).includes(day)
                }
              />
              {day}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {["open", "close"].map((key) => (
            <Field key={key} label={key === "open" ? "Jam buka" : "Jam tutup"}>
              <select
                name={key}
                className={control}
                defaultValue={
                  key === "open"
                    ? (shop.opening?.open ?? "09:00")
                    : (shop.opening?.close ?? "17:00")
                }
              >
                {OPERATING_TIMES.map((time) => (
                  <option key={time}>{time}</option>
                ))}
              </select>
            </Field>
          ))}
        </div>
      </fieldset>
      <Field label="Alamat asal pengiriman">
        <Input name="address" defaultValue={shop.pickupAddress} required />
      </Field>
      <Field label="Deskripsi toko">
        <textarea
          name="description"
          defaultValue={shop.description}
          rows={3}
          required
          className="w-full rounded-md border bg-background p-3 text-sm"
        />
      </Field>
      <Field label="Kebijakan retur">
        <textarea
          name="policy"
          defaultValue={shop.returnPolicy || DEFAULT_RETURN_POLICY}
          rows={3}
          required
          className="w-full rounded-md border bg-background p-3 text-sm"
        />
      </Field>
      {error && (
        <p role="alert" className="text-xs text-sale">
          {error}
        </p>
      )}
      <Button type="submit">{onSaved ? "Simpan & lanjut" : "Simpan profil"}</Button>
    </form>
  );
}
export function BusinessForm({ shop, onSaved }: { shop: Shop; onSaved?: () => void }) {
  const { setShops, log, notify } = usePrototype();
  const [type, setType] = useState<BusinessType>(shop.businessType);
  const [uploads, setUploads] = useState<Record<string, Attachment>>(shop.uploads ?? {});
  const [error, setError] = useState("");
  const missing = missingDocs(type, Object.keys(uploads));
  return (
    <form
      className="max-w-2xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (missing.length || !shop.profileComplete || !canSubmitBusiness(shop.status)) {
          setError("Terima undangan dan lengkapi profil serta dokumen terlebih dahulu.");
          return;
        }
        const d = new FormData(e.currentTarget);
        const patch = {
          businessType: type,
          legalName: String(d.get("legal")),
          legalAddress: String(d.get("address")),
          npwp: String(d.get("npwp")),
          nitku: String(d.get("nitku")),
          uploads,
          documents: Object.keys(uploads),
          reviewedDocs: [],
          documentReasons: {},
          verifiedBy: undefined,
          reason: undefined,
        };
        setShops((ss) =>
          ss.map((s) => (s.id === shop.id ? { ...s, ...patch, status: "Menunggu verifikasi" } : s)),
        );
        log(`${shop.name}: pengajuan usaha dengan dokumen lengkap · Seller`);
        notify(`${shop.name}: pengajuan masuk antrean Webmaster`);
        toast.success("Pengajuan masuk antrean verifikasi");
        onSaved?.();
      }}
    >
      {shop.reason && <p className="text-sm text-sale">Catatan admin: {shop.reason}</p>}
      <Field label="Jenis usaha">
        <select
          className={control}
          value={type}
          onChange={(e) => {
            setType(e.target.value === "Perusahaan" ? "Perusahaan" : "Perorangan");
            setUploads({});
          }}
        >
          <option>Perorangan</option>
          <option>Perusahaan</option>
        </select>
      </Field>
      <Field label="Nama legal">
        <Input name="legal" defaultValue={shop.legalName} required />
      </Field>
      <Field label="Alamat legal">
        <Input name="address" defaultValue={shop.legalAddress} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="NPWP">
          <Input name="npwp" defaultValue={shop.npwp} required />
        </Field>
        <Field label="NITKU">
          <Input name="nitku" defaultValue={shop.nitku} required />
        </Field>
      </div>
      {REQUIRED_DOCS[type].map((doc) => (
        <div key={doc} className="space-y-2 border-b pb-4">
          {shop.documentReasons?.[doc] && (
            <p className="text-xs text-sale">
              {doc}: {shop.documentReasons[doc]}
            </p>
          )}
          <DocumentInput
            label={`Unggah ${doc}`}
            {...(uploads[doc] ? { value: uploads[doc] } : {})}
            onChange={(file) => setUploads((u) => ({ ...u, [doc]: file }))}
          />
        </div>
      ))}
      {missing.length > 0 && (
        <p className="text-xs text-sale">Belum lengkap: {missing.join(", ")}</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-sale">
          {error}
        </p>
      )}
      <Button type="submit" disabled={missing.length > 0 || !canSubmitBusiness(shop.status)}>
        {onSaved ? "Ajukan verifikasi & lanjut" : "Ajukan verifikasi"}
      </Button>
    </form>
  );
}
