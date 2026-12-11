import {
  DEFAULT_CATEGORIES,
  flashSessions,
  flashSessionStatus,
  flashSessionsError,
} from "@/lib/storefront-settings";
import { DEFAULT_SHOP_ID } from "@/lib/workflow";
import { CATEGORIES } from "@/lib/store-data";
import { CATEGORY_IMAGES } from "@/lib/store-presentation";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Trash2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { usePrototype } from "@/lib/prototype";
import defaultCover from "@/assets/cover-blue.jpg";
import { Field } from "./shop-setup";
import { PageTitle, Status } from "./shared";
import { rp } from "@/lib/store-data";

export function StoreSettings({ flashOnly = false }: { flashOnly?: boolean }) {
  const { shop, catalog, activeShopId, setShops, upload } = usePrototype();
  const myCatalog = catalog.filter((p) =>
    !p.shopId ? activeShopId === DEFAULT_SHOP_ID : p.shopId === activeShopId,
  );
  const initial = shop?.decoration;
  const [categoryCards, setCategoryCards] = useState(
    initial?.categoryCards ??
      DEFAULT_CATEGORIES.map((c) => ({
        ...c,
        image: CATEGORY_IMAGES[c.id] ?? "",
        visible: initial?.categories ? initial.categories.includes(c.id) : true,
      })),
  );
  const [heading, setHeading] = useState(
    initial?.editorialHeading ?? "Barang bagus. Harga bersahabat.",
  );
  const [description, setDescription] = useState(
    initial?.editorialDescription ?? "Kualitas pilihan untuk kebutuhan sehari-hari.",
  );
  const [eyebrow, setEyebrow] = useState(initial?.coverEyebrow ?? "PILIHAN TOKO");
  const [catalogHeading, setCatalogHeading] = useState(initial?.catalogHeading ?? "Semua produk");
  const [benefits, setBenefits] = useState(
    initial?.benefits ?? [
      { title: "Pengiriman pilihan", sub: "JNE, SiCepat & J&T" },
      { title: "Harga bersahabat", sub: "Pilihan setiap hari" },
      { title: "100% Original", sub: "Pilihan berkualitas" },
    ],
  );
  const [sessions, setSessions] = useState<
    { id: string; start: string; end: string; prices: Record<string, number | null> }[]
  >(() => flashSessions(initial));
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, []);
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
  const [categories] = useState(initial?.categories ?? ["perkakas", "elektronik", "rumah"]);
  const [editorial, setEditorial] = useState(initial?.showEditorial ?? true);
  const [flash, setFlash] = useState(initial?.showFlashSale ?? false);
  const [featured, setFeatured] = useState(
    initial?.editorial ??
      ["blender", "kipas", "lampu", "bor-500w", "headset"]
        .filter((id) => myCatalog.some((p) => p.id === id))
        .map((productId) => ({
          productId,
          tag:
            (
              {
                blender: "Rumah pilihan",
                kipas: "Rumah nyaman",
                lampu: "Belajar fokus",
                "bor-500w": "Perkakas andalan",
                headset: "Audio favorit",
              } as Record<string, string>
            )[productId] ?? "Pilihan toko",
          title:
            (
              {
                blender: "Segar setiap hari.",
                kipas: "Angin segar setiap saat.",
                lampu: "Cahaya pas untuk mejamu.",
                "bor-500w": "Siap untuk proyekmu.",
                headset: "Bass mantap setiap saat.",
              } as Record<string, string>
            )[productId] ??
            myCatalog.find((p) => p.id === productId)?.name ??
            "Pilihan",
        })),
  );
  const live = myCatalog.filter((p) => p.status === "Live");
  const patchSession = (
    id: string,
    patch: Partial<{ start: string; end: string; prices: Record<string, number | null> }>,
  ) => setSessions((ss) => ss.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  if (!shop) return null;
  return (
    <>
      <PageTitle
        eyebrow={flashOnly ? "SELLER CENTER / FLASH SALE" : "SELLER CENTER / DEKORASI"}
        title={flashOnly ? "Flash Sale" : "Dekorasi toko"}
      />
      <form
        className="max-w-4xl space-y-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (!slides.length || slides.some((b) => !b.title.trim() || !b.image)) {
            toast.error("Lengkapi gambar dan judul setiap slide.");
            return;
          }
          if (categoryCards.some((c) => !c.label.trim() || !c.category || !c.image)) {
            toast.error("Lengkapi judul, kategori dan gambar kategori unggulan.");
            return;
          }
          const flashError = flash ? flashSessionsError(sessions, myCatalog) : null;
          if (flashError) {
            toast.error(flashError);
            return;
          }
          const saved = sessions.map((x) => {
            const prices: Record<string, number> = {};
            for (const [id, value] of Object.entries(x.prices))
              if (value !== null) prices[id] = value;
            return { id: x.id, start: x.start, end: x.end, prices };
          });
          setShops((ss) =>
            ss.map((s) =>
              s.id === shop.id
                ? {
                    ...s,
                    decoration: {
                      categoryCards,
                      editorialHeading: heading,
                      editorialDescription: description,
                      coverEyebrow: eyebrow,
                      catalogHeading,
                      benefits,
                      cover: slides[0]?.image ?? "",
                      headline: slides[0]?.title ?? "",
                      slides,
                      searchPlaceholder: placeholder,
                      categories,
                      editorial: featured,
                      showEditorial: editorial,
                      showFlashSale: flash,
                      flashSessions: saved,
                    },
                  }
                : s,
            ),
          );
          toast.success(flashOnly ? "Flash sale tersimpan" : "Dekorasi tersimpan");
        }}
      >
        <div className={flashOnly ? "hidden" : "contents"}>
          <Field label="Label sampul">
            <Input value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} maxLength={80} />
          </Field>
          <Field label="Judul katalog">
            <Input
              value={catalogHeading}
              onChange={(e) => setCatalogHeading(e.target.value)}
              maxLength={120}
            />
          </Field>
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
          <section className="space-y-4 border-t pt-5">
            <h2 className="font-bold">Kategori unggulan</h2>
            {categoryCards.map((c, i) => (
              <div key={c.id} className="grid gap-3 border-b pb-4 sm:grid-cols-2">
                <Field label={`Judul kategori ${i + 1}`}>
                  <Input
                    value={c.label}
                    maxLength={80}
                    onChange={(e) =>
                      setCategoryCards((cs) =>
                        cs.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)),
                      )
                    }
                  />
                </Field>
                <Field label={`Deskripsi kategori ${i + 1}`}>
                  <Input
                    value={c.sub}
                    maxLength={160}
                    onChange={(e) =>
                      setCategoryCards((cs) =>
                        cs.map((x, k) => (k === i ? { ...x, sub: e.target.value } : x)),
                      )
                    }
                  />
                </Field>
                <Field label={`Tujuan kategori ${i + 1}`}>
                  <select
                    aria-label={`Tujuan kategori ${i + 1}`}
                    className="h-10 w-full rounded-md border bg-background px-2"
                    value={c.category}
                    onChange={(e) =>
                      setCategoryCards((cs) =>
                        cs.map((x, k) => (k === i ? { ...x, category: e.target.value } : x)),
                      )
                    }
                  >
                    <option value="perkakas-pilihan">Perkakas pilihan</option>
                    {CATEGORIES.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={`Gambar kategori ${i + 1}`}>
                  <Input
                    type="file"
                    accept="image/*"
                    aria-label={`Gambar kategori ${i + 1}`}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f?.type.startsWith("image/"))
                        setCategoryCards((cs) =>
                          cs.map((x, k) => (k === i ? { ...x, image: upload(f).url } : x)),
                        );
                    }}
                  />
                </Field>
                {c.image && (
                  <img src={c.image} alt={c.label} className="h-20 w-24 object-contain" />
                )}
                <div className="flex items-center gap-3">
                  <Switch
                    aria-label={`Tampilkan kategori ${i + 1}`}
                    checked={c.visible}
                    onCheckedChange={(visible) =>
                      setCategoryCards((cs) => cs.map((x, k) => (k === i ? { ...x, visible } : x)))
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Hapus kategori ${i + 1}`}
                    onClick={() => setCategoryCards((cs) => cs.filter((_, k) => k !== i))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setCategoryCards((cs) => [
                  ...cs,
                  {
                    id: crypto.randomUUID(),
                    category: "rumah",
                    label: "Kategori baru",
                    sub: "",
                    image: CATEGORY_IMAGES["rumah"] ?? "",
                    visible: true,
                  },
                ])
              }
            >
              <Plus />
              Tambah kategori
            </Button>
          </section>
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
                <Field label="Judul bagian editorial">
                  <Input
                    value={heading}
                    onChange={(e) => setHeading(e.target.value)}
                    maxLength={140}
                  />
                </Field>
                <Field label="Deskripsi bagian editorial">
                  <Input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={200}
                  />
                </Field>
                {featured.map((f, i) => (
                  <div key={i} className="grid gap-2 border-b pb-4 sm:grid-cols-3">
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={`Hapus editorial ${i + 1}`}
                      onClick={() => setFeatured((fs) => fs.filter((_, k) => k !== i))}
                    >
                      <Trash2 />
                    </Button>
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
            <h2 className="font-bold">Keunggulan toko</h2>
            {benefits.map((b, i) => (
              <div key={i} className="grid gap-3 sm:grid-cols-2">
                <Field label={`Judul keunggulan ${i + 1}`}>
                  <Input
                    value={b.title}
                    maxLength={80}
                    onChange={(e) =>
                      setBenefits((bs) =>
                        bs.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)),
                      )
                    }
                  />
                </Field>
                <Field label={`Deskripsi keunggulan ${i + 1}`}>
                  <Input
                    value={b.sub}
                    maxLength={120}
                    onChange={(e) =>
                      setBenefits((bs) =>
                        bs.map((x, k) => (k === i ? { ...x, sub: e.target.value } : x)),
                      )
                    }
                  />
                </Field>
              </div>
            ))}
          </section>
        </div>
        {flashOnly && (
          <section className="space-y-4 border-t pt-5">
            <label className="flex justify-between font-bold">
              Flash Sale
              <Switch checked={flash} onCheckedChange={setFlash} aria-label="Flash Sale" />
            </label>
            {flash && (
              <>
                {sessions.map((x, i) => {
                  const available = live.filter((p) => !(p.id in x.prices));
                  const pick = available.some((p) => p.id === picks[x.id])
                    ? (picks[x.id] ?? "")
                    : (available[0]?.id ?? "");
                  return (
                    <div key={x.id} className="space-y-4 rounded-lg border bg-card p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-semibold">Periode {i + 1}</h3>
                        {now !== null && <Status>{flashSessionStatus(x, now)}</Status>}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="ml-auto"
                          aria-label={`Hapus periode ${i + 1}`}
                          onClick={() => setSessions((ss) => ss.filter((y) => y.id !== x.id))}
                        >
                          <Trash2 />
                          Hapus periode
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={`Mulai periode ${i + 1}`}>
                          <Input
                            aria-label={`Mulai periode ${i + 1}`}
                            type="datetime-local"
                            value={x.start}
                            onChange={(e) => patchSession(x.id, { start: e.target.value })}
                          />
                        </Field>
                        <Field label={`Akhir periode ${i + 1}`}>
                          <Input
                            aria-label={`Akhir periode ${i + 1}`}
                            type="datetime-local"
                            value={x.end}
                            onChange={(e) => patchSession(x.id, { end: e.target.value })}
                          />
                        </Field>
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
                        <Field label={`Produk periode ${i + 1}`}>
                          <select
                            aria-label={`Produk periode ${i + 1}`}
                            className="h-10 w-full rounded-md border bg-background px-2 text-sm"
                            value={pick}
                            disabled={!available.length}
                            onChange={(e) => setPicks((ps) => ({ ...ps, [x.id]: e.target.value }))}
                          >
                            {!available.length && (
                              <option value="">Semua produk sudah dipilih</option>
                            )}
                            {available.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!pick}
                          aria-label={`Tambah produk ke periode ${i + 1}`}
                          onClick={() =>
                            patchSession(x.id, { prices: { ...x.prices, [pick]: null } })
                          }
                        >
                          <Plus />
                          Tambah
                        </Button>
                      </div>
                      {Object.keys(x.prices).length ? (
                        <div className="divide-y border-t">
                          {Object.entries(x.prices).map(([id, value]) => {
                            const p = myCatalog.find((p) => p.id === id);
                            if (!p) return null;
                            const off =
                              value !== null && value > 0 && value < p.price
                                ? Math.round((1 - value / p.price) * 100)
                                : null;
                            return (
                              <div
                                key={id}
                                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_160px_52px_auto]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold">{p.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    Harga normal {rp(p.price)}
                                  </p>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="sm:order-last"
                                  aria-label={`Hapus ${p.name} dari periode ${i + 1}`}
                                  onClick={() => {
                                    patchSession(x.id, {
                                      prices: Object.fromEntries(
                                        Object.entries(x.prices).filter(([k]) => k !== id),
                                      ),
                                    });
                                  }}
                                >
                                  <Trash2 />
                                </Button>
                                <Input
                                  aria-label={`Harga promo ${p.name} periode ${i + 1}`}
                                  type="number"
                                  inputMode="numeric"
                                  min="1"
                                  max={p.price - 1}
                                  placeholder="Harga promo"
                                  value={value ?? ""}
                                  onChange={(e) =>
                                    patchSession(x.id, {
                                      prices: {
                                        ...x.prices,
                                        [id]: e.target.value === "" ? null : Number(e.target.value),
                                      },
                                    })
                                  }
                                />
                                <span className="text-xs font-bold text-sale">
                                  {off !== null ? `-${off}%` : ""}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Belum ada produk pada periode ini.
                        </p>
                      )}
                    </div>
                  );
                })}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setSessions((ss) => [
                      ...ss,
                      { id: crypto.randomUUID(), start: "", end: "", prices: {} },
                    ])
                  }
                >
                  <Plus />
                  Tambah periode
                </Button>
              </>
            )}
          </section>
        )}
        <div className="flex gap-2">
          <Button type="submit">
            <Save />
            {flashOnly ? "Simpan flash sale" : "Simpan dekorasi"}
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Lihat toko</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
