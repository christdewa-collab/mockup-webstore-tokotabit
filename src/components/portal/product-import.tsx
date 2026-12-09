import { useMemo, useState } from "react";
import { Download, Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePrototype } from "@/lib/prototype";
import { parseProductCsv, PRODUCT_CSV_TEMPLATE, downloadCsv } from "@/lib/product-import";
import { CATEGORIES, rp } from "@/lib/store-data";
import { Field } from "./shop-setup";

export function ProductImport({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeShopId, shop, upload, saveCatalogItems } = usePrototype();
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const result = useMemo(
    () =>
      text
        ? parseProductCsv(text, photos, activeShopId, shop?.city ?? "")
        : { rows: [], errors: [] },
    [text, photos, activeShopId, shop?.city],
  );
  const invalid = result.rows.filter((r) => r.errors.length).length;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
        <DialogTitle>Upload produk massal</DialogTitle>
        <DialogDescription>{shop?.name} · CSV dan foto produk</DialogDescription>
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => downloadCsv("template-produk-tabyte.csv", PRODUCT_CSV_TEMPLATE)}
        >
          <Download />
          Unduh template CSV
        </Button>
        <details className="border-y py-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">
            Kolom & kategori template
          </summary>
          <p className="mt-3 break-words">{PRODUCT_CSV_TEMPLATE.trim()}</p>
          <p className="mt-2">
            Kategori: {CATEGORIES.map((c) => `${c.id} (${c.label})`).join(", ")}
          </p>
          <p className="mt-2">
            Status: Draft / Live · Varian dipisahkan | · po_hari: 0 untuk ready stock, 3–14 untuk PO
            · foto: minimal 3 nama file dipisahkan |, foto pertama utama.
          </p>
        </details>
        <Field label="File produk (CSV)">
          <Input
            aria-label="File produk CSV"
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              setError("");
              try {
                if (!/\.csv$/i.test(file.name) || !file.size) {
                  setError("Pilih file CSV yang tidak kosong.");
                  setText("");
                  return;
                }
                setFileName(file.name);
                setText(await file.text());
              } catch {
                setText("");
                setError("File tidak dapat dibaca.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </Field>
        <Field label="Foto produk (pilih beberapa JPG/PNG/WebP)">
          <Input
            aria-label="Foto produk massal"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (
                files.some(
                  (f) => !["image/jpeg", "image/png", "image/webp"].includes(f.type) || !f.size,
                ) ||
                new Set(files.map((f) => f.name)).size !== files.length
              ) {
                setError("Foto harus JPG/PNG/WebP, tidak kosong, dan nama file tidak boleh sama.");
                return;
              }
              setPhotos(Object.fromEntries(files.map((f) => [f.name, upload(f).url])));
              setError("");
            }}
          />
        </Field>
        {fileName && (
          <p className="text-xs text-muted-foreground">
            {fileName} · {result.rows.length} produk · {Object.keys(photos).length} foto
          </p>
        )}
        {[...result.errors, ...(error ? [error] : [])].map((error, i) => (
          <p key={i} role="alert" className="text-xs text-sale">
            {error}
          </p>
        ))}
        {!!result.rows.length && (
          <>
            <div className="flex gap-3 text-sm">
              <span className="text-success">{result.rows.length - invalid} siap diimpor</span>
              <span className="text-sale">{invalid} perlu diperbaiki</span>
            </div>
            <div className="overflow-x-auto border-y">
              <table className="min-w-[540px]">
                <thead>
                  <tr>
                    <th>Baris</th>
                    <th>Produk</th>
                    <th>Harga / stok</th>
                    <th>Pemeriksaan</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row) => (
                    <tr key={row.line}>
                      <td>{row.line}</td>
                      <td>
                        <div className="flex gap-3">
                          {row.item?.photo && (
                            <img
                              src={row.item.photo}
                              alt={row.name}
                              className="h-12 w-12 object-contain"
                            />
                          )}
                          <span className="max-w-52 break-words">{row.name || "—"}</span>
                        </div>
                      </td>
                      <td>
                        {row.item ? (
                          <>
                            {rp(row.item.price)}
                            <p className="mt-1 text-xs text-muted-foreground">
                              {row.item.stock} stok · {row.item.status}
                            </p>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {row.errors.length ? (
                          <div className="max-w-56 text-xs text-sale">
                            <AlertCircle className="mb-1 h-4 w-4" />
                            {row.errors.join("; ")}
                          </div>
                        ) : (
                          <CheckCircle2 className="h-5 w-5 text-success" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            disabled={busy || !result.rows.length || !!invalid || !!result.errors.length || !!error}
            onClick={() => {
              const items = result.rows.flatMap((r) => (r.item ? [r.item] : []));
              const failure = saveCatalogItems(items);
              if (failure) {
                setError(failure);
                return;
              }
              toast.success(`${items.length} produk berhasil diimpor`);
              setText("");
              setFileName("");
              setPhotos({});
              onOpenChange(false);
            }}
          >
            <Upload />
            Impor {result.rows.length || ""} produk
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
