import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Mail, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePrototype } from "@/lib/prototype";
import { Field, ProfileForm, BusinessForm } from "./shop-setup";
import { Status } from "./shared";

export function Onboarding() {
  const { shops, shop, setActiveShopId, acceptInvitation, goLiveFor } = usePrototype();
  const [requestedStep, setStep] = useState(0);
  const step =
    shop && ["Menunggu verifikasi", "Terverifikasi", "Aktif", "Ditangguhkan"].includes(shop.status)
      ? 3
      : shop?.status !== "Undangan terkirim" && requestedStep === 0
        ? 1
        : requestedStep;
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const invited = shops.filter((s) =>
    [
      "Undangan terkirim",
      "Menyiapkan toko",
      "Perlu revisi",
      "Menunggu verifikasi",
      "Terverifikasi",
    ].includes(s.status),
  );
  if (!started || !shop)
    return (
      <main className="mx-auto max-w-3xl px-5 py-10">
        <p className="text-xs text-muted-foreground">ONBOARDING PENJUAL</p>
        <h1 className="mb-7 mt-3 text-3xl font-extrabold text-brand-ink">
          Undangan toko<span className="text-coral">.</span>
        </h1>
        <div className="divide-y border-y">
          {invited.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-5">
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {s.email} · {s.id}.tabyte.id
                </p>
              </div>
              <Button
                onClick={() => {
                  setActiveShopId(s.id);
                  setStep(s.status === "Undangan terkirim" ? 0 : 1);
                  setStarted(true);
                }}
              >
                {" "}
                {s.status === "Undangan terkirim" ? "Buka undangan" : "Lanjutkan persiapan"}
                <ArrowRight />
              </Button>
            </div>
          ))}
        </div>
        {!invited.length && (
          <p className="py-5 text-sm text-muted-foreground">Belum ada undangan toko.</p>
        )}
        <Button asChild variant="outline" className="mt-6">
          <Link to="/admin/$section" params={{ section: "stores" }}>
            <Mail />
            Onboarding toko oleh Webmaster
          </Link>
        </Button>
        <p className="mt-6 text-xs text-muted-foreground">
          Mode prototipe · Undangan dan kata sandi hanya simulasi, tidak ada email dikirim.
        </p>
      </main>
    );
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <div className="mb-6 flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{shop.id}.tabyte.id</p>
          <h1 className="mt-2 text-3xl font-extrabold text-brand-ink">
            {shop.name}
            <span className="text-coral">.</span>
          </h1>
        </div>
        <Status>{shop.status}</Status>
      </div>
      <ol className="mb-8 grid grid-cols-4 border-b text-center text-xs">
        {["Terima undangan", "Profil toko", "Info usaha", "Kesiapan toko"].map((s, i) => (
          <li
            key={s}
            className={`border-b-2 px-1 pb-3 ${step === i ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
          >
            {i < step && <Check className="mr-1 inline h-3 w-3" />}
            {s}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <form
          className="max-w-lg space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            const password = String(d.get("password"));
            if (password.length < 8 || password !== d.get("confirm")) {
              setError("Kata sandi minimal 8 karakter dan konfirmasi harus sama.");
              return;
            }
            if (!acceptInvitation(shop.id, password, String(d.get("confirm")))) {
              setError("Undangan sudah diterima atau tidak lagi tersedia.");
              return;
            }
            e.currentTarget.reset();
            setStep(1);
          }}
        >
          <p className="text-sm">
            Undangan untuk {shop.owner} · {shop.email}
          </p>
          <Field label="Kata sandi simulasi">
            <Input name="password" type="password" minLength={8} required />
          </Field>
          <Field label="Konfirmasi kata sandi">
            <Input name="confirm" type="password" required />
          </Field>
          {error && (
            <p role="alert" className="text-xs text-sale">
              {error}
            </p>
          )}
          <Button type="submit">Terima undangan & lanjut</Button>
        </form>
      )}
      {step === 1 && <ProfileForm key={shop.id} shop={shop} onSaved={() => setStep(2)} />}
      {step === 2 && <BusinessForm key={shop.id} shop={shop} onSaved={() => setStep(3)} />}
      {step === 3 && (
        <div className="space-y-5">
          <h2 className="text-xl font-semibold">Kesiapan toko</h2>
          <p className="text-sm">
            {shop.status === "Menunggu verifikasi"
              ? "Dokumen menunggu pemeriksaan Webmaster."
              : shop.status === "Aktif"
                ? "Toko sudah aktif dan terverifikasi."
                : "Lengkapi persyaratan sebelum toko aktif."}
          </p>
          <p className="text-sm text-muted-foreground">
            Seller Center sudah tersedia untuk menyiapkan produk dan rekening, meskipun toko belum
            aktif untuk pembeli.
          </p>
          {goLiveFor(shop).map((m) => (
            <p key={m} className="border-b pb-3 text-sm text-sale">
              {m}
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/seller/$section" params={{ section: "products" }}>
                Upload produk pertama
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/seller/$section" params={{ section: "finance" }}>
                Siapkan rekening
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/seller">Buka Seller Center</Link>
            </Button>
          </div>
        </div>
      )}
      {step > 1 && step < 3 && (
        <Button className="mt-6" variant="ghost" onClick={() => setStep((s) => s - 1)}>
          Kembali
        </Button>
      )}
      <p className="mt-8 text-xs text-muted-foreground">
        Mode prototipe · Tidak ada akun atau email sungguhan.
      </p>
    </main>
  );
}
