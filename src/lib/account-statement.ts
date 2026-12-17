import type { Mutation } from "./prototype-data";
export function accountStatement(
  mutations: Mutation[],
  accountId: string,
  from: string,
  to: string,
) {
  let balance = 0;
  return mutations
    .filter((m) => m.accountId === accountId && !!m.at)
    .sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""))
    .flatMap((m) => {
      balance += m.amount;
      const day = m.at?.slice(0, 10) ?? "";
      if ((from && day < from) || (to && day > to)) return [];
      return [
        {
          tanggal: m.at ?? "",
          referensi: m.reference ?? m.id,
          jenis: m.type,
          nominal: m.amount,
          saldo_berjalan: balance,
          status: "Tercatat",
          catatan: m.note,
        },
      ];
    });
}
