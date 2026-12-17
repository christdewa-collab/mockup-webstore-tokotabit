import Papa from "papaparse";
import { z } from "zod";
import { CATEGORIES } from "./store-data";
import type { CatalogItem } from "./prototype-data";

export const PRODUCT_CSV_TEMPLATE =
  "nama,harga,stok,kategori,berat_kg,min_beli,max_beli,po_hari,status,varian,deskripsi,foto\n";
const number = (min: number, integer = false) =>
  z
    .string()
    .trim()
    .min(1, "Angka wajib diisi.")
    .transform(Number)
    .pipe(integer ? z.number().finite().int().min(min) : z.number().finite().min(min));
export const catalogSchema = z
  .object({
    name: z.string().trim().min(1, "Nama produk wajib diisi.").max(200),
    price: z.number().finite().positive("Harga harus lebih dari nol."),
    stock: z.number().finite().int().nonnegative(),
    category: z
      .string()
      .refine((v) => CATEGORIES.some((c) => c.id === v), "Kategori tidak tersedia."),
    weightKg: z.number().finite().positive(),
    minBuy: z.number().int().positive(),
    maxBuy: z.number().int().positive(),
    poDays: z.number().int().nonnegative(),
    status: z.enum(["Live", "Draft"]),
    photo: z.string(),
    photos: z
      .array(z.string().min(1))
      .min(3, "Minimal 3 foto produk; foto pertama adalah foto utama."),
    variants: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
    desc: z.string().max(5000),
  })
  .refine((p) => p.minBuy <= p.maxBuy, "Minimal beli melebihi maksimal beli.")
  .refine((p) => p.status !== "Live" || !!p.photo, "Produk Live wajib foto.")
  .refine((p) => p.photo === p.photos[0], "Foto pertama harus menjadi foto utama.")
  .refine((p) => p.poDays === 0 || (p.poDays >= 3 && p.poDays <= 14), "Pre-Order harus 3–14 hari.");
const rowSchema = z.object({
  nama: z.string().trim().min(1).max(200),
  harga: number(1),
  stok: number(0, true),
  kategori: z
    .string()
    .trim()
    .refine((v) => CATEGORIES.some((c) => c.id === v), "Kategori tidak tersedia."),
  berat_kg: number(0.01),
  min_beli: number(1, true),
  max_beli: number(1, true),
  po_hari: number(0, true),
  status: z.enum(["Live", "Draft"]),
  varian: z.string().trim().min(1),
  deskripsi: z.string().max(5000),
  foto: z.string().trim(),
});
export type ImportRow = { line: number; name: string; item?: CatalogItem; errors: string[] };
export function parseProductCsv(
  text: string,
  photos: Record<string, string>,
  shopId: string,
  city: string,
): { rows: ImportRow[]; errors: string[] } {
  const result = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const required = PRODUCT_CSV_TEMPLATE.trim().split(",");
  const missing = required.filter((h) => !result.meta.fields?.includes(h));
  const errors = [
    ...result.errors.map((e) => `Baris ${(e.row ?? 0) + 2}: ${e.message}`),
    ...(missing.length ? [`Kolom belum lengkap: ${missing.join(", ")}`] : []),
  ];
  if (!result.data.length) errors.push("File belum berisi produk.");
  const rows = result.data.map((row, i): ImportRow => {
    const parsed = rowSchema.safeParse(row);
    const name = row["nama"] ?? "";
    if (!parsed.success)
      return {
        line: i + 2,
        name,
        errors: parsed.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`),
      };
    const p = parsed.data;
    const filenames = p.foto
      .split("|")
      .map((name) => name.trim())
      .filter(Boolean);
    const gallery = filenames.map((name) => photos[name] ?? "");
    const photo = gallery[0] ?? "";
    const candidate = {
      name: p.nama,
      price: p.harga,
      stock: p.stok,
      category: p.kategori,
      weightKg: p.berat_kg,
      minBuy: p.min_beli,
      maxBuy: p.max_beli,
      poDays: p.po_hari,
      status: p.status,
      photo,
      photos: gallery,
      variants: p.varian.split("|").map((v) => v.trim()),
      desc: p.deskripsi,
    };
    const validation = catalogSchema.safeParse(candidate);
    const problems = validation.success ? [] : validation.error.issues.map((e) => e.message);
    filenames.forEach((name) => {
      if (!photos[name]) problems.push(`Foto ${name} belum dipilih.`);
    });
    if (problems.length) return { line: i + 2, name, errors: problems };
    return {
      line: i + 2,
      name,
      errors: [],
      item: {
        ...candidate,
        id: `import-${crypto.randomUUID()}`,
        shopId,
        original: p.harga,
        rating: 0,
        sold: 0,
        emoji: "",
        tone: "primary",
        city,
      },
    };
  });
  return { rows, errors };
}
export function downloadCsv(filename: string, contents: string) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", contents], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
