/** Browser-safe prototype rules shared by buyer, seller and admin surfaces. */
export const CATALOG_PAGE_SIZE = 26;
export const DEFAULT_RETURN_POLICY =
  "Pengajuan retur untuk barang rusak, cacat, atau tidak sesuai wajib disertai video unboxing utuh tanpa potongan dalam 3 hari setelah barang terkirim. Ongkir pengembalian mengikuti keputusan seller. Refund melalui metode pembayaran asal, bukan saldo Tabyte.";
export const OPERATING_DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const OPERATING_TIMES = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
);
export function catalogPage<T>(items: T[], requested: number) {
  const pages = Math.max(1, Math.ceil(items.length / CATALOG_PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(requested) || 1));
  return {
    items: items.slice((page - 1) * CATALOG_PAGE_SIZE, page * CATALOG_PAGE_SIZE),
    page,
    pages,
  };
}
export const maskPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length > 4
    ? `${digits.slice(0, 3)}${"•".repeat(Math.max(4, digits.length - 5))}${digits.slice(-2)}`
    : "••••";
};
export function containsPhone(text: string) {
  const words: Record<string, string> = {
    nol: "0",
    kosong: "0",
    satu: "1",
    dua: "2",
    tiga: "3",
    empat: "4",
    lima: "5",
    enam: "6",
    tujuh: "7",
    delapan: "8",
    sembilan: "9",
  };
  const normalized = text
    .toLowerCase()
    .replace(
      /\b(nol|kosong|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\b/g,
      (word) => words[word] ?? word,
    );
  return (
    /(?:\+?\d[\s()._\-]*){8,}/.test(normalized) || /(?:wa\.me|whatsapp\.com|tel:)/i.test(normalized)
  );
}
export function formatDate(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return (
    new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value)) + " WIB"
  );
}
export type BuyerAddress = {
  id: string;
  label: string;
  name: string;
  phone: string;
  address: string;
  primary: boolean;
};
export function saveAddress(addresses: BuyerAddress[], next: BuyerAddress) {
  const item = { ...next, primary: next.primary || addresses.length === 0 };
  const rows = addresses.some((a) => a.id === item.id)
    ? addresses.map((a) => (a.id === item.id ? item : a))
    : [...addresses, item];
  const primaryId = item.primary ? item.id : (rows.find((a) => a.primary)?.id ?? rows[0]?.id);
  return rows.map((a) => ({ ...a, primary: a.id === primaryId }));
}

export function validateOpening(days: string[], open: string, close: string) {
  return (
    days.length > 0 &&
    days.every((day) => OPERATING_DAYS.includes(day)) &&
    OPERATING_TIMES.includes(open) &&
    OPERATING_TIMES.includes(close) &&
    close > open
  );
}
