import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  LogOut,
  Plus,
  Pencil,
  Trash2,
  UserRound,
  MapPin,
  LockKeyhole,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Field } from "@/components/portal/shop-setup";
import { usePrototype } from "@/lib/prototype";
import type { BuyerAddress } from "@/lib/commerce";

export function AccountPanel() {
  const {
    buyer,
    setBuyer,
    shop,
    addresses,
    saveBuyerAddress,
    deleteBuyerAddress,
    updateBuyerProfile,
    changeBuyerPassword,
    upload,
  } = usePrototype();
  const [tab, setTab] = useState("profile");
  const [editing, setEditing] = useState<BuyerAddress | null>(null);
  const [open, setOpen] = useState(false);
  const [avatar, setAvatar] = useState(buyer?.avatar ?? "");
  if (!buyer) return null;
  return (
    <main className="mx-auto grid max-w-6xl gap-7 px-5 py-9 md:grid-cols-[210px_minmax(0,1fr)]">
      <aside className="min-w-0 border-b pb-5 md:border-b-0 md:border-r md:pr-5">
        <div className="mb-6 flex items-center gap-3">
          {buyer.avatar ? (
            <img
              src={buyer.avatar}
              alt="Foto profil"
              className="h-12 w-12 rounded-full object-cover"
            />
          ) : (
            <UserRound className="h-10 w-10 text-primary" />
          )}
          <p className="min-w-0 break-words font-semibold">{buyer.name}</p>
        </div>
        <nav className="flex flex-wrap gap-1 md:block" aria-label="Menu Akun Saya">
          {[
            { id: "profile", label: "Profil Saya", icon: UserRound },
            { id: "addresses", label: "Alamat", icon: MapPin },
            { id: "password", label: "Ubah Kata Sandi", icon: LockKeyhole },
          ].map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              variant={tab === id ? "secondary" : "ghost"}
              className="justify-start md:mb-1 md:w-full"
              onClick={() => setTab(id)}
            >
              <Icon />
              {label}
            </Button>
          ))}
          <Button asChild variant="ghost" className="justify-start md:w-full">
            <Link to="/pesanan">
              <ShoppingBag />
              Pesanan Saya
            </Link>
          </Button>
          <Button
            variant="ghost"
            className="justify-start md:mt-5 md:w-full"
            onClick={() => setBuyer(null)}
          >
            <LogOut />
            Keluar
          </Button>
        </nav>
      </aside>
      <section className="min-w-0">
        <p className="mb-2 text-xs text-muted-foreground">{shop?.name}</p>
        <h1 className="mb-7 text-3xl font-bold">
          {tab === "profile"
            ? "Profil Saya"
            : tab === "addresses"
              ? "Alamat Saya"
              : "Ubah Kata Sandi"}
        </h1>
        {tab === "profile" && (
          <form
            className="max-w-xl space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              const error = updateBuyerProfile(
                String(new FormData(e.currentTarget).get("name")),
                avatar,
              );
              error ? toast.error(error) : toast.success("Profil tersimpan");
            }}
          >
            <Field label="Nama">
              <Input name="name" defaultValue={buyer.name} maxLength={100} required />
            </Field>
            <Field label="Email">
              <Input value={buyer.email ?? ""} readOnly />
            </Field>
            <Field label="Nomor telepon">
              <Input value={buyer.phone} readOnly />
            </Field>
            {avatar && (
              <img
                src={avatar}
                alt="Foto profil pilihan"
                className="h-24 w-24 rounded-full object-cover"
              />
            )}
            <Field label="Foto profil">
              <Input
                type="file"
                aria-label="Foto profil"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f?.type.startsWith("image/") && f.size) setAvatar(upload(f).url);
                }}
              />
            </Field>
            <Button type="submit">Simpan profil</Button>
          </form>
        )}
        {tab === "addresses" && (
          <>
            <Button
              className="mb-5"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus />
              Tambah alamat
            </Button>
            <div className="divide-y border-y">
              {addresses.map((a) => (
                <article key={a.id} className="flex flex-wrap justify-between gap-4 py-5">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {a.label}{" "}
                      {a.primary && <span className="ml-2 text-xs text-primary">UTAMA</span>}
                    </p>
                    <p className="mt-2 text-sm">
                      {a.name} · {a.phone}
                    </p>
                    <p className="mt-2 max-w-lg break-words text-sm text-muted-foreground">
                      {a.address}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Ubah alamat ${a.label}`}
                      title="Ubah alamat"
                      onClick={() => {
                        setEditing(a);
                        setOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Hapus alamat ${a.label}`}
                      title="Hapus alamat"
                      onClick={() => deleteBuyerAddress(a.id)}
                    >
                      <Trash2 />
                    </Button>
                    {!a.primary && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => saveBuyerAddress({ ...a, primary: true })}
                      >
                        Jadikan utama
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {!addresses.length && (
              <p className="py-10 text-muted-foreground">Belum ada alamat tersimpan.</p>
            )}
          </>
        )}
        {tab === "password" && (
          <form
            className="max-w-xl space-y-5"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const d = new FormData(form);
              const err = await changeBuyerPassword(
                String(d.get("current")),
                String(d.get("next")),
                String(d.get("confirm")),
              );
              if (err) toast.error(err);
              else {
                toast.success("Kata sandi diperbarui");
                form.reset();
              }
            }}
          >
            {[
              ["current", "Kata sandi saat ini"],
              ["next", "Kata sandi baru"],
              ["confirm", "Konfirmasi kata sandi"],
            ].map(([key, label]) => (
              <Field key={key} label={label ?? "Kata sandi"}>
                <Input
                  name={key}
                  type="password"
                  autoComplete={key === "current" ? "current-password" : "new-password"}
                  minLength={key === "current" ? 1 : 8}
                  maxLength={128}
                  required
                />
              </Field>
            ))}
            <Button type="submit">Simpan kata sandi</Button>
          </form>
        )}
        <p className="mt-8 text-xs text-muted-foreground">
          Akun dan alamat prototipe · Data hanya tersedia selama sesi ini.
        </p>
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-auto">
          <DialogTitle>{editing ? "Ubah alamat" : "Tambah alamat"}</DialogTitle>
          <DialogDescription>Alamat penerima pesanan.</DialogDescription>
          <form
            key={editing?.id ?? "new"}
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const err = saveBuyerAddress({
                id: editing?.id ?? crypto.randomUUID(),
                label: String(d.get("label")).trim(),
                name: String(d.get("name")).trim(),
                phone: String(d.get("phone")).trim(),
                address: String(d.get("address")).trim(),
                primary: d.get("primary") === "on",
              });
              if (err) toast.error(err);
              else setOpen(false);
            }}
          >
            <Field label="Label alamat">
              <Input name="label" defaultValue={editing?.label ?? "Rumah"} required />
            </Field>
            <Field label="Nama penerima">
              <Input name="name" defaultValue={editing?.name ?? buyer.name} required />
            </Field>
            <Field label="Nomor HP penerima">
              <Input name="phone" defaultValue={editing?.phone ?? buyer.phone} required />
            </Field>
            <Field label="Alamat lengkap">
              <textarea
                name="address"
                defaultValue={editing?.address}
                className="w-full rounded-md border bg-background p-3 text-sm"
                rows={3}
                required
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="primary"
                defaultChecked={editing?.primary ?? !addresses.length}
              />
              Alamat utama
            </label>
            <Button type="submit">Simpan alamat</Button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
