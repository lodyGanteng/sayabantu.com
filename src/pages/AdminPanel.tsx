import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";

type AdminJob = {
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
  payment_status: "pending" | "paid" | null;
  status: string | null;
  created_at: string;
};

type AdminApplication = {
  id: string;
  job_id: string;
  job_title: string;
  job_owner_id: string | null;
  applicant_name: string;
  applicant_phone: string;
  note: string | null;
  created_at: string;
  status: string | null;
};

type AdminMitraSummary = {
  owner_id: string;
  total_jobs: number;
  active_jobs: number;
  total_views: number;
  total_applicants: number;
};

type RegisteredUser = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: string | null;
  is_worker: boolean;
  is_employer: boolean;
  created_at: string;
  last_sign_in: string | null;
  is_banned?: boolean;
  banned_until?: string | null;
};

type AdminNotification = {
  id: string;
  type: string;
  message: string;
  link_to: string | null;
  is_read: boolean;
  created_at: string;
  submitted_by?: string | null;
  submitted_by_id?: string | null;
};

const AdminPanel = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [users, setUsers] = useState<RegisteredUser[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [loadingWithdrawals, setLoadingWithdrawals] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [verifyingFromNotifId, setVerifyingFromNotifId] = useState<string | null>(null);
  const [updatingWithdrawalId, setUpdatingWithdrawalId] = useState<string | null>(null);
  const [updatingJobPaymentId, setUpdatingJobPaymentId] = useState<string | null>(null);
  const [updatingJobStatusId, setUpdatingJobStatusId] = useState<string | null>(null);
  const [updatingApplicationId, setUpdatingApplicationId] = useState<string | null>(null);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editBudget, setEditBudget] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editUrgent, setEditUrgent] = useState(false);
  const [savingJobId, setSavingJobId] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [deletingApplicationId, setDeletingApplicationId] = useState<string | null>(null);
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState<"semua" | "aktif" | "ditutup">("semua");
  const [applicationSearch, setApplicationSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"semua" | "worker" | "employer" | "admin">("semua");
  const [applicationStatusFilter, setApplicationStatusFilter] = useState<"semua" | "baru" | "dihubungi" | "selesai">(
    "semua",
  );
  const [selectedOwnerId, setSelectedOwnerId] = useState<"semua" | string>("semua");

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  useEffect(() => {
    const checkAdmin = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        navigate("/login");
        return;
      }

      const metadata = session.user.user_metadata as
        | { role?: string; isAdmin?: boolean; picName?: string; companyName?: string }
        | undefined;
      const isAdmin = metadata?.role === "admin" || metadata?.isAdmin === true;

      if (!isAdmin) {
        navigate("/");
        return;
      }

      setAdminEmail(session.user.email ?? null);
      const nameFromMetadata = metadata?.picName || metadata?.companyName;
      setAdminName((nameFromMetadata as string | undefined) ?? null);

      setCheckingAuth(false);
    };

    checkAdmin();
  }, [navigate]);

  useEffect(() => {
    if (checkingAuth) return;

    const fetchJobs = async () => {
      setLoadingJobs(true);

      const { data, error } = await supabase
        .from("jobs_mitra")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setJobs(data as AdminJob[]);
      }

      setLoadingJobs(false);
    };

    const fetchApplications = async () => {
      setLoadingApplications(true);

      const { data, error } = await supabase
        .from("applications")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setApplications(data as AdminApplication[]);
      }

      setLoadingApplications(false);
    };

    const fetchWithdrawals = async () => {
      setLoadingWithdrawals(true);
      const { data, error } = await supabase
        .from("withdrawals")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && data) setWithdrawals(data);
      setLoadingWithdrawals(false);
    };

    const fetchNotifications = async () => {
      const { data } = await supabase
        .from("admin_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);
      if (data) setNotifications(data);
    };

    const fetchUsers = async () => {
      setLoadingUsers(true);
      
      const { data: jobsData } = await supabase.from("jobs_mitra").select("owner_id");
      const { data: appsData } = await supabase.from("applications").select("job_owner_id, applicant_name, applicant_phone");
      
      const ownerIds = new Set<string>();
      jobsData?.forEach(j => ownerIds.add(j.owner_id));
      appsData?.forEach(a => {
        if (a.job_owner_id) ownerIds.add(a.job_owner_id);
      });

      const { data: appsDetailData } = await supabase
        .from("applications")
        .select("applicant_name, applicant_phone, status, created_at")
        .order("created_at", { ascending: false });

      const workerMap = new Map<string, { name: string; phone: string; is_banned: boolean; banned_until: string | null }>();
      appsDetailData?.forEach(app => {
        if (!workerMap.has(app.applicant_phone)) {
          let isBanned = false;
          let bannedUntil = null;

          if (app.status === 'gagal') {
            const failDate = new Date(app.created_at);
            const banEndDate = new Date(failDate);
            banEndDate.setDate(failDate.getDate() + 7);
            if (new Date() < banEndDate) {
              isBanned = true;
              bannedUntil = banEndDate.toISOString();
            }
          }

          workerMap.set(app.applicant_phone, { 
            name: app.applicant_name, 
            phone: app.applicant_phone,
            is_banned: isBanned,
            banned_until: bannedUntil
          });
        }
      });

      const discoveredEmployers: RegisteredUser[] = Array.from(ownerIds).map(id => ({
        id,
        email: "ID: " + id.slice(0, 8), 
        full_name: "Pemberi Kerja",
        phone: "-",
        role: "employer",
        is_worker: false,
        is_employer: true,
        created_at: new Date().toISOString(),
        last_sign_in: null
      }));

      const discoveredWorkers: RegisteredUser[] = Array.from(workerMap.values()).map((worker, index) => ({
        id: "worker-" + index,
        email: worker.phone, 
        full_name: worker.name,
        phone: worker.phone,
        role: "worker",
        is_worker: true,
        is_employer: false,
        created_at: new Date().toISOString(),
        last_sign_in: null,
        is_banned: worker.is_banned,
        banned_until: worker.banned_until
      }));

      setUsers([...discoveredEmployers, ...discoveredWorkers]);
      setLoadingUsers(false);
    };

    fetchJobs();
    fetchApplications();
    fetchWithdrawals();
    fetchNotifications();
    fetchUsers();

    // Setup Realtime untuk Notifikasi
    const channel = supabase
      .channel("admin_notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_notifications" },
        (payload) => {
          setNotifications((prev) => [payload.new as AdminNotification, ...prev].slice(0, 10));
          toast({
            title: "🔔 Notifikasi Baru",
            description: (payload.new as AdminNotification).message,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [checkingAuth]);

  const handleUpdateWithdrawalStatus = async (id: string, status: string) => {
    setUpdatingWithdrawalId(id);
    const { error } = await supabase.from("withdrawals").update({ status }).eq("id", id);
    setUpdatingWithdrawalId(null);

    if (error) {
      toast({
        title: "Gagal memperbarui status",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setWithdrawals((prev) => prev.map((w) => (w.id === id ? { ...w, status } : w)));
    
    // Tandai notifikasi terkait sebagai terbaca jika ada
    await supabase.from("admin_notifications")
      .update({ is_read: true })
      .eq("type", "withdrawal_request")
      .eq("is_read", false);

    toast({
      title: "Status penarikan diperbarui",
      description: `Status penarikan telah diubah menjadi ${status}.`,
    });
  };

  const handleVerifyJobPayment = async (jobId: string) => {
    setUpdatingJobPaymentId(jobId);
    const { error } = await supabase
      .from("jobs_mitra")
      .update({ payment_status: "paid", status: "aktif" })
      .eq("id", jobId);
    setUpdatingJobPaymentId(null);

    if (error) {
      toast({
        title: "Gagal verifikasi pembayaran",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, payment_status: "paid", status: "aktif" } : j)));
    
    // Tandai notifikasi terkait sebagai terbaca
    await supabase.from("admin_notifications")
      .update({ is_read: true })
      .eq("type", "new_job_payment")
      .eq("is_read", false);

    toast({
      title: "Pembayaran terverifikasi",
      description: "Lowongan kini aktif dan dapat dilihat oleh pekerja di web.",
    });
  };

  const totalJobs = jobs.length;
  const activeJobs = jobs.filter((job) => job.status !== "ditutup" && job.payment_status === "paid").length;
  const pendingPaymentJobs = jobs.filter((job) => job.payment_status !== "paid").length;
  const totalViews = jobs.reduce((sum, job) => sum + (job.viewer_count ?? 0), 0);
  const totalApplicants = jobs.reduce((sum, job) => sum + (job.applicant_count ?? 0), 0);
  const totalApplicationsRows = applications.length;
  const completedWorkToPayout = applications.filter((app) => app.status === "selesai").length;

  const nowTs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const recentNotifications = notifications.filter((n) => {
    const t = new Date((n as any).created_at).getTime();
    return Number.isFinite(t) ? nowTs - t <= oneDayMs : true;
  });

  const mitraSummaryMap: Record<string, AdminMitraSummary> = {};

  jobs.forEach((job) => {
    if (!mitraSummaryMap[job.owner_id]) {
      mitraSummaryMap[job.owner_id] = {
        owner_id: job.owner_id,
        total_jobs: 0,
        active_jobs: 0,
        total_views: 0,
        total_applicants: 0,
      };
    }

    const summary = mitraSummaryMap[job.owner_id];
    summary.total_jobs += 1;
    if (job.status !== "ditutup") {
      summary.active_jobs += 1;
    }
    summary.total_views += job.viewer_count ?? 0;
    summary.total_applicants += job.applicant_count ?? 0;
  });

  const mitraSummaries = Object.values(mitraSummaryMap).sort((a, b) => b.total_jobs - a.total_jobs);

  const filteredJobs = jobs.filter((job) => {
    try {
      if (job.status === "ditutup" && job.created_at) {
        const created = new Date(job.created_at as any).getTime();
        const now = Date.now();
        const oneDay = 24 * 60 * 60 * 1000;
        if (Number.isFinite(created) && now - created > oneDay) {
          return false;
        }
      }
    } catch {
      // abaikan parsing error
    }
    const ownerMatch = selectedOwnerId === "semua" ? true : job.owner_id === selectedOwnerId;
    const statusMatch =
      jobStatusFilter === "semua"
        ? true
        : jobStatusFilter === "aktif"
          ? job.status !== "ditutup"
          : job.status === "ditutup";

    const search = jobSearch.trim().toLowerCase();
    if (!search) {
      return statusMatch && ownerMatch;
    }

    const titleMatch = job.title.toLowerCase().includes(search);
    const locationMatch = (job.location || "").toLowerCase().includes(search);
    const categoryMatch = (job.category || "").toLowerCase().includes(search);

    return statusMatch && ownerMatch && (titleMatch || locationMatch || categoryMatch);
  });

  const filteredApplications = applications.filter((application) => {
    const ownerMatch =
      selectedOwnerId === "semua" ? true : application.job_owner_id === selectedOwnerId;
    const statusMatch =
      applicationStatusFilter === "semua" ? true : application.status === applicationStatusFilter;

    const search = applicationSearch.trim().toLowerCase();
    if (!search) {
      return statusMatch && ownerMatch;
    }

    const nameMatch = application.applicant_name.toLowerCase().includes(search);
    const phoneMatch = application.applicant_phone.toLowerCase().includes(search);
    const jobMatch = application.job_title.toLowerCase().includes(search);

    return statusMatch && ownerMatch && (nameMatch || phoneMatch || jobMatch);
  });

  const filteredUsers = users.filter((user) => {
    const search = userSearch.trim().toLowerCase();
    const roleMatch = userRoleFilter === "semua" ? true : user.role === userRoleFilter;

    if (!search) {
      return roleMatch;
    }

    const emailMatch = user.email.toLowerCase().includes(search);
    const nameMatch = (user.full_name || "").toLowerCase().includes(search);
    const phoneMatch = (user.phone || "").toLowerCase().includes(search);
    const idMatch = user.id.toLowerCase().includes(search);

    return roleMatch && (emailMatch || nameMatch || phoneMatch || idMatch);
  });

  const handleUpdateJobStatus = async (job: AdminJob, status: string) => {
    setUpdatingJobStatusId(job.id);

    const { data, error } = await supabase
      .from("jobs_mitra")
      .update({ status })
      .eq("id", job.id)
      .select("*")
      .single();

    setUpdatingJobStatusId(null);

    if (error || !data) {
      toast({
        title: "Gagal mengubah status lowongan",
        description: error?.message ?? "Terjadi kesalahan saat mengubah status.",
        variant: "destructive",
      });
      return;
    }

    setJobs((prev) => prev.map((item) => (item.id === job.id ? (data as AdminJob) : item)));
    toast({
      title: "Status lowongan diperbarui",
      description: `Status lowongan "${job.title}" kini ${status}.`,
    });
  };

  const handleUpdateApplicationStatus = async (application: AdminApplication, status: string) => {
    setUpdatingApplicationId(application.id);

    const { data, error } = await supabase
      .from("applications")
      .update({ status })
      .eq("id", application.id)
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

    setApplications((prev) => prev.map((item) => (item.id === application.id ? (data as AdminApplication) : item)));
    toast({
      title: "Status pelamar diperbarui",
      description: `Status pelamar ${application.applicant_name} kini ${status}.`,
    });
  };

  const handleStartEditJob = (job: AdminJob) => {
    setEditingJobId(job.id);
    setEditTitle(job.title);
    setEditLocation(job.location || "");
    const budgetValue =
      (job.budget_max ?? null) !== null && (job.budget_max ?? null) !== 0
        ? job.budget_max
        : (job.budget_min ?? null) !== null && (job.budget_min ?? null) !== 0
          ? job.budget_min
          : null;
    setEditBudget(budgetValue !== null && budgetValue !== undefined ? String(budgetValue) : "");
    setEditDescription(job.description || "");
    setEditUrgent(Boolean(job.is_urgent));
  };

  const handleCancelEditJob = () => {
    setEditingJobId(null);
    setEditTitle("");
    setEditLocation("");
    setEditBudget("");
    setEditDescription("");
    setEditUrgent(false);
    setSavingJobId(null);
  };

  const handleSaveEditJob = async (job: AdminJob) => {
    if (!editTitle.trim()) {
      return;
    }

    setSavingJobId(job.id);

    const budgetNumber = editBudget ? Number.parseInt(editBudget, 10) : null;

    const { data, error } = await supabase
      .from("jobs_mitra")
      .update({
        title: editTitle.trim(),
        location: editLocation.trim() || null,
        budget_min: Number.isNaN(budgetNumber) ? job.budget_min : budgetNumber,
        budget_max: Number.isNaN(budgetNumber) ? job.budget_max : budgetNumber,
        description: editDescription.trim() || null,
        is_urgent: editUrgent,
        is_high_pay: budgetNumber !== null && !Number.isNaN(budgetNumber) && budgetNumber >= 750000,
      })
      .eq("id", job.id)
      .select("*")
      .single();

    setSavingJobId(null);

    if (error || !data) {
      toast({
        title: "Gagal menyimpan perubahan lowongan",
        description: error?.message ?? "Terjadi kesalahan saat menyimpan perubahan.",
        variant: "destructive",
      });
      return;
    }

    setJobs((prev) => prev.map((item) => (item.id === job.id ? (data as AdminJob) : item)));
    handleCancelEditJob();
    toast({
      title: "Lowongan diperbarui",
      description: `Perubahan untuk lowongan "${editTitle.trim()}" telah disimpan.`,
    });
  };

  const handleDeleteJob = async (job: AdminJob) => {
    if (!window.confirm("Yakin ingin menghapus lowongan ini dari sistem?")) {
      return;
    }

    setDeletingJobId(job.id);

    const { error } = await supabase.from("jobs_mitra").delete().eq("id", job.id);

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
    toast({
      title: "Lowongan dihapus",
      description: `Lowongan "${job.title}" telah dihapus dari sistem.`,
    });
  };

  const handleDeleteApplication = async (application: AdminApplication) => {
    if (!window.confirm("Yakin ingin menghapus data pelamar ini dari sistem?")) {
      return;
    }

    setDeletingApplicationId(application.id);

    const { error } = await supabase.from("applications").delete().eq("id", application.id);

    setDeletingApplicationId(null);

    if (error) {
      toast({
        title: "Gagal menghapus pelamar",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setApplications((prev) => prev.filter((item) => item.id !== application.id));
    toast({
      title: "Data pelamar dihapus",
      description: `Pelamar ${application.applicant_name} telah dihapus dari sistem.`,
    });
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm text-muted-foreground">Memeriksa akses admin...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <header className="border-b border-border bg-card/80 backdrop-blur">
        <div className="container flex items-center justify-between py-3">
          <Link to="/" className="text-lg font-extrabold tracking-tight text-primary">
            sayabantu<span className="text-accent">.com</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground ring-1 ring-border">
              Admin Panel
            </span>
            
            {/* Notifikasi Lonceng */}
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                className="relative h-8 w-8 rounded-full p-0"
                onClick={() => setShowNotifDropdown(!showNotifDropdown)}
              >
                <span className="text-lg">🔔</span>
                {recentNotifications.filter(n => !n.is_read).length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {recentNotifications.filter(n => !n.is_read).length}
                  </span>
                )}
              </Button>

              {showNotifDropdown && (
                <div className="absolute right-0 mt-2 w-72 origin-top-right rounded-xl border border-border bg-card shadow-xl ring-1 ring-black/5 focus:outline-none z-50">
                  <div className="p-3 border-b border-border">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Notifikasi Admin</p>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {recentNotifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-muted-foreground">Tidak ada notifikasi.</p>
                    ) : (
                      recentNotifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 border-b border-border last:border-0 hover:bg-muted/50 transition-colors ${!n.is_read ? 'bg-primary/5' : ''}`}
                        >
                          <p className={`text-[11px] leading-relaxed ${!n.is_read ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>
                            {n.message}
                          </p>
                          <p className="mt-1 text-[9px] text-muted-foreground">
                            {new Date(n.created_at).toLocaleString("id-ID")}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="p-2 bg-muted/30 text-center">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="w-full text-[10px] h-7"
                      onClick={async () => {
                        await supabase.from("admin_notifications").update({ is_read: true }).eq("is_read", false);
                        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
                      }}
                    >
                      Tandai semua terbaca
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {adminEmail && (
              <div className="hidden text-right text-[11px] text-muted-foreground sm:block">
                <p className="font-semibold text-foreground">{adminName || "Admin"}</p>
                <p className="text-[10px]">{adminEmail}</p>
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
          <p className="text-xs font-medium uppercase tracking-wide text-primary">Ringkasan sistem</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Admin sayabantu.com</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau semua lowongan dan pelamar di platform, tanpa batasan per mitra.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-6">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Total lowongan</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{totalJobs}</p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Lowongan aktif</p>
            <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{activeJobs}</p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border border-amber-500/50 bg-amber-500/5">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">Verifikasi Bayar</p>
            <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">{pendingPaymentJobs}</p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border border-sky-500/50 bg-sky-500/5">
            <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">Verifikasi Selesai</p>
            <p className="mt-2 text-2xl font-bold text-sky-600 dark:text-sky-400">{completedWorkToPayout}</p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Total pelamar</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{totalApplicants}</p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Total view</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{totalViews}</p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <p className="text-xs font-semibold text-muted-foreground">Mitra aktif</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{users.length}</p>
          </div>
        </div>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Bukti Pembayaran Masuk</p>
                <p className="mt-1 text-sm text-muted-foreground">Verifikasi bukti bayar untuk mengaktifkan lowongan.</p>
              </div>
            </div>
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              {recentNotifications.filter(n => n.type === "payment_proof_submitted").length === 0 && (
                <p className="text-xs text-muted-foreground">Belum ada bukti pembayaran yang masuk.</p>
              )}
              {recentNotifications
                .filter(n => n.type === "payment_proof_submitted")
                .map((n) => {
                  const match = n.message.match(/JOB_ID:([a-zA-Z0-9-]+)/);
                  const jobId = match ? match[1] : null;
                  const nameMatch = n.message.match(/Bukti pembayaran dari (.+?) untuk/);
                  const submitter = n.submitted_by ?? (nameMatch ? nameMatch[1] : null);
                  return (
                    <div key={n.id} className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                          <p className={`text-[11px] ${!n.is_read ? "font-semibold" : ""}`}>{n.message}</p>
                          <div className="flex items-center gap-2">
                            {n.link_to && (
                              <a
                                href={n.link_to}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/20"
                              >
                                Lihat Bukti
                              </a>
                            )}
                            {submitter && (
                              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium ring-1 ring-border">
                                Pengirim: {submitter}
                              </span>
                            )}
                            {jobId && (
                              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono text-muted-foreground ring-1 ring-border">
                                Job: {jobId}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {jobId && (() => {
                            const job = jobs.find(j => j.id === jobId);
                            const isPaid = job?.payment_status === "paid";
                            return (
                              <Button
                                size="sm"
                                className="h-7 bg-amber-600 px-2 text-[9px] text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={verifyingFromNotifId === n.id || isPaid}
                                onClick={async () => {
                                  if (!jobId || isPaid) return;
                                  setVerifyingFromNotifId(n.id);
                                  await handleVerifyJobPayment(jobId);
                                  await supabase.from("admin_notifications").update({ is_read: true }).eq("id", n.id);
                                  setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, is_read: true } : x));
                                  setVerifyingFromNotifId(null);
                                }}
                              >
                                {verifyingFromNotifId === n.id
                                  ? "Memverifikasi..."
                                  : isPaid
                                    ? "Sudah Diverifikasi"
                                    : "Verifikasi Bayar"}
                              </Button>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Daftar Pengguna Aktif</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Daftar akun yang terdeteksi aktif melakukan aktivitas (memasang lowongan/melamar) di sistem.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 gap-2">
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari berdasarkan ID, Nama, atau Email"
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as any)}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="semua">Semua Peran</option>
                  <option value="employer">Pemberi Kerja</option>
                  <option value="worker">Mitra Pekerja</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              {loadingUsers ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
                  <p className="text-xs text-muted-foreground">Memuat data pengguna...</p>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 border border-dashed border-border rounded-xl">
                  <p className="text-xs text-muted-foreground">Tidak ada pengguna yang ditemukan.</p>
                </div>
              ) : (
                <div className="inline-block min-w-full align-middle">
                  <div className="overflow-hidden rounded-xl border border-border">
                    <table className="w-full min-w-[600px] text-left text-xs text-foreground">
                      <thead className="bg-muted/50 border-b border-border text-[11px] uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="py-3 px-4 font-semibold">User ID</th>
                          <th className="py-3 px-4 font-semibold">Email / Nama</th>
                          <th className="py-3 px-4 font-semibold">Peran & Status</th>
                          <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {filteredUsers.map((user) => (
                          <tr key={user.id} className="hover:bg-muted/30 transition-colors">
                            <td className="py-4 px-4 font-mono text-[10px] text-muted-foreground">
                              {user.id}
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex flex-col gap-0.5">
                                <p className="font-bold text-foreground">{user.email}</p>
                                <p className="text-[10px] text-muted-foreground">{user.full_name || "-"}</p>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex flex-wrap gap-1.5">
                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                                  user.role === 'employer' 
                                    ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 ring-sky-500/30' 
                                    : user.role === 'worker'
                                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/30'
                                      : 'bg-slate-500/10 text-slate-600 dark:text-slate-400 ring-slate-500/30'
                                }`}>
                                  {user.role === 'employer' ? 'Pemberi Kerja' : user.role === 'worker' ? 'Mitra Pekerja' : 'Admin'}
                                </span>
                                {user.is_banned && (
                                  <span className="inline-flex items-center rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/30">
                                    BANNED
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-4 text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                className={`h-8 text-[10px] border-border hover:bg-muted ${selectedOwnerId === user.id ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-background text-foreground'}`}
                                onClick={() => setSelectedOwnerId(user.id)}
                              >
                                {selectedOwnerId === user.id ? 'Terfilter' : 'Lihat Aktivitas'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Semua lowongan</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Daftar seluruh lowongan dari semua mitra. Bisa ubah status aktif/ditutup.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 gap-2">
                <input
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Cari lowongan berdasarkan judul"
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={jobStatusFilter}
                  onChange={(e) => setJobStatusFilter(e.target.value as any)}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="semua">Semua Status</option>
                  <option value="aktif">Hanya Aktif</option>
                  <option value="ditutup">Hanya Ditutup</option>
                </select>
                {selectedOwnerId !== "semua" && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-8 text-[10px] text-rose-500 hover:bg-rose-500/10 hover:text-rose-400"
                    onClick={() => setSelectedOwnerId("semua")}
                  >
                    Reset Filter User ✕
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {loadingJobs && <p className="text-xs text-muted-foreground">Memuat semua lowongan...</p>}

              {!loadingJobs && filteredJobs.length === 0 && (
                <p className="text-xs text-muted-foreground">Belum ada lowongan terdaftar di sistem.</p>
              )}

              {!loadingJobs &&
                filteredJobs.length > 0 &&
                filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        {editingJobId === job.id ? (
                          <div className="space-y-2">
                            <input
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Judul lowongan"
                              className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            />
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                value={editLocation}
                                onChange={(e) => setEditLocation(e.target.value)}
                                placeholder="Lokasi"
                                className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              />
                              <input
                                value={editBudget}
                                onChange={(e) => setEditBudget(e.target.value)}
                                placeholder="Budget (angka)"
                                className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              />
                            </div>
                            <textarea
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              rows={3}
                              placeholder="Deskripsi singkat"
                              className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            />
                            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                              <input
                                type="checkbox"
                                checked={editUrgent}
                                onChange={(e) => setEditUrgent(e.target.checked)}
                                className="h-3 w-3 rounded border border-border bg-background text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                              />
                              Tandai urgent
                            </label>
                            <p className="text-[10px] text-muted-foreground">
                              Owner ID: <span className="font-mono">{job.owner_id}</span>
                            </p>
                          </div>
                        ) : (
                          <>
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
                                  ? `Rp ${budgetValue.toLocaleString("id-ID")}`
                                  : "Budget belum diisi";
                              })()}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {job.viewer_count ?? 0} kali dilihat • {job.applicant_count ?? 0} pelamar • owner:{" "}
                              <span className="font-mono text-[10px]">{job.owner_id}</span>
                            </p>
                            {job.description && (
                              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground line-clamp-3">
                                {job.description}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {job.is_urgent && (
                          <span className="inline-flex items-center rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/40">
                            Urgent
                          </span>
                        )}
                        {job.is_high_pay && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/40">
                            Bayaran tinggi
                          </span>
                        )}
                        <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/40">
                          {job.status || "aktif"}
                        </span>
                        {job.payment_status !== "paid" && (
                          <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/40">
                            Menunggu Bayar
                          </span>
                        )}
                        <div className="mt-1 flex gap-1">
                          {job.payment_status !== "paid" && (
                            <Button
                              size="sm"
                              disabled={updatingJobPaymentId === job.id}
                              className="h-7 bg-amber-600 px-2 text-[9px] text-white hover:bg-amber-700"
                              onClick={() => handleVerifyJobPayment(job.id)}
                            >
                              Konfirmasi Bayar
                            </Button>
                          )}
                          <select
                            value={job.status || "aktif"}
                            onChange={(e) => handleUpdateJobStatus(job, e.target.value)}
                            disabled={updatingJobStatusId === job.id || deletingJobId === job.id || savingJobId === job.id}
                            className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <option value="aktif">Status: Aktif</option>
                            <option value="ditutup">Status: Ditutup</option>
                          </select>
                        </div>
                        <div className="mt-1 flex gap-2">
                          {editingJobId === job.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSaveEditJob(job)}
                                disabled={savingJobId === job.id || deletingJobId === job.id}
                                className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {savingJobId === job.id ? "Menyimpan..." : "Simpan"}
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEditJob}
                                disabled={savingJobId === job.id || deletingJobId === job.id}
                                className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Batal
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEditJob(job)}
                                disabled={deletingJobId === job.id}
                                className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteJob(job)}
                                disabled={deletingJobId === job.id || savingJobId === job.id}
                                className="rounded-md border border-rose-500/70 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {deletingJobId === job.id ? "Menghapus..." : "Hapus"}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Semua pelamar</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Daftar pelamar sepanjang waktu, lintas semua lowongan dan mitra.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 gap-2">
                <input
                  value={applicationSearch}
                  onChange={(e) => setApplicationSearch(e.target.value)}
                  placeholder="Cari pelamar berdasarkan nama, nomor, atau judul lowongan"
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                <p className="text-xs text-muted-foreground">Belum ada pelamar yang masuk ke sistem.</p>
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
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Minat pada: <span className="font-semibold text-foreground">{application.job_title}</span>
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          Owner ID: <span className="font-mono">{application.job_owner_id}</span>
                        </p>
                        {application.note && (
                          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground line-clamp-3">
                            "{application.note}"
                          </p>
                        )}
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${
                        application.status === 'selesai' 
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/30'
                          : 'bg-muted text-foreground ring-border'
                      }`}>
                        {application.status === 'selesai' ? 'Menunggu Payout' : (application.status || "baru")}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex gap-2">
                        {application.status === 'selesai' && (
                          <Button
                            size="sm"
                            className="h-7 bg-sky-600 px-2 text-[9px] text-white hover:bg-sky-700"
                            onClick={() => handleUpdateApplicationStatus(application, "payout_done")}
                            disabled={updatingApplicationId === application.id}
                          >
                            Konfirmasi Sudah Transfer ke Pekerja
                          </Button>
                        )}
                        <select
                          value={application.status || "baru"}
                          onChange={(e) => handleUpdateApplicationStatus(application, e.target.value)}
                          disabled={updatingApplicationId === application.id || deletingApplicationId === application.id}
                          className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <option value="baru">Baru</option>
                          <option value="dihubungi">Dihubungi</option>
                          <option value="selesai">Selesai (Menunggu Payout)</option>
                          <option value="payout_done">Payout Berhasil</option>
                          <option value="gagal">Gagal/Sanksi</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteApplication(application)}
                        disabled={deletingApplicationId === application.id}
                        className="w-full rounded-md border border-rose-500/70 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                      >
                        {deletingApplicationId === application.id ? "Menghapus..." : "Hapus pelamar"}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">Permintaan Penarikan Saldo</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Daftar permintaan pencairan uang dari mitra.
              </p>
            </div>

            <div className="mt-4 space-y-3 border-t border-border pt-4">
              {loadingWithdrawals && (
                <p className="text-xs text-muted-foreground">Memuat permintaan penarikan...</p>
              )}

              {!loadingWithdrawals && withdrawals.length === 0 && (
                <p className="text-xs text-muted-foreground">Tidak ada permintaan penarikan.</p>
              )}

              {!loadingWithdrawals &&
                withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-foreground"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold text-lg">Rp {w.amount.toLocaleString("id-ID")}</p>
                        <p className="text-sm font-semibold">{w.worker_name}</p>
                        <p className="text-xs text-muted-foreground">{w.worker_phone}</p>
                        <div className="mt-2 rounded-lg bg-background p-2 ring-1 ring-border">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground">Tujuan Transfer</p>
                          <p className="text-xs font-mono">{w.bank_name} - {w.account_number}</p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <span
                          className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-[10px] font-bold ring-1 ring-inset ${
                            w.status === "success"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/30"
                              : w.status === "rejected"
                              ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-rose-500/30"
                              : "bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/30"
                          }`}
                        >
                          {w.status === "success" ? "Sudah Ditransfer" : w.status === "rejected" ? "Ditolak" : "Pending (Belum Transfer)"}
                        </span>
                        
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={updatingWithdrawalId === w.id || w.status === "success"}
                            className="h-8 bg-emerald-600 text-[10px] text-white hover:bg-emerald-700"
                            onClick={() => handleUpdateWithdrawalStatus(w.id, "success")}
                          >
                            Konfirmasi Transfer
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updatingWithdrawalId === w.id || w.status === "success"}
                            className="h-8 border-rose-500 text-[10px] text-rose-600 hover:bg-rose-500/10"
                            onClick={() => handleUpdateWithdrawalStatus(w.id, "rejected")}
                          >
                            Tolak
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Mitra aktif</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ringkasan mitra yang memiliki lowongan di sistem, beserta performanya.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground">
                Klik salah satu baris untuk memfilter lowongan dan pelamar di atas berdasarkan mitra.
              </p>
              {selectedOwnerId !== "semua" && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 text-[10px] text-rose-500 hover:bg-rose-500/10 hover:text-rose-400"
                  onClick={() => setSelectedOwnerId("semua")}
                >
                  Reset Filter User ✕
                </Button>
              )}
            </div>
            
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs text-foreground">
                <thead className="border-b border-border text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-3 font-medium">Owner ID</th>
                    <th className="pb-2 px-3 font-medium">Total Jobs</th>
                    <th className="pb-2 px-3 font-medium">Active Jobs</th>
                    <th className="pb-2 px-3 font-medium">Views</th>
                    <th className="pb-2 px-3 font-medium">Applicants</th>
                    <th className="pb-2 pl-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {mitraSummaries.map((summary) => (
                    <tr 
                      key={summary.owner_id} 
                      className={`border-b border-border hover:bg-muted/30 transition cursor-pointer ${selectedOwnerId === summary.owner_id ? 'bg-primary/5' : ''}`}
                      onClick={() => setSelectedOwnerId(summary.owner_id)}
                    >
                      <td className="py-3 pr-3 font-mono text-[10px] text-muted-foreground">
                        {summary.owner_id}
                      </td>
                      <td className="py-3 px-3 font-medium">{summary.total_jobs}</td>
                      <td className="py-3 px-3">
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/30">
                          {summary.active_jobs}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">{summary.total_views.toLocaleString()}</td>
                      <td className="py-3 px-3 text-muted-foreground">{summary.total_applicants.toLocaleString()}</td>
                      <td className="py-3 pl-3 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-7 text-[10px] text-primary"
                        >
                          Filter View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminPanel;
