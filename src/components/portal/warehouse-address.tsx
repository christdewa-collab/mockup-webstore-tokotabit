import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Warehouse } from "@/lib/warehouses";
import { Field } from "./shop-setup";
type Region = { id: string; name: string };
function RegionSelect({
  label,
  kind,
  parent = "",
  onChange,
  initial = "",
}: {
  label: string;
  kind: string;
  parent?: string;
  initial?: string;
  onChange: (r: Region | undefined) => void;
}) {
  const [items, setItems] = useState<Region[]>([]);
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setItems([]);
    setValue("");
    setError(false);
    if (kind !== "provinces" && !parent) return;
    const abort = new AbortController();
    setLoading(true);
    const url =
      kind === "provinces"
        ? "/regions/provinces.json"
        : `https://www.emsifa.com/api-wilayah-indonesia/api/${kind}/${parent}.json`;
    fetch(url, { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json() as Promise<Region[]>;
      })
      .then((data) => {
        setItems(data);
        const match = data.find((r) => r.name.toLowerCase() === initial.toLowerCase());
        if (match) {
          setValue(match.id);
          onChange(match);
        }
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [kind, parent, retry]);
  return (
    <Field label={label}>
      <select
        name={
          kind === "regencies"
            ? "city"
            : kind === "provinces"
              ? "province"
              : kind === "districts"
                ? "district"
                : "village"
        }
        aria-label={label}
        value={items.find((r) => r.id === value)?.name ?? ""}
        required
        disabled={loading || (kind !== "provinces" && !parent)}
        className="h-10 w-full rounded-md border bg-background px-2 text-sm"
        onChange={(e) => {
          const r = items.find((r) => r.name === e.target.value);
          setValue(r?.id ?? "");
          onChange(r);
        }}
      >
        <option value="">{loading ? "Memuat wilayah…" : `Pilih ${label.toLowerCase()}`}</option>
        {items.map((r) => (
          <option key={r.id} value={r.name}>
            {r.name}
          </option>
        ))}
      </select>
      {error && (
        <div role="alert" className="text-xs text-sale">
          Wilayah gagal dimuat.{" "}
          <Button type="button" variant="link" size="sm" onClick={() => setRetry((n) => n + 1)}>
            Coba lagi
          </Button>
        </div>
      )}
    </Field>
  );
}
export function WarehouseAddress({ warehouse }: { warehouse: Warehouse | null }) {
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <RegionSelect
        label="Provinsi"
        kind="provinces"
        initial={warehouse?.province ?? "JAWA TIMUR"}
        onChange={(r) => {
          setProvince(r?.id ?? "");
          setCity("");
          setDistrict("");
        }}
      />
      <RegionSelect
        label="Kota / Kabupaten"
        kind="regencies"
        parent={province}
        initial={
          warehouse?.city?.toUpperCase().startsWith("KOTA") ||
          warehouse?.city?.toUpperCase().startsWith("KABUPATEN")
            ? warehouse.city
            : `KOTA ${warehouse?.city ?? "SURABAYA"}`
        }
        onChange={(r) => {
          setCity(r?.id ?? "");
          setDistrict("");
        }}
      />
      <RegionSelect
        label="Kecamatan"
        kind="districts"
        parent={city}
        initial={warehouse?.district ?? ""}
        onChange={(r) => setDistrict(r?.id ?? "")}
      />
      <RegionSelect
        label="Kelurahan / Desa"
        kind="villages"
        parent={district}
        initial={warehouse?.village ?? ""}
        onChange={() => {}}
      />
      <Field label="Latitude">
        <Input
          name="latitude"
          aria-label="Latitude"
          type="number"
          min="-90"
          max="90"
          step="any"
          defaultValue={warehouse?.latitude ?? ""}
          required
        />
      </Field>
      <Field label="Longitude">
        <Input
          name="longitude"
          aria-label="Longitude"
          type="number"
          min="-180"
          max="180"
          step="any"
          defaultValue={warehouse?.longitude ?? ""}
          required
        />
      </Field>
    </div>
  );
}
