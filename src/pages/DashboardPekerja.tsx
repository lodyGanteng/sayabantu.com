import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { locations } from "@/data/jobs";


type SupabaseUser = {
  id: string;
  email?: string;
  user_metadata?: {
    fullName?: string;
    phone?: string;
    role?: string;
    isAdmin?: boolean;
    isWorker?: boolean;
    isEmployer?: boolean;
  };
};

type Application = {
  id: string;
  job_id: string;
  job_title: string;
  applicant_name: string;
  applicant_phone: string;
  note: string | null;
  created_at: string;
  status: string | null;
  jobs_mitra?: {
    budget_min: number | null;
    budget_max: number | null;
    payment_status: "pending" | "paid" | null;
  } | null;
};

const DashboardPekerja = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | "selesai" | "gagal">("semua");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [bankName, setBankName] = useState<"BCA" | "Mandiri">("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLocation, setEditLocation] = useState("");
  
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingWithdrawal, setIsSavingWithdrawal] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [bannedUntil, setBannedUntil] = useState<string | null>(null);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [loadingWithdrawals, setLoadingWithdrawals] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        navigate("/login?redirect=/dashboard-pekerja");
        return;
      }

      const currentUser = session.user as SupabaseUser;
      const role = currentUser.user_metadata?.role;
      const isAdmin = currentUser.user_metadata?.isAdmin || role === "admin";
      const isWorker = currentUser.user_metadata?.isWorker === true || role === "worker";
      const isEmployer = currentUser.user_metadata?.isEmployer === true || role === "employer";

      if (isAdmin) {
        navigate("/admin");
        return;
      }

  // Jika dia adalah mitra, biarkan tetap di sini
      if (isWorker) {
        // Cek sanksi/ban
        const { data: penaltyData } = await supabase
          .from("applications")
          .select("created_at")
          .eq("applicant_phone", currentUser.user_metadata?.phone || "")
          .eq("status", "gagal")
          .order("created_at", { ascending: false })
          .limit(1);

        if (penaltyData && penaltyData.length > 0) {
          const failDate = new Date(penaltyData[0].created_at);
          const banEndDate = new Date(failDate);
          banEndDate.setDate(failDate.getDate() + 7);

          if (new Date() < banEndDate) {
            setIsBanned(true);
            setBannedUntil(banEndDate.toISOString());
          }
        }

        setUser(currentUser);
        setLoadingUser(false);
      } else if (isEmployer) {
        // Jika dia HANYA pemberi kerja, arahkan ke dashboard mitra
        navigate("/dashboard-mitra");
        return;
      } else {
        // Default jika tidak punya role (baru daftar), arahkan ke dashboard pekerja untuk isi profil
        setUser(currentUser);
        setLoadingUser(false);
      }
    };

    fetchUser();
  }, [navigate]);

  useEffect(() => {
    const fetchApplications = async () => {
      if (!user?.user_metadata?.phone) return;

      setLoadingApplications(true);

      const { data, error } = await supabase
        .from("applications")
        .select(`
          *,
          jobs_mitra (
            budget_min,
            budget_max,
            payment_status
          )
        `)
        .eq("applicant_phone", user.user_metadata.phone)
        .order("created_at", { ascending: false });

      if (error) {
        toast({
          title: "Gagal memuat daftar lamaran",
          description: error.message,
          variant: "destructive",
        });
        setLoadingApplications(false);
        return;
      }

      setApplications((data as Application[]) || []);
      setLoadingApplications(false);
    };

    fetchApplications();
  }, [user, toast]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  const handleUpdateProfile = async () => {
    if (!user) return;
    setIsSavingProfile(true);

    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...user.user_metadata,
        fullName: editName.trim(),
        phone: editPhone.trim(),
        workerLocation: editLocation.trim(),
      },
    });

    setIsSavingProfile(false);

    if (error) {
      toast({
        title: "Gagal memperbarui profil",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setUser(data.user as SupabaseUser);
    setIsEditingProfile(false);
    toast({
      title: "Profil diperbarui",
      description: "Data profil kamu berhasil disimpan.",
    });
  };

  const handleWithdraw = () => {
    if (saldo <= 0) {
      toast({
        title: "Saldo tidak cukup",
        description: "Kamu belum memiliki saldo dari pekerjaan yang selesai.",
        variant: "destructive",
      });
      return;
    }
    setIsWithdrawing(true);
  };

  const handleConfirmWithdraw = async () => {
    if (!user || !accountNumber.trim()) {
      toast({
        title: "Nomor rekening wajib diisi",
        description: "Silakan masukkan nomor rekening tujuan penarikan.",
        variant: "destructive",
      });
      return;
    }

    setIsSavingWithdrawal(true);

    const { error } = await supabase.from("withdrawals").insert({
      user_id: user.id,
      worker_name: user.user_metadata?.fullName || "Pekerja",
      worker_phone: user.user_metadata?.phone || "",
      amount: saldo,
      bank_name: bankName,
      account_number: accountNumber.trim(),
      status: "pending",
    });

    setIsSavingWithdrawal(false);

    if (error) {
      toast({
        title: "Gagal mengirim permintaan penarikan",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    // Kirim notifikasi ke Admin
    await supabase.from("admin_notifications").insert({
      type: "withdrawal_request",
      message: `Pekerja ${user.user_metadata?.fullName || 'Pekerja'} mengajukan penarikan saldo sebesar Rp ${saldo.toLocaleString("id-ID")}.`,
      link_to: "/admin"
    });

    toast({
      title: "Permintaan Penarikan Dikirim",
      description: `Permintaan penarikan Rp ${saldo.toLocaleString("id-ID")} ke rekening ${bankName} (${accountNumber}) sedang diproses. Kami akan menghubungi kamu via WhatsApp.`,
    });

    // Refresh withdrawals
    fetchWithdrawals();

    setIsWithdrawing(false);
    setAccountNumber("");
  };

  const fetchWithdrawals = async () => {
    if (!user?.id) return;
    setLoadingWithdrawals(true);
    const { data } = await supabase
      .from("withdrawals")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setWithdrawals(data);
    setLoadingWithdrawals(false);
  };

  useEffect(() => {
    if (user?.id) {
      fetchWithdrawals();
    }
  }, [user]);

  const openEditProfile = () => {
    setEditName(user?.user_metadata?.fullName || "");
    setEditPhone(user?.user_metadata?.phone || "");
    setEditLocation((user?.user_metadata as any)?.workerLocation || "");
    setIsEditingProfile(true);
  };

  const filteredApplications = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return applications.filter((application) => {
      const statusMatch =
        statusFilter === "semua"
          ? true
          : statusFilter === "selesai"
            ? application.status === "selesai" || application.status === "payout_done"
            : statusFilter === "gagal"
              ? application.status === "gagal"
              : true;

      if (!keyword) {
        return statusMatch;
      }

      const jobMatch = application.job_title.toLowerCase().includes(keyword);
      const noteMatch = (application.note || "").toLowerCase().includes(keyword);

      return statusMatch && (jobMatch || noteMatch);
    });
  }, [applications, search, statusFilter]);

  if (loadingUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm text-muted-foreground">Memuat dashboard mitra...</p>
        </div>
      </div>
    );
  }

  const fullName = user?.user_metadata?.fullName;
  const phone = user?.user_metadata?.phone;
  const workerLocation = (user?.user_metadata as any)?.workerLocation || null;

  const totalApplications = applications.length;
  const totalNew = applications.filter((application) => application.status === "baru" || !application.status).length;
  const totalContacted = applications.filter((application) => application.status === "dihubungi").length;
  const totalSelesai = applications.filter((application) => application.status === "selesai" || application.status === "payout_done");

  const saldo = totalSelesai.reduce((sum, app) => {
    if (!app.jobs_mitra) return sum;
    const budget = app.jobs_mitra.budget_max || app.jobs_mitra.budget_min || 0;
    return sum + budget;
  }, 0);

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="container flex items-center justify-between py-3">
          <Link to="/" className="text-lg font-extrabold tracking-tight text-primary">
            sayabantu<span className="text-accent">.com</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right text-xs text-muted-foreground sm:block">
              <p className="font-semibold text-foreground">{fullName || "Mitra"}</p>
              <p className="text-[11px]">
                Mitra • {user?.email}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-border bg-background text-xs text-foreground hover:bg-muted"
              onClick={handleLogout}
            >
              Logout
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container py-8">
        {isBanned && (
          <div className="mb-8 rounded-2xl border border-destructive/30 bg-destructive/10 p-6 shadow-lg shadow-destructive/5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-destructive/20 text-2xl">
                  🚫
                </div>
                <div>
                  <h2 className="text-lg font-bold text-destructive">Akun Ditangguhkan Sementara</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Kamu mendapatkan sanksi karena ada pekerjaan yang ditandai **"Tidak Selesai"**. 
                    Kamu tidak dapat melamar pekerjaan baru untuk sementara waktu.
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-muted px-4 py-3 text-center ring-1 ring-destructive/30 sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-destructive">Berakhir Pada</p>
                <p className="mt-1 text-sm font-bold text-foreground">
                  {bannedUntil ? new Date(bannedUntil).toLocaleDateString("id-ID", { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  }) : "-"}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mb-6">
          <p className="text-xs font-medium uppercase tracking-wide text-accent">Dashboard Mitra</p>
          <h1 className="mt-1 break-words text-xl font-bold tracking-tight sm:text-2xl">
            Hai, {fullName || "Mitra"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau riwayat lamaran pekerjaan yang sudah kamu kirim melalui sayabantu.com.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Status akun</p>
              <p className="mt-2 text-sm text-foreground font-medium">Aktif sebagai mitra</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">Email: {user?.email}</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">No. WhatsApp: {phone || "Belum diisi"}</p>
              <p className="mt-1 text-xs text-muted-foreground">Lokasi: {workerLocation || "Belum diisi"}</p>
            </div>
            <Button
              variant="link"
              className="h-auto p-0 mt-3 text-[10px] text-sky-600 hover:text-sky-500 w-fit"
              onClick={openEditProfile}
            >
              Edit Profil →
            </Button>
          </div>

          <div className="rounded-2xl bg-emerald-500/10 p-5 ring-1 ring-emerald-500/30 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Saldo Saya</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                Rp {saldo.toLocaleString("id-ID")}
              </p>
              <p className="mt-1 text-[10px] text-emerald-600/70 dark:text-emerald-400/70">
                *Dari {totalSelesai.length} pekerjaan selesai
              </p>
              <Button
                variant="link"
                className="h-auto p-0 mt-2 text-[10px] text-emerald-600 hover:text-emerald-500 dark:text-emerald-300/80 dark:hover:text-emerald-300"
                onClick={() => setStatusFilter("selesai")}
              >
                Lihat rincian →
              </Button>
            </div>
            <Button
              className="mt-4 w-full bg-emerald-500 text-xs font-bold text-white hover:bg-emerald-600 h-8 rounded-lg shadow-lg shadow-emerald-500/20"
              onClick={handleWithdraw}
            >
              Tarik Saldo
            </Button>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Ringkasan lamaran</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-muted p-2">
                <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{totalApplications}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Total lamaran</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-lg font-bold text-sky-600 dark:text-sky-400">{totalNew}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Belum diproses</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{totalContacted}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Sudah dihubungi</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Tips singkat</p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              <li>• Pastikan nomor WhatsApp selalu aktif.</li>
              <li>• Gunakan catatan singkat yang jelas saat melamar.</li>
              <li>• Saldo akan bertambah setelah pemberi kerja menandai pekerjaan "Selesai".</li>
            </ul>
          </div>
        </div>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Riwayat pekerjaan
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Daftar pekerjaan yang sudah kamu lamar melalui platform ini.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 gap-2">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari berdasarkan judul pekerjaan atau catatan"
                  className="w-full border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
              </div>
              <div className="flex w-full sm:w-auto gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "semua" | "selesai" | "gagal")
                  }
                  className="w-full sm:w-48 rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <option value="semua">Semua status</option>
                  <option value="selesai">Selesai</option>
                  <option value="gagal">Gagal</option>
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {loadingApplications && (
                <p className="text-xs text-muted-foreground">Memuat riwayat lamaran kamu...</p>
              )}

              {!loadingApplications && filteredApplications.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum ada pekerjaan tercatat dengan nomor WhatsApp ini. Coba ambil pekerjaan dari halaman utama.
                </p>
              )}

              {!loadingApplications &&
                filteredApplications.length > 0 &&
                filteredApplications.map((application) => (
                  <div
                    key={application.id}
                    className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{application.job_title}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Diambil pada{" "}
                          {new Date(application.created_at).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                        {application.note && (
                          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                            Catatan: {application.note}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-row justify-between sm:flex-col sm:items-end gap-1">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${
                          application.status === 'payout_done'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/30'
                            : application.status === 'selesai'
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/30'
                              : 'bg-muted text-foreground ring-border'
                        }`}>
                          {application.status === "dihubungi"
                            ? "Dihubungi"
                            : application.status === "selesai"
                              ? "Selesai (Menunggu Admin)"
                              : application.status === "payout_done"
                                ? "Selesai (Dana Masuk)"
                                : application.status === "gagal"
                                  ? "Gagal"
                                  : "Sedang berjalan"}
                        </span>
                        {(application.jobs_mitra?.budget_min || application.jobs_mitra?.budget_max) && (
                          <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            Rp {(application.jobs_mitra?.budget_max || application.jobs_mitra?.budget_min || 0).toLocaleString("id-ID")}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Cari pekerjaan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Buka halaman utama untuk melihat lowongan terbaru sesuai lokasi kamu.
            </p>
            <Button
              asChild
              className="mt-3 w-full bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold h-9"
            >
              <Link to="/">Cari pekerjaan sekarang</Link>
            </Button>
          </div>
        </section>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                Riwayat Penarikan Saldo
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Pantau status pencairan uang kamu ke rekening bank.
              </p>
            </div>

            <div className="mt-4 space-y-3 border-t border-border pt-4">
              {loadingWithdrawals && (
                <p className="text-xs text-muted-foreground">Memuat riwayat penarikan...</p>
              )}

              {!loadingWithdrawals && withdrawals.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum ada riwayat penarikan saldo.
                </p>
              )}

              {!loadingWithdrawals &&
                withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold">Rp {w.amount.toLocaleString("id-ID")}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {w.bank_name} • {w.account_number}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(w.created_at).toLocaleString("id-ID")}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                          w.status === "success"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/30"
                            : w.status === "rejected"
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-rose-500/30"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/30"
                        }`}
                      >
                        {w.status === "success"
                          ? "Berhasil"
                          : w.status === "rejected"
                          ? "Ditolak"
                          : "Pending"}
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>
      </main>

      {/* Modal Edit Profil */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-foreground">Edit Profil Mitra Pekerja</h2>
            <p className="mt-1 text-sm text-muted-foreground">Perbarui data diri kamu untuk memudahkan pemberi kerja menghubungi kamu.</p>

            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Nama Lengkap</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="Nama sesuai KTP"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Nomor WhatsApp</label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="08xxxxxxxxxx"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Lokasi Domisili</label>
                <Input
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="Contoh: Jakarta Timur, Bekasi"
                  list="worker-location-list"
                />
                <datalist id="worker-location-list">
                  {locations
                    .filter((loc) => loc !== "Semua Lokasi")
                    .map((loc, index) => (
                      <option key={`${loc}-${index}`} value={loc} />
                    ))}
                </datalist>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-border bg-transparent text-foreground hover:bg-muted"
                onClick={() => setIsEditingProfile(false)}
              >
                Batal
              </Button>
              <Button
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={handleUpdateProfile}
                disabled={isSavingProfile || !editName.trim() || !editPhone.trim() || !editLocation.trim()}
              >
                {isSavingProfile ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tarik Saldo */}
      {isWithdrawing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-foreground">Tarik Saldo</h2>
            <p className="mt-1 text-sm text-muted-foreground">Pilih rekening tujuan penarikan saldo kamu.</p>

            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Pilih Bank</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setBankName("BCA")}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-3 transition-all ${
                      bankName === "BCA"
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-border bg-background text-muted-foreground hover:border-emerald-500"
                    }`}
                  >
                    <span className="font-bold">BCA</span>
                  </button>
                  <button
                    onClick={() => setBankName("Mandiri")}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-3 transition-all ${
                      bankName === "Mandiri"
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-border bg-background text-muted-foreground hover:border-emerald-500"
                    }`}
                  >
                    <span className="font-bold">Mandiri</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Nomor Rekening</label>
                <Input
                  type="number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="Masukkan nomor rekening"
                />
              </div>

              <div className="rounded-xl bg-muted p-3 ring-1 ring-border">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Total Penarikan:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">Rp {saldo.toLocaleString("id-ID")}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-border bg-transparent text-foreground hover:bg-muted"
                onClick={() => {
                  setIsWithdrawing(false);
                  setAccountNumber("");
                }}
              >
                Batal
              </Button>
              <Button
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={handleConfirmWithdraw}
                disabled={!accountNumber.trim()}
              >
                Konfirmasi Tarik
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPekerja;
