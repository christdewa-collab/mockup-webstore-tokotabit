import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Trash2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { usePrototype } from "@/lib/prototype";
import defaultCover from "@/assets/cover-blue.jpg";
import { Field } from "./shop-setup";
import { PageTitle } from "./shared";

export function StoreSettings() {
  const { shop, myCatalog, setShops, upload } = usePrototype();
  const initial = shop?.decoration;
  const [placeholder, setPlaceholder] = useState(initial?.searchPlaceholder ?? "");
  const [slides, setSlides] = useState(
    initial?.slides ?? [
      {
        image: initial?.cover || defaultCover,
        title: initial?.headline || "Pilihan yang pas.",
        text: shop?.description || "Pilihan untuk setiap kebutuhan.",
        cta: "Belanja sekarang",
      },
    ],
  );
  const [categories, setCategories] = useState(
    initial?.categories ?? ["perkakas", "elektronik", "rumah"],
  );
  const [editorial, setEditorial] = useState(initial?.showEditorial ?? true);
  const [flash, setFlash] = useState(initial?.showFlashSale ?? true);
  const [featured, setFeatured] = useState(
    initial?.editorial ??
      ["blender", "kipas", "lampu", "bor-500w", "headset"]
        .filter((id) => myCatalog.some((p) => p.id === id))
        .map((productId) => ({
          productId,
          tag: "Pilihan toko",
          title: myCatalog.find((p) => p.id === productId)?.name ?? "Pilihan",
        })),
  );
  const [flashIds, setFlashIds] = useState(
    initial?.flashProductIds ?? myCatalog.filter((p) => p.flash).map((p) => p.id),
  );
  const [start, setStart] = useState(initial?.flashStart ?? "");
  const [end, setEnd] = useState(initial?.flashEnd ?? "");
  if (!shop) return null;
  return (
    <>
      <PageTitle eyebrow="SELLER CENTER / DEKORASI" title="Dekorasi toko" />
      <form
        className="max-w-4xl space-y-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (!slides.length || slides.some((b) => !b.title.trim() || !b.image)) {
            toast.error("Lengkapi gambar dan judul setiap slide.");
            return;
          }
          if ((start || end) && (!start || !end || Date.parse(end) <= Date.parse(start))) {
            toast.error("Akhir flash sale harus setelah waktu mulai.");
            return;
          }
          setShops((ss) =>
            ss.map((s) =>
              s.id === shop.id
                ? {
                    ...s,
                    decoration: {
                      cover: slides[0]?.image ?? "",
                      headline: slides[0]?.title ?? "",
                      slides,
                      searchPlaceholder: placeholder,
                      categories,
                      editorial: featured,
                      showEditorial: editorial,
                      showFlashSale: flash,
                      flashProductIds: flashIds,
                      ...(start ? { flashStart: start } : {}),
                      ...(end ? { flashEnd: end } : {}),
                    },
                  }
                : s,
            ),
          );
          toast.success("Dekorasi tersimpan");
        }}
      >
        <Field label="Teks pencarian">
          <Input
            value={placeholder}
            onChange={(e) => setPlaceholder(e.target.value)}
            maxLength={120}
            placeholder={`Cari produk di ${shop.name}`}
          />
        </Field>
        <section className="space-y-5 border-t pt-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Slide sampul</h2>
            <Button
              variant="outline"
              type="button"
              onClick={() =>
                setSlides((bs) => [
                  ...bs,
                  { image: "", title: "", text: "", cta: "Belanja sekarang" },
                ])
              }
            >
              <Plus />
              Tambah slide
            </Button>
          </div>
          {slides.map((b, i) => (
            <div key={i} className="grid gap-4 border-b pb-5 sm:grid-cols-[180px_minmax(0,1fr)]">
              <div>
                {b.image && (
                  <img
                    src={b.image}
                    alt={`Slide ${i + 1}`}
                    className="aspect-[3/2] w-full rounded-md object-cover"
                  />
                )}
                <Field label={`Gambar slide ${i + 1}`}>
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label={`Gambar slide ${i + 1}`}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f?.type.startsWith("image/") && f.size)
                        setSlides((bs) =>
                          bs.map((x, k) => (k === i ? { ...x, image: upload(f).url } : x)),
                        );
                    }}
                  />
                </Field>
              </div>
              <div className="space-y-3">
                {(["title", "text", "cta"] as const).map((key) => (
                  <Field
                    key={key}
                    label={`${key === "title" ? "Judul" : key === "text" ? "Deskripsi" : "Teks tombol"} slide ${i + 1}`}
                  >
                    <Input
                      value={b[key]}
                      maxLength={160}
                      required
                      onChange={(e) =>
                        setSlides((bs) =>
                          bs.map((x, k) => (k === i ? { ...x, [key]: e.target.value } : x)),
                        )
                      }
                    />
                  </Field>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  disabled={slides.length === 1}
                  onClick={() => setSlides((bs) => bs.filter((_, k) => k !== i))}
                >
                  <Trash2 />
                  Hapus slide
                </Button>
              </div>
            </div>
          ))}
        </section>
        <fieldset className="flex flex-wrap gap-5 border-t pt-5">
          <legend className="font-bold">Kategori unggulan</legend>
          {["perkakas", "elektronik", "rumah"].map((id) => (
            <label key={id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={categories.includes(id)}
                onChange={(e) =>
                  setCategories((cs) =>
                    e.target.checked ? [...cs, id] : cs.filter((c) => c !== id),
                  )
                }
              />
              {id}
            </label>
          ))}
        </fieldset>
        <section className="space-y-4 border-t pt-5">
          <label className="flex justify-between font-bold">
            Pilihan editorial
            <Switch
              checked={editorial}
              onCheckedChange={setEditorial}
              aria-label="Pilihan editorial"
            />
          </label>
          {editorial && (
            <>
              {featured.map((f, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-3">
                  <Field label={`Produk editorial ${i + 1}`}>
                    <select
                      value={f.productId}
                      className="h-10 w-full rounded-md border bg-background px-2 text-sm"
                      onChange={(e) =>
                        setFeatured((fs) =>
                          fs.map((x, k) => (k === i ? { ...x, productId: e.target.value } : x)),
                        )
                      }
                    >
                      {myCatalog
                        .filter((p) => p.status === "Live")
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label={`Label editorial ${i + 1}`}>
                    <Input
                      value={f.tag}
                      onChange={(e) =>
                        setFeatured((fs) =>
                          fs.map((x, k) => (k === i ? { ...x, tag: e.target.value } : x)),
                        )
                      }
                    />
                  </Field>
                  <Field label={`Judul editorial ${i + 1}`}>
                    <Input
                      value={f.title}
                      onChange={(e) =>
                        setFeatured((fs) =>
                          fs.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)),
                        )
                      }
                    />
                  </Field>
                </div>
              ))}
              {featured.length < 5 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!myCatalog.some((p) => p.status === "Live")}
                  onClick={() => {
                    const p = myCatalog.find((p) => p.status === "Live");
                    if (p)
                      setFeatured((fs) => [
                        ...fs,
                        { productId: p.id, tag: "Pilihan toko", title: p.name },
                      ]);
                  }}
                >
                  <Plus />
                  Tambah produk editorial
                </Button>
              )}
            </>
          )}
        </section>
        <section className="space-y-4 border-t pt-5">
          <label className="flex justify-between font-bold">
            Flash Sale
            <Switch checked={flash} onCheckedChange={setFlash} aria-label="Flash Sale" />
          </label>
          {flash && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Mulai flash sale">
                  <Input
                    type="datetime-local"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </Field>
                <Field label="Akhir flash sale">
                  <Input
                    type="datetime-local"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {myCatalog
                  .filter((p) => p.status === "Live")
                  .map((p) => (
                    <label key={p.id} className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={flashIds.includes(p.id)}
                        onChange={(e) =>
                          setFlashIds((ids) =>
                            e.target.checked ? [...ids, p.id] : ids.filter((id) => id !== p.id),
                          )
                        }
                      />
                      {p.name}
                    </label>
                  ))}
              </div>
            </>
          )}
        </section>
        <div className="flex gap-2">
          <Button type="submit">
            <Save />
            Simpan dekorasi
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Lihat toko</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
