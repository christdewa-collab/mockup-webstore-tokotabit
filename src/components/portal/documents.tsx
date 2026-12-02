import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Attachment } from "@/lib/prototype-data";
import { usePrototype } from "@/lib/prototype";
import { validateDocumentFile } from "@/lib/workflow";

export function DocumentPreview({ attachment, label }: { attachment?: Attachment; label: string }) {
  if (!attachment) return <p className="rounded-md bg-muted p-4 text-xs text-muted-foreground">{label} · data contoh, berkas asli belum tersedia</p>;
  if (attachment.type.startsWith("video/")) return <video controls src={attachment.url} className="max-h-80 w-full" aria-label={label} />;
  if (attachment.type === "application/pdf" || attachment.name.toLowerCase().endsWith(".pdf")) return <iframe src={attachment.url} title={label} className="h-80 w-full rounded-md border" />;
  return <img src={attachment.url} alt={label} className="max-h-80 w-full object-contain" />;
}
export function DocumentInput({ label, value, onChange, bankProof = false }: { label: string; value?: Attachment; onChange: (v: Attachment) => void; bankProof?: boolean }) {
  const { upload } = usePrototype(); const [error, setError] = useState(""); const [preview, setPreview] = useState(false);
  return <div className="space-y-2"><label className="block space-y-2 text-xs font-medium"><span>{label}</span><Input aria-label={label} type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={e => { const file = e.target.files?.[0]; if (!file) return; const err = validateDocumentFile(file, bankProof); setError(err ?? ""); if (err) { e.target.value = ""; return; } onChange(upload(file)); }} /></label>{value && <div className="flex min-w-0 items-center justify-between gap-2 text-xs"><span className="truncate text-success">{value.name}</span><Button type="button" size="sm" variant="ghost" onClick={() => setPreview(p => !p)}>Preview</Button></div>}{error && <p role="alert" className="text-xs text-sale">{error}</p>}{preview && value && <DocumentPreview attachment={value} label={label} />}</div>;
}
