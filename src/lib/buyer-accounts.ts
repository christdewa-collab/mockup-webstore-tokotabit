import { useRef, useState } from "react";
import { saveAddress, type BuyerAddress } from "./commerce";
import { z } from "zod";
import { simulatedOtpValid } from "./workflow";

export type BuyerAccount = {
  id?: string;
  shopId?: string;
  name: string;
  phone: string;
  email?: string;
  simulated?: boolean;
  avatar?: string;
  whatsappVerified?: boolean;
};
export const normalizePhone = (value: string) => value.replace(/[\s()+-]/g, "").replace(/^62/, "0");
const phone = z
  .string()
  .trim()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^0\d{8,13}$/, "Nomor HP tidak valid."));
export const buyerSignupSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi.").max(100),
    phone,
    email: z.string().trim().toLowerCase().email("Email tidak valid.").max(255),
    password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(128),
    confirm: z.string().max(128).optional(),
    privacy: z.boolean().refine((v) => v, "Persetujuan privasi wajib."),
  })
  .refine((i) => i.confirm === undefined || i.password === i.confirm, {
    message: "Ulangi kata sandi dengan nilai yang sama.",
    path: ["confirm"],
  });
export const buyerLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Isi email atau nomor HP.")
    .max(255)
    .refine(
      (v) => z.string().email().safeParse(v).success || phone.safeParse(v).success,
      "Gunakan email atau nomor HP yang valid.",
    ),
  password: z.string().min(1, "Kata sandi wajib diisi.").max(128),
});
type Registration = z.input<typeof buyerSignupSchema>;
type StoredAccount = { buyer: BuyerAccount; salt: string; digest: string };
async function fingerprint(password: string, salt: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${salt}:${password}`),
  );
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Session-only prototype: no persistent accounts, external authentication, or OTP delivery. */
export function useBuyerAccounts(shopId: string) {
  const accounts = useRef<StoredAccount[]>([]);
  const pending = useRef<
    Record<string, { account: StoredAccount; expiresAt: number; attempts: number }>
  >({});
  const addressBook = useRef<Record<string, BuyerAddress[]>>({});
  const sessions = useRef<Record<string, BuyerAccount | null>>({});
  const [, render] = useState(0);
  const setBuyer = (buyer: BuyerAccount | null) => {
    sessions.current[shopId] = buyer ? { ...buyer, shopId } : null;
    render((n) => n + 1);
  };
  const signupBuyer = async (input: Registration): Promise<string | null> => {
    const parsed = buyerSignupSchema.safeParse(input);
    if (!parsed.success) return parsed.error.issues[0]?.message ?? "Data akun tidak valid.";
    const data = parsed.data;
    const originShop = shopId;
    const salt = crypto.randomUUID();
    const digest = await fingerprint(data.password, salt);
    if (
      accounts.current.some(
        (a) =>
          a.buyer.shopId === originShop &&
          (a.buyer.email === data.email || a.buyer.phone === data.phone),
      )
    )
      return "Email atau nomor HP sudah terdaftar di toko ini. Silakan masuk.";
    const buyer: BuyerAccount = {
      id: crypto.randomUUID(),
      shopId: originShop,
      name: data.name,
      phone: data.phone,
      email: data.email,
      simulated: true,
    };
    pending.current[originShop] = {
      account: { buyer, salt, digest },
      expiresAt: Date.now() + 300000,
      attempts: 0,
    };
    render((n) => n + 1);
    return null;
  };
  const verifyBuyerOtp = (code: string): string | null => {
    const challenge = pending.current[shopId];
    if (!challenge) return "Daftar terlebih dahulu untuk meminta kode WA.";
    if (challenge.attempts >= 5) return "Terlalu banyak percobaan. Minta kode baru.";
    challenge.attempts++;
    if (!simulatedOtpValid(code, challenge.expiresAt, Date.now()))
      return "Kode salah atau kedaluwarsa. Kode simulasi berlaku 5 menit.";
    const account = challenge.account;
    if (
      accounts.current.some(
        (a) =>
          a.buyer.shopId === shopId &&
          (a.buyer.phone === account.buyer.phone || a.buyer.email === account.buyer.email),
      )
    )
      return "Email atau nomor WA sudah terdaftar.";
    account.buyer = { ...account.buyer, whatsappVerified: true };
    accounts.current.push(account);
    sessions.current[shopId] = account.buyer;
    delete pending.current[shopId];
    render((n) => n + 1);
    return null;
  };
  const resendBuyerOtp = () => {
    const challenge = pending.current[shopId];
    if (!challenge) return "Daftar terlebih dahulu.";
    challenge.expiresAt = Date.now() + 300000;
    challenge.attempts = 0;
    render((n) => n + 1);
    return null;
  };
  const cancelBuyerSignup = () => {
    delete pending.current[shopId];
    render((n) => n + 1);
  };
  const loginBuyer = async (input: z.input<typeof buyerLoginSchema>): Promise<string | null> => {
    const parsed = buyerLoginSchema.safeParse(input);
    if (!parsed.success) return parsed.error.issues[0]?.message ?? "Data login tidak valid.";
    const identifier = parsed.data.identifier.toLowerCase();
    const originShop = shopId;
    const account = accounts.current.find(
      (a) =>
        a.buyer.shopId === originShop &&
        (a.buyer.email === identifier || a.buyer.phone === normalizePhone(identifier)),
    );
    if (!account || (await fingerprint(parsed.data.password, account.salt)) !== account.digest)
      return "Email/nomor HP atau kata sandi tidak cocok. Daftar jika belum punya akun.";
    sessions.current[originShop] = account.buyer;
    render((n) => n + 1);
    return null;
  };
  const owner = () => {
    const b = sessions.current[shopId];
    return b?.id ? `${shopId}:${b.id}` : null;
  };
  const saveBuyerAddress = (item: BuyerAddress) => {
    const key = owner();
    if (!key) return "Masuk terlebih dahulu.";
    if (
      !item.label.trim() ||
      !item.name.trim() ||
      !item.address.trim() ||
      !phone.safeParse(item.phone).success
    )
      return "Lengkapi alamat dan nomor penerima yang valid.";
    addressBook.current[key] = saveAddress(addressBook.current[key] ?? [], item);
    render((n) => n + 1);
    return null;
  };
  const deleteBuyerAddress = (id: string) => {
    const key = owner();
    if (!key) return;
    const rows = (addressBook.current[key] ?? []).filter((a) => a.id !== id);
    const primary = rows.find((a) => a.primary)?.id ?? rows[0]?.id;
    addressBook.current[key] = rows.map((a) => ({ ...a, primary: a.id === primary }));
    render((n) => n + 1);
  };
  const updateBuyerProfile = (name: string, avatar?: string) => {
    const current = sessions.current[shopId];
    if (!current || !name.trim()) return "Nama wajib diisi.";
    const updated = { ...current, name: name.trim(), ...(avatar ? { avatar } : {}) };
    accounts.current = accounts.current.map((a) =>
      a.buyer.id === current.id ? { ...a, buyer: updated } : a,
    );
    setBuyer(updated);
    return null;
  };
  const changeBuyerPassword = async (
    currentPassword: string,
    nextPassword: string,
    confirmation: string,
  ) => {
    const current = sessions.current[shopId];
    const account = accounts.current.find(
      (a) => a.buyer.id === current?.id && a.buyer.shopId === shopId,
    );
    if (!account || (await fingerprint(currentPassword, account.salt)) !== account.digest)
      return "Kata sandi saat ini tidak cocok.";
    if (nextPassword.length < 8 || nextPassword.length > 128 || nextPassword !== confirmation)
      return "Kata sandi minimal 8 karakter dan konfirmasi harus sama.";
    const digest = await fingerprint(nextPassword, account.salt);
    accounts.current = accounts.current.map((a) =>
      a.buyer.id === account.buyer.id ? { ...a, digest } : a,
    );
    return null;
  };
  const key = owner();
  return {
    addresses: key ? (addressBook.current[key] ?? []) : [],
    saveBuyerAddress,
    deleteBuyerAddress,
    updateBuyerProfile,
    changeBuyerPassword,
    buyer: sessions.current[shopId] ?? null,
    setBuyer,
    signupBuyer,
    verifyBuyerOtp,
    resendBuyerOtp,
    cancelBuyerSignup,
    pendingBuyerPhone: pending.current[shopId]?.account.buyer.phone ?? null,
    loginBuyer,
    currentBuyer: () => sessions.current[shopId] ?? null,
  };
}
