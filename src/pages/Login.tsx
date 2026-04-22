import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabaseClient";

const loginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
  remember: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: true,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setLoading(true);
    const { email, password } = values;

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setLoading(false);
      toast({
        title: "Login gagal",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    
    const metadata = session?.user.user_metadata as
      | {
          role?: string;
          isAdmin?: boolean;
          isWorker?: boolean;
          isEmployer?: boolean;
        }
      | undefined;
    const role = metadata?.role;
    const isAdmin = role === "admin" || metadata?.isAdmin === true;
    const isWorker = metadata?.isWorker === true || role === "worker";
    const isEmployer = metadata?.isEmployer === true || role === "employer";

    setLoading(false);

    const searchParams = new URLSearchParams(location.search);
    const redirect = searchParams.get("redirect");
    const mode = searchParams.get("mode");
    const isWorkerMode = mode === "worker";
    const isEmployerMode = mode === "employer";

    // 1. Jika Admin, izinkan masuk dari mana saja (Worker Mode maupun Employer Mode)
    if (isAdmin) {
      toast({
        title: "Login Admin Berhasil",
        description: "Selamat datang kembali, Admin sayabantu.com",
      });
      navigate("/admin");
      return;
    }

    // 2. Jika di Halaman Login Pekerja (mode=worker), tapi akunnya BUKAN Pekerja
    if (isWorkerMode && !isWorker) {
      await supabase.auth.signOut();
      toast({
        title: "Akses Ditolak",
        description: "Akun Anda bukan akun Mitra Pekerja. Silakan login di halaman Pemberi Kerja.",
        variant: "destructive",
      });
      return;
    }

    // 3. Jika di Halaman Login Pemberi Kerja (mode=employer), tapi akunnya BUKAN Pemberi Kerja
    if (isEmployerMode && !isEmployer) {
      await supabase.auth.signOut();
      toast({
        title: "Akses Ditolak",
        description: "Akun Anda bukan akun Pemberi Kerja. Silakan login di halaman Mitra Pekerja.",
        variant: "destructive",
      });
      return;
    }

    // Jika sampai di sini, berarti role cocok dengan halaman login yang dipilih
    toast({
      title: "Login berhasil",
      description: `Selamat datang kembali sebagai ${isWorker ? 'Mitra Pekerja' : 'Pemberi Kerja'}.`,
    });

    if (isWorkerMode) {
      navigate(redirect || "/dashboard-pekerja");
    } else if (isEmployerMode) {
      navigate("/dashboard-mitra");
    } else {
      // Default jika tidak ada mode di URL (login umum)
      if (isWorker) navigate(redirect || "/dashboard-pekerja");
      else if (isEmployer) navigate("/dashboard-mitra");
      else navigate("/");
    }
  };

  const searchParams = new URLSearchParams(location.search);
  const mode = searchParams.get("mode");
  const isWorkerMode = mode === "worker";
  const isEmployerMode = mode === "employer";

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <div className="container flex min-h-screen items-center justify-center py-10">
        <div className="grid w-full max-w-5xl grid-cols-1 gap-10 rounded-3xl border border-border bg-card p-6 shadow-xl shadow-black/5 backdrop-blur-xl md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:p-10">
          <div className="flex flex-col justify-between gap-10">
            <header className="flex items-center justify-between">
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-primary">
                  sayabantu<span className="text-accent">.com</span>
                </span>
              </Link>
              <div className="flex flex-col items-end gap-1 text-right">
                <Link
                  to="/login?mode=worker"
                  className={`text-xs font-semibold underline-offset-4 hover:text-primary hover:underline ${
                    isWorkerMode ? "text-accent" : "text-muted-foreground"
                  }`}
                >
                  Login mitra
                </Link>
                <Link
                  to="/login?mode=employer"
                  className={`text-[11px] font-medium underline-offset-4 hover:text-primary hover:underline ${
                    isEmployerMode ? "text-sky-500" : "text-muted-foreground"
                  }`}
                >
                  Login pemberi kerja
                </Link>
                <ThemeToggle />
              </div>
            </header>

            <div className="space-y-4">
              <p className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent ring-1 ring-inset ring-accent/40">
              {isWorkerMode
                ? "Login untuk melanjutkan sebagai mitra"
                : isEmployerMode
                  ? "Login untuk melanjutkan sebagai pemberi kerja"
                  : "Login akun mitra dan pemberi kerja dalam satu tempat"}
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {isWorkerMode ? "Login mitra" : isEmployerMode ? "Login pemberi kerja" : "Login akun"}
                <span className="block text-lg font-normal text-muted-foreground">
                  {isWorkerMode
                    ? "Masuk untuk melihat riwayat lamaran dan ambil pekerjaan baru."
                    : isEmployerMode
                      ? "Masuk untuk mengelola lowongan dan memantau pelamar."
                      : "Masuk sebagai mitra untuk ambil pekerjaan, atau pemberi kerja untuk kelola lowongan."}
                </span>
              </h1>

              <ul className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Rekrut kandidat terverifikasi dengan cepat
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-500" />
                  Pantau status lamaran secara real-time
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-purple-500" />
                  Kelola banyak lowongan dalam satu dashboard
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Dapatkan insight kualitas kandidat
                </li>
              </ul>
            </div>

            <p className="text-xs text-muted-foreground">
              Dengan login, Anda menyetujui{" "}
              <span className="cursor-pointer text-foreground underline-offset-2 hover:underline">
                syarat & ketentuan
              </span>{" "}
              serta{" "}
              <span className="cursor-pointer text-foreground underline-offset-2 hover:underline">
                kebijakan privasi
              </span>{" "}
              kami.
            </p>
          </div>

          <div className="flex items-center">
            <div className="w-full rounded-2xl bg-muted/30 p-6 shadow-lg shadow-black/5 ring-1 ring-border sm:p-8">
              <Link
                to="/"
                className="mb-4 inline-flex items-center text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <span className="mr-1">←</span>
                Kembali ke beranda
              </Link>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                    Email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="nama@perusahaan.co.id"
                    autoComplete="email"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("email")}
                  />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("password")}
                  />
                  {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
                </div>

                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <label className="inline-flex items-center gap-2">
                    <Checkbox
                      className="h-3.5 w-3.5 border-border data-[state=checked]:border-accent data-[state=checked]:bg-accent"
                      defaultChecked
                      {...register("remember")}
                    />
                    <span>Ingat saya</span>
                  </label>
                  <button
                    type="button"
                    className="text-xs font-medium text-sky-600 underline-offset-2 hover:text-sky-500 hover:underline"
                  >
                    Lupa password?
                  </button>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-accent to-sky-500 px-4 py-2.5 text-sm font-semibold text-accent-foreground shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:via-emerald-400 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-[2px] border-accent-foreground border-t-transparent" />
                      Sedang memproses...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      Masuk sebagai mitra
                      <span className="transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Belum punya akun?{" "}
                  {isWorkerMode ? (
                    <Link
                      to="/daftar-pekerja"
                      className="font-semibold text-accent underline-offset-2 hover:text-accent/80 hover:underline"
                    >
                      Daftar mitra
                    </Link>
                  ) : isEmployerMode ? (
                    <Link
                      to="/daftar-mitra"
                      className="font-semibold text-accent underline-offset-2 hover:text-accent/80 hover:underline"
                    >
                      Daftar pemberi kerja
                    </Link>
                  ) : (
                    <>
                      <Link
                        to="/daftar-pekerja"
                        className="font-semibold text-accent underline-offset-2 hover:text-accent/80 hover:underline"
                      >
                        Daftar mitra
                      </Link>
                      {" atau "}
                      <Link
                        to="/daftar-mitra"
                        className="font-semibold text-sky-600 underline-offset-2 hover:text-sky-500 hover:underline"
                      >
                        daftar pemberi kerja
                      </Link>
                    </>
                  )}
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

