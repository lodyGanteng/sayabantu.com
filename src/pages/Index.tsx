import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import HeroSection from "@/components/HeroSection";
import SearchFilter from "@/components/SearchFilter";
import JobCard from "@/components/JobCard";
import LockedModal from "@/components/LockedModal";
import WhyJoinSection from "@/components/WhyJoinSection";
import { type Job } from "@/data/jobs";
import { supabase } from "@/lib/supabaseClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const Index = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [selectedLocation, setSelectedLocation] = useState("Semua Lokasi");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [canApply, setCanApply] = useState(false);
  const [currentRole, setCurrentRole] = useState<"worker" | "employer" | "admin" | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [isBanned, setIsBanned] = useState(false);
  const [bannedUntil, setBannedUntil] = useState<string | null>(null);

  useEffect(() => {
    const fetchJobs = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from("jobs_mitra")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        const activeRows = data.filter((row: any) => row.payment_status === "paid" && (!row.status || row.status === "aktif"));

        const mapped: Job[] = activeRows.map((row: any) => ({
          id: row.id,
          title: row.title,
          category: row.category || "Lainnya",
          location: row.location || "Semua Lokasi",
          budgetMin: row.budget_min ?? 0,
          budgetMax: row.budget_max ?? 0,
          isUrgent: row.is_urgent ?? false,
          isHighPay: row.is_high_pay ?? false,
          isNew: row.is_new ?? false,
          viewerCount: row.viewer_count ?? 0,
          applicantCount: row.applicant_count ?? 0,
          postedAt: row.created_at ?? "",
          description: row.description ?? "",
          urgentDeadline: row.urgent_deadline ?? undefined,
          duration: row.duration ?? undefined,
          paymentStatus: row.payment_status ?? "pending",
          ownerId: row.owner_id,
        }));

        setJobs(mapped);
      }

      setLoading(false);
    };

    fetchJobs();
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setCanApply(false);
        setCurrentRole(null);
        setCurrentUserName(null);
        setCurrentUserEmail(null);
        return;
      }

      const metadata = session.user.user_metadata as
        | {
            role?: string;
            isAdmin?: boolean;
            fullName?: string;
            companyName?: string;
            picName?: string;
            isWorker?: boolean;
            isEmployer?: boolean;
            phone?: string;
          }
        | undefined;
      const rawRole = metadata?.role;
      const isAdmin = rawRole === "admin" || metadata?.isAdmin === true;
      const isWorker = metadata?.isWorker === true || rawRole === "worker";
      const isEmployer = metadata?.isEmployer === true || rawRole === "employer";

      if (isAdmin) {
        setCanApply(false);
        setCurrentRole("admin");
        setCurrentUserEmail(session.user.email ?? null);
        setCurrentUserName(
          (metadata?.picName as string | undefined) ||
            (metadata?.companyName as string | undefined) ||
            "Admin",
        );
        return;
      }

      if (isWorker) {
        // Cek sanksi/ban
        const { data: penaltyData } = await supabase
          .from("applications")
          .select("created_at")
          .eq("applicant_phone", metadata?.phone || "")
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
            setCanApply(false);
          } else {
            setIsBanned(false);
            setBannedUntil(null);
            setCanApply(true);
          }
        } else {
          setIsBanned(false);
          setBannedUntil(null);
          setCanApply(true);
        }

        setCurrentRole("worker");
        setCurrentUserEmail(session.user.email ?? null);
        setCurrentUserName(
          (metadata?.fullName as string | undefined) || session.user.email || "Mitra",
        );
        const workerLoc = (metadata as any)?.workerLocation as string | undefined;
        
        if (workerLoc && selectedLocation === "Semua Lokasi") {
          setSelectedLocation(workerLoc);
        }
        return;
      }

      setCanApply(false);
      setCurrentRole("employer");
      setCurrentUserEmail(session.user.email ?? null);
      setCurrentUserName(
        (metadata?.companyName as string | undefined) ||
          (metadata?.picName as string | undefined) ||
          "Mitra",
      );
    };

    checkSession();
  }, []);

  const filteredJobs = useMemo(() => {
    const filtered = jobs.filter((job) => {
      if (searchQuery && !job.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (selectedCategory !== "Semua" && job.category !== selectedCategory) return false;
      if (selectedLocation !== "Semua Lokasi" && job.location !== selectedLocation) return false;
      if (urgentOnly && !job.isUrgent) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
      if (a.isHighPay !== b.isHighPay) return a.isHighPay ? -1 : 1;
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;

      const dateA = a.postedAt ? new Date(a.postedAt).getTime() : 0;
      const dateB = b.postedAt ? new Date(b.postedAt).getTime() : 0;
      return dateB - dateA;
    });
  }, [jobs, searchQuery, selectedCategory, selectedLocation, urgentOnly]);

  const handleViewDetail = (job: Job) => {
    if (!canApply) {
      toast({
        title: "Masuk sebagai mitra dulu",
        description: "Untuk ambil pekerjaan, silakan login atau daftar sebagai mitra.",
      });
      navigate("/login?redirect=/");
      return;
    }

    setSelectedJob(job);
    setModalOpen(true);

    setJobs((prev) =>
      prev.map((item) => (item.id === job.id ? { ...item, viewerCount: item.viewerCount + 1 } : item)),
    );

    void supabase
      .from("jobs_mitra")
      .update({ viewer_count: job.viewerCount + 1 })
      .eq("id", job.id);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCanApply(false);
    setCurrentRole(null);
    setCurrentUserEmail(null);
    setCurrentUserName(null);
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Topbar */}
      <header className="gradient-hero">
        <div className="container flex items-center justify-between py-3">
          <Link to="/" className="text-lg font-extrabold tracking-tight text-primary-foreground">
            sayabantu<span className="text-accent">.com</span>
          </Link>
          <div className="flex items-center gap-3">
            {!currentRole && (
              <>
                <Link
                  to="/login?mode=worker"
                  className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-primary-foreground/80 transition-colors hover:text-primary-foreground"
                >
                  Login mitra
                </Link>
                <Link
                  to="/login?mode=employer"
                  className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-primary-foreground/80 transition-colors hover:text-primary-foreground"
                >
                  Login pemberi kerja
                </Link>
                <Link
                  to="/daftar-pekerja"
                  className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-primary-foreground/80 transition-colors hover:text-primary-foreground"
                >
                  Daftar mitra
                </Link>
                <Link
                  to="/daftar-mitra"
                  className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-primary-foreground/80 transition-colors hover:text-primary-foreground"
                >
                  Daftar pemberi kerja
                </Link>
              </>
            )}

            {currentRole && (
              <>
                <div className="hidden text-right text-xs text-primary-foreground/90 sm:block">
                  <p className="font-semibold">
                    {currentUserName || "Mitra"}
                  </p>
                  <p className="text-[11px] text-primary-foreground/70">
                    {currentRole === "worker"
                      ? "Mitra"
                      : currentRole === "employer"
                        ? "Pemberi kerja"
                        : "Admin"}{" "}
                    • {currentUserEmail}
                  </p>
                </div>
                {currentRole === "worker" && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="hidden border-primary/40 bg-primary-foreground/10 text-xs text-primary-foreground hover:bg-primary-foreground/20 sm:inline-flex"
                  >
                    <Link to="/dashboard-pekerja">Dashboard pekerja</Link>
                  </Button>
                )}
                {currentRole === "employer" && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="hidden border-primary/40 bg-primary-foreground/10 text-xs text-primary-foreground hover:bg-primary-foreground/20 sm:inline-flex"
                  >
                    <Link to="/dashboard-mitra">Dashboard mitra</Link>
                  </Button>
                )}
                {currentRole === "admin" && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="hidden border-primary/40 bg-primary-foreground/10 text-xs text-primary-foreground hover:bg-primary-foreground/20 sm:inline-flex"
                  >
                    <Link to="/admin">Panel admin</Link>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="border-primary/40 bg-primary-foreground/10 text-xs text-primary-foreground hover:bg-primary-foreground/20"
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <HeroSection />
      <SearchFilter
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedLocation={selectedLocation}
        onLocationChange={setSelectedLocation}
        urgentOnly={urgentOnly}
        onUrgentChange={setUrgentOnly}
      />

      {/* Job List */}
      <section className="py-6">
        <div className="container">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">
              {loading ? "Memuat pekerjaan..." : `${filteredJobs.length} pekerjaan ditemukan`}
            </p>
            <span className="animate-pulse-slow inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Pekerjaan terus bertambah
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredJobs.map((job) => (
              <JobCard key={job.id} job={job} onViewDetail={handleViewDetail} />
            ))}
          </div>

          {!loading && filteredJobs.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-lg font-bold text-muted-foreground">Tidak ada pekerjaan ditemukan</p>
              <p className="mt-1 text-sm text-muted-foreground">Coba ubah filter pencarian Anda.</p>
            </div>
          )}
        </div>
      </section>

      <WhyJoinSection />

      <LockedModal
        job={selectedJob}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        isBanned={isBanned}
        bannedUntil={bannedUntil}
      />
    </div>
  );
};

export default Index;
