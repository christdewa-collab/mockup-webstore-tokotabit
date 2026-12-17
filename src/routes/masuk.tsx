import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field } from "@/components/portal/shop-setup";
import { pageMeta } from "@/lib/page-meta";
import { buyerDestination } from "@/lib/buyer-storefront";
import { usePrototype } from "@/lib/prototype";
import { AccountPanel } from "@/components/store/account";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/masuk")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { redirect?: "/" | "/checkout" | "/pesanan"; mode?: "signup" } => ({
    ...(search["redirect"] ? { redirect: buyerDestination(search["redirect"]) } : {}),
    ...(search["mode"] === "signup" ? { mode: "signup" as const } : {}),
  }),
  head: () =>
    pageMeta(
      "Masuk & Daftar Pembeli",
      "Daftar dengan nama, WhatsApp, email dan kata sandi tanpa alamat; verifikasi WA sebelum checkout di Tabyte.",
    ),
  component: BuyerAccount,
});
function BuyerAccount() {
  const {
    buyer,
    signupBuyer,
    loginBuyer,
    shop,
    verifyBuyerOtp,
    resendBuyerOtp,
    cancelBuyerSignup,
    pendingBuyerPhone,
  } = usePrototype();
  const { count } = useCart();
  const search = Route.useSearch();
  const destination = buyerDestination(search.redirect);
  const nav = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">(
    search.mode === "signup" ? "signup" : "login",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  if (buyer?.simulated) return <AccountPanel key={shop?.id} />;
  return (
    <main key={shop?.id} className="mx-auto max-w-md px-5 py-10">
      <p className="mb-3 text-xs text-muted-foreground">{shop?.name}</p>
      <h1 className="mb-6 text-3xl font-bold text-brand-ink">
        {pendingBuyerPhone
          ? "Verifikasi WhatsApp"
          : mode === "login"
            ? "Login Pembeli"
            : "Buat akun pembeli"}
        <span className="text-coral">.</span>
      </h1>
      {count > 0 && (
        <p className="mb-5 border-y py-3 text-sm">
          {count} barang di keranjang · lanjut checkout setelah masuk.
        </p>
      )}
      {pendingBuyerPhone ? (
        <section className="space-y-5">
          <MessageCircle className="h-10 w-10 text-primary" />
          <p className="text-sm">
            Nomor WhatsApp: <b>{pendingBuyerPhone}</b>
          </p>
          <p className="text-xs text-muted-foreground">
            Simulasi WA · belum ada pesan yang dikirim. Gunakan kode 123456, berlaku 5 menit.
          </p>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const result = verifyBuyerOtp(code);
              if (result) setError(result);
              else nav({ to: destination });
            }}
          >
            <Field label="Kode verifikasi WA">
              <Input
                aria-label="Kode verifikasi WA"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                autoComplete="one-time-code"
                minLength={6}
                maxLength={6}
                required
              />
            </Field>
            <Button className="w-full" type="submit">
              <ShieldCheck />
              Verifikasi & lanjut
            </Button>
          </form>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setError(resendBuyerOtp() ?? "Kode simulasi baru: 123456");
                setCode("");
              }}
            >
              Minta kode baru
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                cancelBuyerSignup();
                setError("");
              }}
            >
              Ubah data pendaftaran
            </Button>
          </div>
        </section>
      ) : (
        <>
          <Tabs
            value={mode}
            onValueChange={(v) => {
              if (v === "login" || v === "signup") {
                setMode(v);
                setError("");
                setShow(false);
              }
            }}
          >
            <TabsList className="mb-6 grid w-full grid-cols-2">
              <TabsTrigger value="login">Masuk</TabsTrigger>
              <TabsTrigger value="signup">Daftar</TabsTrigger>
            </TabsList>
          </Tabs>
          <form
            key={mode}
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setError("");
              setBusy(true);
              const d = new FormData(e.currentTarget);
              try {
                const result =
                  mode === "signup"
                    ? await signupBuyer({
                        name: String(d.get("name") ?? ""),
                        phone: String(d.get("phone") ?? ""),
                        email: String(d.get("email") ?? ""),
                        password: String(d.get("password") ?? ""),
                        privacy: d.get("privacy") === "on",
                      })
                    : await loginBuyer({
                        identifier: String(d.get("identifier") ?? ""),
                        password: String(d.get("password") ?? ""),
                      });
                if (result) setError(result);
                else if (mode === "login") nav({ to: destination });
              } catch {
                setError("Akun simulasi belum bisa dibuka. Coba lagi.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {mode === "signup" ? (
              <>
                <Field label="Nama Lengkap">
                  <Input
                    aria-label="Nama Lengkap"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                </Field>
                <Field label="Nomor WhatsApp">
                  <Input
                    aria-label="Nomor WhatsApp"
                    name="phone"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={20}
                    required
                  />
                </Field>
                <Field label="Email">
                  <Input
                    aria-label="Email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={255}
                    required
                  />
                </Field>
              </>
            ) : (
              <Field label="Email atau nomor WhatsApp">
                <Input
                  aria-label="Email atau nomor WhatsApp"
                  name="identifier"
                  autoComplete="username"
                  maxLength={255}
                  required
                />
              </Field>
            )}
            <Field label={mode === "signup" ? "Kata Sandi (minimal 8 karakter)" : "Kata Sandi"}>
              <div className="relative">
                <Input
                  aria-label="Kata sandi"
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  minLength={mode === "signup" ? 8 : 1}
                  maxLength={128}
                  className="pr-11"
                  required
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute right-0 top-0 h-10 w-10"
                  aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  title={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </Field>
            {mode === "signup" && (
              <label className="flex items-start gap-2 text-xs">
                <input name="privacy" type="checkbox" required />
                Saya menyetujui kebijakan privasi.
              </label>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Memproses…" : mode === "signup" ? "Daftar & verifikasi WA" : "Masuk"}
            </Button>
          </form>
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 text-xs text-sale">
          {error}
        </p>
      )}
      <Button asChild variant="ghost" className="mt-3">
        <Link to="/">Kembali ke toko</Link>
      </Button>
      <p className="mt-6 text-xs text-muted-foreground">
        Mode prototipe · akun dan invoice hanya tersedia selama sesi ini, hilang saat halaman dimuat
        ulang. Login dan WA asli belum terhubung.
      </p>
    </main>
  );
}
