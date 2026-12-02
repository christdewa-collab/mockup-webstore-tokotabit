import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { UserRound, LogOut, Eye, EyeOff } from "lucide-react";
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
      "Masuk dengan email atau nomor HP, atau daftar akun pembeli untuk toko Tabyte. Akun pratinjau hanya tersedia selama sesi simulasi.",
    ),
  component: BuyerAccount,
});
function BuyerAccount() {
  const { buyer, setBuyer, signupBuyer, loginBuyer, shop } = usePrototype();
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
  if (buyer?.simulated) return <AccountPanel key={shop?.id} />;
  return (
    <main key={shop?.id} className="mx-auto max-w-md px-5 py-10">
      <p className="mb-3 text-xs text-muted-foreground">{shop?.name}</p>
      <h1 className="mb-6 text-3xl font-bold text-brand-ink">
        {buyer?.simulated ? "Akun Saya" : mode === "login" ? "Login Pembeli" : "Buat akun pembeli"}
        <span className="text-coral">.</span>
      </h1>
      {buyer?.simulated ? (
        <>
          <div className="flex items-start gap-3 border-y py-5">
            <UserRound className="h-6 w-6 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="break-words font-semibold">{buyer.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{buyer.phone}</p>
              <p className="mt-1 break-words text-sm text-muted-foreground">{buyer.email}</p>
            </div>
          </div>
          <Button asChild className="mt-5 w-full">
            <Link to="/pesanan">Pesanan Saya</Link>
          </Button>
          {count > 0 && (
            <Button asChild variant="outline" className="mt-3 w-full">
              <Link to="/checkout">Lanjut checkout</Link>
            </Button>
          )}
          <Button
            variant="ghost"
            className="mt-3 w-full"
            onClick={() => {
              setBuyer(null);
              setError("");
              nav({ to: "/masuk", search: { redirect: destination }, replace: true });
            }}
          >
            <LogOut />
            Keluar akun simulasi
          </Button>
        </>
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
          <p className="mb-5 text-sm text-muted-foreground">
            {mode === "signup"
              ? "Akun ini berlaku untuk toko ini."
              : "Masuk ke akun pembeli toko ini."}
          </p>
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
                        confirm: String(d.get("confirm") ?? ""),
                        privacy: d.get("privacy") === "on",
                      })
                    : await loginBuyer({
                        identifier: String(d.get("identifier") ?? ""),
                        password: String(d.get("password") ?? ""),
                      });
                if (result) {
                  setError(result);
                  return;
                }
                nav({ to: destination });
              } catch {
                setError("Akun simulasi belum bisa dibuka. Coba lagi.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {mode === "signup" ? (
              <>
                <Field label="Nama">
                  <Input name="name" autoComplete="name" maxLength={100} required />
                </Field>
                <Field label="Nomor HP">
                  <Input name="phone" inputMode="tel" autoComplete="tel" maxLength={20} required />
                </Field>
                <Field label="Email">
                  <Input name="email" type="email" autoComplete="email" maxLength={255} required />
                </Field>
              </>
            ) : (
              <Field label="Email atau nomor HP">
                <Input name="identifier" autoComplete="username" maxLength={255} required />
              </Field>
            )}
            <Field label={mode === "signup" ? "Kata sandi (minimal 8 karakter)" : "Kata sandi"}>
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
              <Field label="Ulangi kata sandi">
                <Input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  maxLength={128}
                  required
                />
              </Field>
            )}
            {mode === "signup" && (
              <label className="flex items-start gap-2 text-xs">
                <input name="privacy" type="checkbox" required />
                Saya menyetujui kebijakan privasi.
              </label>
            )}
            {error && (
              <p role="alert" className="text-xs text-sale">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Memproses…" : mode === "signup" ? "Daftar" : "Masuk"}
            </Button>
          </form>
        </>
      )}
      <Button asChild variant="ghost" className="mt-3">
        <Link to="/">Kembali ke toko</Link>
      </Button>
      <p className="mt-6 text-xs text-muted-foreground">
        Mode prototipe · Akun hanya simulasi selama sesi ini dan hilang saat halaman dimuat ulang.
        Login asli belum terhubung.
      </p>
    </main>
  );
}
