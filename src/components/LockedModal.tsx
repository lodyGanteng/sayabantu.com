import { useEffect, useState } from "react";
import { X, Shield, Bell, Star, CreditCard, Users } from "lucide-react";
import type { Job } from "@/data/jobs";
import { supabase } from "@/lib/supabaseClient";
import { useToast } from "@/hooks/use-toast";

interface LockedModalProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
  isBanned?: boolean;
  bannedUntil?: string | null;
}

const benefits = [
  { icon: Star, text: "Bisa ambil pekerjaan tanpa batas" },
  { icon: Bell, text: "Notifikasi pekerjaan baru" },
  { icon: Shield, text: "Akses pekerjaan prioritas" },
  { icon: CreditCard, text: "Sistem pembayaran aman" },
];

const LockedModal = ({ job, isOpen, onClose, isBanned, bannedUntil }: LockedModalProps) => {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localApplicantCount, setLocalApplicantCount] = useState(job?.applicantCount ?? 0);
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (job) {
      setLocalApplicantCount(job.applicantCount ?? 0);
    }
  }, [job]);

  useEffect(() => {
    const prefillFromSession = async () => {
      if (!isOpen) return;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const md =
        (session?.user?.user_metadata as
          | {
              fullName?: string;
              phone?: string;
            }
          | undefined) || undefined;
      const nm = (md?.fullName || "").trim();
      const ph = (md?.phone || "").trim();
      if (nm) setName(nm);
      if (ph) setPhone(ph);
      setPrefilled(Boolean(nm && ph));
    };
    void prefillFromSession();
  }, [isOpen]);

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) return `62${digits.slice(1)}`;
    if (digits.startsWith("62")) return digits;
    return `62${digits}`;
  };

  if (!isOpen || !job) return null;

  const handleSubmit = async () => {
    if (isBanned) {
      setError("Akun Anda sedang ditangguhkan dan tidak dapat melamar pekerjaan.");
      return;
    }

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedPhone || !job.id || !job.ownerId) {
      setError("Nama dan nomor WhatsApp wajib diisi.");
      return;
    }

    const normalizedPhone = normalizePhone(trimmedPhone);
    if (normalizedPhone.length < 10) {
      setError("Nomor WhatsApp tidak valid. Periksa kembali angkanya.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const { error: insertError } = await supabase.from("applications").insert({
      job_id: job.id,
      job_owner_id: job.ownerId,
      job_title: job.title,
      applicant_name: trimmedName,
      applicant_phone: normalizedPhone,
      note: note.trim() || null,
      status: "baru",
    });

    setSubmitting(false);

    if (insertError) {
      setError("Gagal mengirim data. Coba lagi sebentar lagi.");
      toast({
        title: "Gagal mengirim lamaran",
        description: "Terjadi kesalahan saat menyimpan data. Coba lagi sebentar lagi.",
        variant: "destructive",
      });
      return;
    }

    setLocalApplicantCount((prev) => prev + 1);
    setSubmitted(true);
    setName("");
    setPhone("");
    setNote("");
    toast({
      title: "Lamaran terkirim",
      description: "Data minat kerja Anda sudah kami terima. Pantau WhatsApp untuk kontak dari mitra.",
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" onClick={onClose}>
      {/* Overlay */}
      <div className="absolute inset-0 bg-foreground/40 backdrop-blur-sm" />

      <div
        className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl bg-card p-6 shadow-2xl sm:max-h-[80vh] sm:rounded-3xl animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute right-4 top-4 rounded-full p-1 text-muted-foreground hover:bg-muted">
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <span className="text-2xl">🔐</span>
          </div>
          <h2 className="text-xl font-extrabold text-foreground">Tertarik ambil pekerjaan ini?</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Isi data singkat di bawah, tim kami akan menghubungkan Anda dengan pemberi kerja.
          </p>
        </div>

        <div className="mb-5 rounded-xl bg-muted/30 p-3 text-left">
          <p className="text-sm font-semibold text-foreground">{job.title}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {(job.category || "Kategori tidak diisi") +
              " • " +
              (job.location || "Lokasi tidak diisi") +
              (job.budgetMax || job.budgetMin
                ? ` • Rp ${(job.budgetMax || job.budgetMin).toLocaleString()}`
                : "") +
              (job.duration ? ` • Durasi: ${job.duration}` : "")}
          </p>
          {job.description && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{job.description}</p>
          )}
        </div>

        {isBanned && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-center">
            <p className="text-xs font-bold text-red-500 uppercase tracking-tight">Akun Ditangguhkan</p>
            <p className="mt-1 text-[11px] text-slate-300">
              Kamu melanggar ketentuan karena tidak menyelesaikan pekerjaan sebelumnya. 
              Akses melamar ditutup hingga:
            </p>
            <p className="mt-1 text-sm font-bold text-slate-50">
              {bannedUntil ? new Date(bannedUntil).toLocaleDateString("id-ID", { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              }) : "-"}
            </p>
          </div>
        )}

        <div className="mb-5 space-y-2.5">
          {benefits.map((b) => (
            <div key={b.text} className="flex items-center gap-3 rounded-xl bg-accent/8 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15">
                <b.icon className="h-4 w-4 text-accent" />
              </div>
              <span className="text-sm font-medium text-foreground">{b.text}</span>
            </div>
          ))}
        </div>

        <div className="mb-5 flex items-center justify-center gap-2 rounded-xl bg-urgent/8 p-3">
          <Users className="h-4 w-4 text-urgent" />
          <span className="text-sm font-semibold text-urgent">
            {localApplicantCount > 0
              ? `${localApplicantCount} mitra lain sudah mengajukan pekerjaan ini`
              : "Belum ada mitra lain yang mengajukan pekerjaan ini"}
          </span>
        </div>

        {prefilled ? (
          <div className="mb-4 space-y-2 rounded-xl border border-border bg-muted/30 p-3">
            <p className="text-xs font-semibold text-foreground">Data akun kamu</p>
            <div className="text-sm text-muted-foreground">
              <p>Nama: <span className="text-foreground font-medium">{name || "-"}</span></p>
              <p>Nomor: <span className="text-foreground font-medium">{phone || "-"}</span></p>
            </div>
            <div className="mt-3 space-y-1">
              <p className="text-xs font-semibold text-foreground">Catatan (opsional)</p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Tuliskan pengalaman singkat atau hal yang ingin disampaikan."
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>
        ) : (
          <div className="mb-4 space-y-2">
            <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-xs text-yellow-600 dark:text-yellow-500">
              Profil kamu belum lengkap. Silakan isi data di bawah untuk melamar.
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">Nama lengkap</p>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi, Siti"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">Nomor WhatsApp</p>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 0812xxxxxxx"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">Catatan (opsional)</p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Tuliskan pengalaman singkat atau hal yang ingin disampaikan."
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>
        )}

        {error && <p className="mb-3 text-xs font-medium text-red-500">{error}</p>}
        {submitted && !error && (
          <p className="mb-3 text-xs font-medium text-emerald-500">
            Lamaran terkirim. Tim kami akan menghubungi Anda jika cocok.
          </p>
        )}

        <button
          onClick={handleSubmit}
          disabled={submitting || submitted}
          className="gradient-cta mb-3 w-full rounded-xl py-4 text-base font-bold text-accent-foreground shadow-lg shadow-accent/25 transition-all hover:shadow-xl hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Mengirim..." : submitted ? "Sudah terkirim" : "Kirim minat kerja"}
        </button>
        <button
          onClick={onClose}
          className="w-full text-center text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          Tutup
        </button>
      </div>
    </div>
  );
};

export default LockedModal;
