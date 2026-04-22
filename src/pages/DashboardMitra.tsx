import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { categories, locations } from "@/data/jobs";
import { useToast } from "@/hooks/use-toast";

type SupabaseUser = {
  id: string;
  email?: string;
  user_metadata?: {
    companyName?: string;
    picName?: string;
    role?: string;
    isAdmin?: boolean;
    isWorker?: boolean;
    isEmployer?: boolean;
  };
};

type MitraJob = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  location: string | null;
  budget_min: number | null;
  budget_max: number | null;
  category: string | null;
  is_urgent: boolean | null;
  is_high_pay: boolean | null;
  is_new: boolean | null;
  viewer_count: number | null;
  applicant_count: number | null;
  urgent_deadline: string | null;
  duration: string | null;
  payment_status: "pending" | "paid" | null;
  status: string | null;
  capacity: number | null;
  created_at: string;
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
};

const DashboardMitra = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [jobs, setJobs] = useState<MitraJob[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [savingJob, setSavingJob] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobBudget, setJobBudget] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [jobDuration, setJobDuration] = useState("");
  const [jobCategory, setJobCategory] = useState<string>("Lainnya");
  const [jobUrgent, setJobUrgent] = useState(false);
  const [jobCapacity, setJobCapacity] = useState("");
  const [editingJob, setEditingJob] = useState<MitraJob | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [updatingApplicationId, setUpdatingApplicationId] = useState<string | null>(null);
  const [updatingJobStatusId, setUpdatingJobStatusId] = useState<string | null>(null);
  const [showPaymentInstructions, setShowPaymentInstructions] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<"transfer" | "qris">("transfer");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const qrisImageUrl = (import.meta as any).env?.VITE_QRIS_IMAGE_URL as string | undefined;
  const paymentBucket = ((import.meta as any).env?.VITE_PAYMENT_BUCKET as string | undefined) || "payment-proofs";
 
  
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState<"semua" | "aktif" | "ditutup">("aktif");
  const [applicationSearch, setApplicationSearch] = useState("");
  const [applicationStatusFilter, setApplicationStatusFilter] = useState<"semua" | "baru" | "dihubungi" | "selesai">(
    "baru",
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editPicName, setEditPicName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const formatWhatsAppLink = (phone: string) => {
    const digits = phone.replace(/\D/g, "");
    if (!digits) return null;
    if (digits.startsWith("0")) return `https://wa.me/62${digits.slice(1)}`;
    if (digits.startsWith("62")) return `https://wa.me/${digits}`;
    return `https://wa.me/62${digits}`;
  };

  useEffect(() => {
    const fetchUserAndData = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        navigate("/login");
        return;
      }

      const currentUser = session.user as SupabaseUser;
      const metadata = currentUser.user_metadata;

      const isAdmin = metadata?.isAdmin || metadata?.role === "admin";
      const isWorker = metadata?.isWorker === true || metadata?.role === "worker";
      const isEmployer = metadata?.isEmployer === true || metadata?.role === "employer";

      if (isAdmin) {
        navigate("/admin");
        return;
      }

      // Jika dia adalah pemberi kerja, biarkan tetap di sini
      if (isEmployer) {
        setUser(currentUser);
        setLoadingUser(false);
      } else if (isWorker) {
        // Jika dia HANYA mitra pekerja (bukan pemberi kerja), arahkan ke dashboard pekerja
        navigate("/dashboard-pekerja");
        return;
      } else {
        // Jika tidak punya role (baru daftar tapi belum isi profil), biarkan di sini untuk isi profil
        setUser(currentUser);
        setLoadingUser(false);
      }

      // Fetch Jobs
      setLoadingJobs(true);
      const { data: jobsData, error: jobsError } = await supabase
        .from("jobs_mitra")
        .select("*")
        .eq("owner_id", session.user.id)
        .order("created_at", { ascending: false });

      if (!jobsError && jobsData) {
        setJobs(jobsData as MitraJob[]);
      }
      setLoadingJobs(false);

      // Fetch Applications
      setLoadingApplications(true);
      const { data: appsData, error: appsError } = await supabase
        .from("applications")
        .select("*")
        .eq("job_owner_id", session.user.id)
        .order("created_at", { ascending: false });

      if (!appsError && appsData) {
        setApplications(appsData as Application[]);
      }
      setLoadingApplications(false);
    };

    fetchUserAndData();
  }, [navigate]);

  const handleUpdateApplicationStatus = async (application: Application, status: string) => {
    if (!user) return;

    setUpdatingApplicationId(application.id);

    const { data, error } = await supabase
      .from("applications")
      .update({ status })
      .eq("id", application.id)
      .eq("job_owner_id", user.id)
      .select("*")
      .single();

    setUpdatingApplicationId(null);

    if (error || !data) {
      toast({
        title: "Gagal mengubah status pelamar",
        description: error?.message ?? "Terjadi kesalahan saat mengubah status pelamar.",
        variant: "destructive",
      });
      return;
    }

    setApplications((prev) => prev.map((item) => (item.id === application.id ? (data as Application) : item)));
    
    if (status === "selesai") {
      // Kirim notifikasi ke Admin untuk payout
      await supabase.from("admin_notifications").insert({
        type: "job_completed_payout",
        message: `Pekerjaan "${application.job_title}" diselesaikan oleh ${application.applicant_name}. Menunggu verifikasi payout.`,
        link_to: "/admin"
      });

      toast({
        title: "Konfirmasi Terkirim",
        description: `Pekerjaan ${application.applicant_name} telah dikonfirmasi selesai. Admin akan memverifikasi pencairan dana.`,
      });
      
      // Auto close job jika kuota terpenuhi
      try {
        const jobId = application.job_id;
        const { data: jobRows } = await supabase.from("jobs_mitra").select("capacity, status").eq("id", jobId).limit(1);
        const capacity = (jobRows && jobRows[0] && (jobRows[0] as any).capacity) as number | null;
        const effectiveCapacity = capacity && capacity > 0 ? capacity : 1;
        if (effectiveCapacity > 0) {
          const { count } = await supabase
            .from("applications")
            .select("id", { count: "exact", head: true })
            .eq("job_id", jobId)
            .in("status", ["selesai", "payout_done"]);
          const hiresCount = typeof count === "number" ? count : 0;
          if (hiresCount >= effectiveCapacity) {
            const { data: closedJob } = await supabase
              .from("jobs_mitra")
              .update({ status: "ditutup" })
              .eq("id", jobId)
              .eq("owner_id", user.id)
              .select("*")
              .single();
            if (closedJob) {
              setJobs((prev) => prev.map((j) => (j.id === jobId ? (closedJob as any as MitraJob) : j)));
              toast({
                title: "Kuota terpenuhi",
                description: "Lowongan ditutup otomatis karena pekerjaan dinyatakan selesai.",
              });
            }
          }
        }
      } catch {
        // diamkan jika gagal menghitung
      }
    } else {
      toast({
        title: "Status pelamar diperbarui",
        description: `Status pelamar ${application.applicant_name} kini ${status}.`,
      });
    }
  };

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
        companyName: editCompanyName.trim(),
        picName: editPicName.trim(),
        phone: editPhone.trim(),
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
      description: "Data profil perusahaan Anda berhasil disimpan.",
    });
  };

  const openEditProfile = () => {
    setEditCompanyName(user?.user_metadata?.companyName || "");
    setEditPicName(user?.user_metadata?.picName || "");
    setEditPhone((user?.user_metadata as any)?.phone || "");
    setIsEditingProfile(true);
  };

  const resetForm = () => {
    setJobTitle("");
    setJobLocation("");
    setJobBudget("");
    setJobDescription("");
    setJobDuration("");
    setJobCategory("Lainnya");
    setJobUrgent(false);
    setEditingJob(null);
  };

  const handleSaveJob = async () => {
    if (!user || !jobTitle.trim()) {
      return;
    }

    setSavingJob(true);

    const budgetNumber = jobBudget ? Number.parseInt(jobBudget, 10) : null;

    if (editingJob) {
      const { data, error } = await supabase
        .from("jobs_mitra")
        .update({
          title: jobTitle.trim(),
          location: jobLocation.trim() || null,
          budget_min: Number.isNaN(budgetNumber) ? null : budgetNumber,
          budget_max: Number.isNaN(budgetNumber) ? null : budgetNumber,
          description: jobDescription.trim() || null,
          duration: jobDuration.trim() || null,
          category: jobCategory,
          is_urgent: jobUrgent,
          is_high_pay: budgetNumber !== null && !Number.isNaN(budgetNumber) && budgetNumber >= 750000,
          capacity: jobCapacity && !Number.isNaN(Number.parseInt(jobCapacity, 10)) ? Number.parseInt(jobCapacity, 10) : null,
        })
        .eq("id", editingJob.id)
        .eq("owner_id", user.id)
        .select("*")
        .single();

      setSavingJob(false);

      if (error || !data) {
        toast({
          title: "Gagal menyimpan perubahan lowongan",
          description: error?.message ?? "Terjadi kesalahan saat menyimpan perubahan.",
          variant: "destructive",
        });
        return;
      }

      setJobs((prev) => prev.map((job) => (job.id === editingJob.id ? (data as MitraJob) : job)));
      resetForm();
      toast({
        title: "Lowongan diperbarui",
        description: `Perubahan untuk lowongan "${jobTitle.trim()}" telah disimpan.`,
      });
      return;
    }

    const { data, error } = await supabase
      .from("jobs_mitra")
      .insert({
        owner_id: user.id,
        title: jobTitle.trim(),
        location: jobLocation.trim() || null,
        budget_min: Number.isNaN(budgetNumber) ? null : budgetNumber,
        budget_max: Number.isNaN(budgetNumber) ? null : budgetNumber,
        description: jobDescription.trim() || null,
        duration: jobDuration.trim() || null,
        category: jobCategory,
        payment_status: "pending",
        is_urgent: jobUrgent,
        is_high_pay: budgetNumber !== null && !Number.isNaN(budgetNumber) && budgetNumber >= 750000,
        is_new: true,
        viewer_count: 0,
        applicant_count: 0,
        status: "draft",
        capacity: jobCapacity && !Number.isNaN(Number.parseInt(jobCapacity, 10)) ? Number.parseInt(jobCapacity, 10) : null,
      })
      .select("*")
      .single();

    setSavingJob(false);

    if (error || !data) {
      toast({
        title: "Gagal menyimpan lowongan",
        description: error?.message ?? "Terjadi kesalahan saat menyimpan lowongan.",
        variant: "destructive",
      });
      return;
    }

    setJobs((prev) => [data as MitraJob, ...prev]);
    
    // Kirim notifikasi ke Admin
    await supabase.from("admin_notifications").insert({
      type: "new_job_payment",
      message: `Lowongan baru "${jobTitle.trim()}" dari ${companyName || 'Mitra'} menunggu verifikasi pembayaran.`,
      link_to: "/admin"
    });

    resetForm();
    toast({
      title: "Lowongan tersimpan",
      description: "Lowongan baru Anda sudah tersimpan. Silakan lakukan pembayaran agar dapat tayang.",
    });
  };

  const handleStartEditJob = (job: MitraJob) => {
    setEditingJob(job);
    setJobTitle(job.title);
    setJobLocation(job.location || "");
    const budgetValue = job.budget_max !== null && job.budget_max !== undefined ? job.budget_max : job.budget_min;
    setJobBudget(budgetValue !== null && budgetValue !== undefined ? String(budgetValue) : "");
    setJobDescription(job.description || "");
    setJobDuration(job.duration || "");
    setJobCategory(job.category || "Lainnya");
    setJobUrgent(Boolean(job.is_urgent));
    setJobCapacity(job.capacity !== null && job.capacity !== undefined ? String(job.capacity) : "");
  };

  const handleDeleteJob = async (job: MitraJob) => {
    if (!user) return;

    setDeletingJobId(job.id);

    const { error } = await supabase.from("jobs_mitra").delete().eq("id", job.id).eq("owner_id", user.id);

    setDeletingJobId(null);

    if (error) {
      toast({
        title: "Gagal menghapus lowongan",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setJobs((prev) => prev.filter((item) => item.id !== job.id));

    if (editingJob && editingJob.id === job.id) {
      resetForm();
    }

    toast({
      title: "Lowongan dihapus",
      description: `Lowongan "${job.title}" telah dihapus.`,
    });
  };

  const handleUpdateJobStatus = async (job: MitraJob, status: string) => {
    if (!user) return;

    setUpdatingJobStatusId(job.id);

    const { data, error } = await supabase
      .from("jobs_mitra")
      .update({ status })
      .eq("id", job.id)
      .eq("owner_id", user.id)
      .select("*")
      .single();

    setUpdatingJobStatusId(null);

    if (error || !data) {
      return;
    }

    setJobs((prev) => prev.map((item) => (item.id === job.id ? (data as MitraJob) : item)));
  };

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

  const companyName = user?.user_metadata?.companyName;
  const picName = user?.user_metadata?.picName;

  const totalJobs = jobs.filter((job) => job.status !== "ditutup").length;
  const totalViews = jobs.reduce((sum, job) => sum + (job.viewer_count ?? 0), 0);
  const totalApplicants = jobs.reduce((sum, job) => sum + (job.applicant_count ?? 0), 0);

  const filteredJobs = jobs.filter((job) => {
    const statusMatch =
      jobStatusFilter === "semua"
        ? true
        : jobStatusFilter === "aktif"
          ? job.status !== "ditutup"
          : job.status === "ditutup";

    const search = jobSearch.trim().toLowerCase();
    if (!search) {
      return statusMatch;
    }

    const titleMatch = job.title.toLowerCase().includes(search);
    const locationMatch = (job.location || "").toLowerCase().includes(search);
    const categoryMatch = (job.category || "").toLowerCase().includes(search);

    return statusMatch && (titleMatch || locationMatch || categoryMatch);
  });

  const filteredApplications = applications.filter((application) => {
    const statusMatch =
      applicationStatusFilter === "semua" ? true : application.status === applicationStatusFilter;

    const search = applicationSearch.trim().toLowerCase();
    if (!search) {
      return statusMatch;
    }

    const nameMatch = application.applicant_name.toLowerCase().includes(search);
    const phoneMatch = application.applicant_phone.toLowerCase().includes(search);
    const jobMatch = application.job_title.toLowerCase().includes(search);

    return statusMatch && (nameMatch || phoneMatch || jobMatch);
  });

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="container flex items-center justify-between py-3">
          <span className="text-lg font-extrabold tracking-tight text-primary">
            sayabantu<span className="text-accent">.com</span>
          </span>
          <div className="flex items-center gap-3">
            {user?.email && (
              <div className="text-right text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">{companyName || "Mitra"}</p>
                <p className="text-[11px]">{user.email}</p>
              </div>
            )}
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
        <div className="mb-6">
          <p className="text-xs font-medium uppercase tracking-wide text-primary">Dashboard Mitra</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Selamat datang, {picName || companyName || "Mitra"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola kebutuhan tenaga kerja Anda dan pantau performa lowongan dari satu tempat.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Status akun</p>
            <p className="mt-2 text-sm text-foreground font-medium">Terverifikasi via Supabase Auth</p>
            <p className="mt-1 text-xs text-muted-foreground">Email: {user?.email}</p>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Ringkasan perusahaan</p>
              <p className="mt-2 text-sm text-foreground font-medium">{companyName || "Nama perusahaan belum diisi"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                PIC: {picName || "PIC belum diisi"}.
              </p>
            </div>
            <Button
              variant="link"
              className="h-auto p-0 mt-3 text-[10px] text-sky-600 hover:text-sky-500 w-fit"
              onClick={openEditProfile}
            >
              Edit Profil →
            </Button>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Ringkasan performa</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-muted p-2">
                <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{totalJobs}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Lowongan aktif</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-lg font-bold text-sky-600 dark:text-sky-400">{totalViews}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Total dilihat</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{totalApplicants}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Total pelamar</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Tips singkat</p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              <li>• Gunakan judul yang jelas dan spesifik.</li>
              <li>• Isi deskripsi yang menjawab tugas dan jadwal kerja.</li>
              <li>• Tandai urgent hanya jika benar-benar butuh cepat.</li>
            </ul>
          </div>
        </div>

        <section className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Lowongan Anda</p>
                <p className="mt-1 text-sm text-muted-foreground">Daftar lowongan yang terdaftar atas nama perusahaan ini.</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 gap-2">
                <Input
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Cari lowongan berdasarkan judul, kategori, atau lokasi"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={jobStatusFilter}
                  onChange={(e) =>
                    setJobStatusFilter(e.target.value as "semua" | "aktif" | "ditutup")
                  }
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <option value="semua">Semua status</option>
                  <option value="aktif">Hanya aktif</option>
                  <option value="ditutup">Hanya ditutup</option>
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {loadingJobs && (
                <p className="text-xs text-muted-foreground">Memuat lowongan mitra...</p>
              )}

              {!loadingJobs && filteredJobs.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum ada lowongan terdaftar. Tambahkan lowongan pertama Anda di formulir sebelah kanan.
                </p>
              )}

              {!loadingJobs &&
                filteredJobs.length > 0 &&
                filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{job.title}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {job.category || "Kategori tidak diisi"} • {job.location || "Lokasi tidak diisi"} •{" "}
                          {(() => {
                            const budgetValue =
                              (job.budget_max ?? null) !== null && (job.budget_max ?? null) !== 0
                                ? job.budget_max
                                : (job.budget_min ?? null) !== null && (job.budget_min ?? null) !== 0
                                  ? job.budget_min
                                  : null;
                            return budgetValue !== null
                              ? `Rp ${budgetValue.toLocaleString()}`
                              : "Budget belum diisi";
                          })()}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Status Bayar: <span className={`font-semibold ${job.payment_status === 'paid' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            {job.payment_status === 'paid' ? 'Sudah Dibayar (Aktif)' : 'Menunggu Pembayaran (Draft)'}
                          </span>
                        </p>
                        {job.payment_status !== 'paid' && (
                          <Button
                            variant="link"
                            className="h-auto p-0 mt-1 text-[10px] text-amber-600 font-bold hover:text-amber-500 underline"
                            onClick={() => setShowPaymentInstructions(job.id)}
                          >
                            Cara Bayar agar Lowongan Tayang →
                          </Button>
                        )}
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {(job.viewer_count ?? 0).toLocaleString("id-ID")} kali dilihat •{" "}
                          {(job.applicant_count ?? 0).toLocaleString("id-ID")} pelamar
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Kuota pekerja: <span className="font-semibold text-foreground">{job.capacity ?? "-"}</span>
                        </p>
                        {job.description && (
                          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground line-clamp-3">
                            {job.description}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {job.is_urgent && (
                          <span className="inline-flex items-center rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/40">
                            Urgent
                          </span>
                        )}
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${
                          job.payment_status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/40'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/40'
                        }`}>
                          {job.payment_status === 'paid' ? (job.status || 'aktif') : 'draft'}
                        </span>
                        {job.payment_status === 'paid' ? (
                          <select
                            value={job.status || "aktif"}
                            onChange={(e) => handleUpdateJobStatus(job, e.target.value)}
                            disabled={updatingJobStatusId === job.id}
                            className="mt-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                          >
                            <option value="aktif">Status: Aktif</option>
                            <option value="ditutup">Status: Ditutup</option>
                          </select>
                        ) : (
                          <select
                            value="draft"
                            disabled
                            className="mt-1 rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                          >
                            <option value="draft">Status: Draft (Menunggu Bayar)</option>
                          </select>
                        )}
                        <div className="mt-1 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEditJob(job)}
                            className="rounded-md border border-border bg-background px-2 py-1 text-[10px] font-medium text-foreground hover:bg-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteJob(job)}
                            disabled={deletingJobId === job.id}
                            className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-100 dark:bg-rose-900/40 px-2 py-1 text-[10px] font-medium text-rose-600 dark:text-rose-100 hover:bg-rose-200 dark:hover:bg-rose-900 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {deletingJobId === job.id ? "Menghapus..." : "Hapus"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Buat lowongan baru</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Isi detail singkat lowongan agar kandidat memahami kebutuhan Anda.
            </p>

            <div className="mt-4 space-y-3">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Kategori</p>
                <select
                  value={jobCategory}
                  onChange={(e) => setJobCategory(e.target.value)}
                  className="flex h-8 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
                >
                  {categories
                    .filter((category) => category !== "Semua")
                    .map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Judul lowongan</p>
                <Input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Contoh: Kurir motor area Jakarta Timur"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Lokasi</p>
                <Input
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  placeholder="Contoh: Jakarta Timur, Bekasi"
                  list="job-location-list"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
                <datalist id="job-location-list">
                  {locations
                    .filter((loc) => loc !== "Semua Lokasi")
                    .map((loc, index) => (
                      <option key={`${loc}-${index}`} value={loc} />
                    ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Budget / bayaran (satu angka)</p>
                <Input
                  value={jobBudget}
                  onChange={(e) => setJobBudget(e.target.value)}
                  placeholder="Contoh: 500000"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
                <p className="text-[10px] text-muted-foreground">
                  Tulis nominal bayaran langsung, tanpa minimum–maksimum. Contoh: 150000.
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Estimasi Durasi Kerja</p>
                <Input
                  value={jobDuration}
                  onChange={(e) => setJobDuration(e.target.value)}
                  placeholder="Contoh: 2 Jam, 1 Hari, 1 Minggu"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Kuota Pekerja (opsional)</p>
                <Input
                  value={jobCapacity}
                  onChange={(e) => setJobCapacity(e.target.value)}
                  placeholder="Contoh: 10 (jumlah orang yang dibutuhkan)"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
                <p className="text-[10px] text-muted-foreground">
                  Jika diisi, lowongan akan otomatis ditutup ketika jumlah pekerja selesai mencapai kuota.
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Alur Pembayaran</p>
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2">
                  <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-400">
                    * Lowongan baru harus dibayar di muka sebesar budget yang ditentukan. 
                    * Setelah dibayar, lowongan akan diverifikasi admin baru muncul di web.
                    * Dana akan ditahan sistem dan baru dicairkan ke pekerja setelah Anda konfirmasi "Selesai".
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-foreground">Deskripsi singkat</p>
                <Textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  rows={4}
                  placeholder="Tuliskan kebutuhan utama, jadwal kerja, dan kualifikasi dasar yang Anda cari."
                  className="resize-none border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
              </div>

              <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <input
                  type="checkbox"
                  checked={jobUrgent}
                  onChange={(e) => setJobUrgent(e.target.checked)}
                  className="h-3 w-3 rounded border border-border bg-background text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-500"
                />
                Tandai sebagai lowongan urgent
              </label>

              <Button
                disabled={savingJob || !jobTitle.trim()}
                onClick={handleSaveJob}
                className="mt-1 w-full rounded-xl bg-gradient-to-r from-sky-500 via-accent to-sky-500 text-xs font-semibold text-accent-foreground hover:from-sky-400 hover:via-emerald-400 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingJob
                  ? editingJob
                    ? "Menyimpan perubahan..."
                    : "Menyimpan lowongan..."
                  : editingJob
                    ? "Simpan perubahan"
                    : "Simpan lowongan"}
              </Button>

              {editingJob && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingJob}
                  onClick={resetForm}
                  className="mt-2 w-full border-border bg-background text-xs text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Batal edit
                </Button>
              )}
            </div>
          </div>
        </section>

        <section className="mt-10">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Pelamar terbaru</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Daftar pelamar yang tertarik dengan lowongan yang Anda pasang.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 gap-2">
                <Input
                  value={applicationSearch}
                  onChange={(e) => setApplicationSearch(e.target.value)}
                  placeholder="Cari pelamar berdasarkan nama, nomor, atau judul lowongan"
                  className="border-border bg-background text-xs placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={applicationStatusFilter}
                  onChange={(e) =>
                    setApplicationStatusFilter(
                      e.target.value as "semua" | "baru" | "dihubungi" | "selesai",
                    )
                  }
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <option value="semua">Semua status</option>
                  <option value="baru">Baru</option>
                  <option value="dihubungi">Dihubungi</option>
                  <option value="selesai">Selesai</option>
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {loadingApplications && (
                <p className="text-xs text-muted-foreground">Memuat data pelamar...</p>
              )}

              {!loadingApplications && filteredApplications.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum ada pelamar yang masuk. Saat ada yang mengisi form minat kerja, data akan muncul di sini.
                </p>
              )}

              {!loadingApplications &&
                filteredApplications.length > 0 &&
                filteredApplications.map((application) => (
                  <div
                    key={application.id}
                    className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground">{application.applicant_name}</p>
                        <p className="text-[11px] text-muted-foreground">{application.applicant_phone}</p>
                        {formatWhatsAppLink(application.applicant_phone) && (
                          <a
                            href={formatWhatsAppLink(application.applicant_phone) ?? undefined}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                          >
                            Hubungi via WhatsApp
                          </a>
                        )}
                      </div>
                      <span
                        className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground"
                      >
                        {application.status || "baru"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Minat pada: <span className="font-semibold text-foreground">{application.job_title}</span>
                    </p>
                    {application.note && (
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground line-clamp-3">
                        "{application.note}"
                      </p>
                    )}
                    <select
                      value={application.status || "baru"}
                      onChange={(e) => handleUpdateApplicationStatus(application, e.target.value)}
                      disabled={updatingApplicationId === application.id}
                      className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1 text-[11px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      <option value="baru">Status: Baru</option>
                      <option value="dihubungi">Status: Dihubungi</option>
                      <option value="selesai">Status: Selesai</option>
                      <option value="gagal">Status: Tidak Selesai (Sanksi)</option>
                    </select>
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
            <h2 className="text-xl font-bold text-foreground">Edit Profil Pemberi Kerja</h2>
            <p className="mt-1 text-sm text-muted-foreground">Perbarui data perusahaan kamu agar profil lowongan terlihat profesional.</p>

            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Nama Perusahaan</label>
                <Input
                  value={editCompanyName}
                  onChange={(e) => setEditCompanyName(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="Contoh: PT Jaya Abadi"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Nama PIC Rekrutmen</label>
                <Input
                  value={editPicName}
                  onChange={(e) => setEditPicName(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="Nama penanggung jawab"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Nomor WhatsApp/Telepon</label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="border-border bg-background text-sm focus-visible:ring-sky-500"
                  placeholder="08xxxxxxxxxx"
                />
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
                disabled={isSavingProfile || !editCompanyName.trim() || !editPicName.trim() || !editPhone.trim()}
              >
                {isSavingProfile ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Instruksi Pembayaran */}
      {showPaymentInstructions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-foreground">Instruksi Pembayaran</h2>
              <button onClick={() => setShowPaymentInstructions(null)} className="text-muted-foreground hover:text-foreground">
                ✕
              </button>
            </div>
            
            <div className="mt-4 space-y-4">
              <div className="rounded-xl bg-amber-500/10 p-4 border border-amber-500/20">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Nominal yang dibayarkan</p>
                <p className="mt-2 text-sm text-foreground">Jumlah sesuai budget lowongan Anda:</p>
                <p className="mt-1 text-2xl font-black text-primary">
                  Rp {(jobs.find(j => j.id === showPaymentInstructions)?.budget_max || 0).toLocaleString("id-ID")}
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  className={`flex-1 rounded-md px-3 py-2 text-xs font-bold ring-1 ${
                    paymentMethod === "transfer"
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "bg-muted text-foreground ring-border"
                  }`}
                  onClick={() => setPaymentMethod("transfer")}
                >
                  Transfer Bank
                </button>
                <button
                  className={`flex-1 rounded-md px-3 py-2 text-xs font-bold ring-1 ${
                    paymentMethod === "qris"
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "bg-muted text-foreground ring-border"
                  }`}
                  onClick={() => setPaymentMethod("qris")}
                >
                  QRIS
                </button>
              </div>

              {paymentMethod === "transfer" && (
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">1</div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Transfer ke Rekening BCA: <span className="font-mono font-bold text-foreground">123-456-7890</span> a/n <span className="font-bold text-foreground">SAYABANTU ADMIN</span>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">2</div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Upload bukti transfer melalui form di bawah ini.
                    </p>
                  </div>
                </div>
              )}

              {paymentMethod === "qris" && (
                <div className="space-y-3">
                  {qrisImageUrl ? (
                    <div className="rounded-lg border border-border p-3 text-center">
                      <p className="mb-2 text-xs font-semibold">Scan QRIS berikut</p>
                      <img src={qrisImageUrl} alt="QRIS" className="mx-auto w-56 rounded-md" />
                    </div>
                  ) : (
                    <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 p-3">
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Gambar QRIS belum dikonfigurasi. Set VITE_QRIS_IMAGE_URL pada environment agar QR tampil di sini.
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">Setelah scan dan bayar, upload bukti pembayaran di bawah ini.</p>
                </div>
              )}

              <div className="rounded-lg bg-muted p-3 space-y-2">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">Upload Bukti Pembayaran</p>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setProofFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
                  className="w-full rounded-md border border-border bg-background px-2 py-1 text-[11px] text-foreground file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1 file:text-[11px] file:font-bold file:text-primary-foreground hover:file:bg-primary/90"
                />
                <Button
                  className="w-full bg-primary text-primary-foreground"
                  disabled={uploadingProof || !proofFile}
                  onClick={async () => {
                    if (!proofFile || !showPaymentInstructions || !user) return;
                    try {
                      setUploadingProof(true);
                      const ext = proofFile.name.split(".").pop() || "bin";
                      const path = `${user.id}/${showPaymentInstructions}/${Date.now()}.${ext}`;
                      const { error: upErr } = await supabase.storage.from(paymentBucket).upload(path, proofFile, {
                        cacheControl: "3600",
                        upsert: false,
                      });
                      if (upErr) {
                        const hint = upErr.message?.toLowerCase().includes("bucket") ? `Pastikan bucket "${paymentBucket}" sudah dibuat di Supabase Storage.` : undefined;
                        toast({ title: "Gagal upload bukti", description: hint ? `${upErr.message} — ${hint}` : upErr.message, variant: "destructive" });
                        setUploadingProof(false);
                        return;
                      }
                      // Utamakan public URL (untuk bucket public). Jika tidak tersedia/akses ditolak, fallback ke signed URL.
                      let fileUrl: string | null = null;
                      const { data: pubData } = supabase.storage.from(paymentBucket).getPublicUrl(path);
                      if (pubData?.publicUrl) {
                        fileUrl = pubData.publicUrl;
                      } else {
                        const { data: signedData } = await supabase.storage.from(paymentBucket).createSignedUrl(path, 60 * 60 * 24 * 7);
                        fileUrl = signedData?.signedUrl ?? null;
                      }
                      const job = jobs.find((j) => j.id === showPaymentInstructions);
                      const submitterName =
                        ((user?.user_metadata as any)?.companyName as string | undefined) ||
                        ((user?.user_metadata as any)?.picName as string | undefined) ||
                        "Mitra";
                      const { error: notifErr } = await supabase.from("admin_notifications").insert({
                        type: "payment_proof_submitted",
                        message: `Bukti pembayaran dari ${submitterName} untuk "${job?.title ?? "Lowongan"}" [JOB_ID:${showPaymentInstructions}] via ${paymentMethod.toUpperCase()}`,
                        link_to: fileUrl,
                        submitted_by: submitterName,
                        submitted_by_id: user.id,
                      });
                      if (notifErr) {
                        toast({
                          title: "Bukti terunggah, namun notifikasi ke admin gagal",
                          description: notifErr.message,
                          variant: "destructive",
                        });
                      } else {
                        toast({ title: "Bukti terkirim", description: "Admin akan segera memverifikasi pembayaran Anda." });
                      }
                      setProofFile(null);
                    } finally {
                      setUploadingProof(false);
                    }
                  }}
                >
                  {uploadingProof ? "Mengunggah..." : "Kirim Bukti ke Admin"}
                </Button>
                <p className="text-[10px] italic text-muted-foreground leading-relaxed">
                  Setelah Admin mengonfirmasi pembayaran, lowongan Anda otomatis menjadi Aktif dan tayang di halaman utama.
                </p>
              </div>
            </div>

            <Button
              className="mt-6 w-full bg-primary text-primary-foreground"
              onClick={() => setShowPaymentInstructions(null)}
            >
              Saya Mengerti
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardMitra;
