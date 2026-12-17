import { useState } from "react";
import { Download } from "lucide-react";
import Papa from "papaparse";
import { utils, writeFile } from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePrototype } from "@/lib/prototype";
import { accountStatement } from "@/lib/account-statement";
import { downloadCsv } from "@/lib/product-import";
import { formatDate } from "@/lib/commerce";
import { rp } from "@/lib/store-data";
import { Field } from "./shop-setup";

export function AccountStatement() {
  const { myAccounts, myMutations } = usePrototype();
  const [accountId, setAccountId] = useState(myAccounts[0]?.id ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const account = myAccounts.find((a) => a.id === accountId);
  const rows = accountStatement(myMutations, accountId, from, to);
  const exported = rows.map((r) => ({
    ...r,
    bank: account?.bank ?? "",
    rekening: account?.number ?? "",
    atas_nama: account?.name ?? "",
    biaya_transfer: "Tidak tersedia",
  }));
  return (
    <section className="mt-8 border-t pt-6">
      <h2 className="mb-5 font-bold">Laporan per rekening</h2>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Field label="Rekening laporan">
          <select
            className="h-10 w-full rounded-md border bg-background px-2 text-sm"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {myAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.bank} · {a.number} · {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Dari tanggal">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Sampai tanggal">
          <Input type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <div className="mb-5 flex gap-2">
        <Button
          variant="outline"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              `laporan-${account?.bank ?? "rekening"}.csv`,
              Papa.unparse(exported, { escapeFormulae: true }),
            )
          }
        >
          <Download />
          CSV
        </Button>
        <Button
          variant="outline"
          disabled={!rows.length}
          onClick={() => {
            const safeRows = exported.map((row) =>
              Object.fromEntries(
                Object.entries(row).map(([key, value]) => [
                  key,
                  typeof value === "string" && /^[=+@-]/.test(value) ? `'${value}` : value,
                ]),
              ),
            );
            const workbook = utils.book_new();
            utils.book_append_sheet(workbook, utils.json_to_sheet(safeRows), "Mutasi rekening");
            writeFile(workbook, `laporan-${account?.bank ?? "rekening"}.xlsx`);
          }}
        >
          <Download />
          Excel
        </Button>
      </div>
      <div className="overflow-x-auto border-y">
        <table className="min-w-[660px]">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Referensi</th>
              <th>Jenis mutasi</th>
              <th>Nominal</th>
              <th>Saldo berjalan</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{formatDate(r.tanggal)}</td>
                <td>{r.referensi}</td>
                <td>{r.jenis}</td>
                <td>{rp(r.nominal)}</td>
                <td>{rp(r.saldo_berjalan)}</td>
                <td>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="py-6 text-sm text-muted-foreground">
          Belum ada mutasi yang tercatat untuk rekening dan periode ini.
        </p>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Saldo berjalan adalah akumulasi mutasi Tabyte yang terkait rekening ini, bukan saldo bank.
        Biaya transfer belum tersedia.
      </p>
    </section>
  );
}
