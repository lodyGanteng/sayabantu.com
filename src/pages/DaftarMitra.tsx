import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabaseClient";
import { ThemeToggle } from "@/components/theme-toggle";

const registerSchema = z
  .object({
    companyName: z.string().min(2, "Nama perusahaan minimal 2 karakter"),
    picName: z.string().min(2, "Nama PIC minimal 2 karakter"),
    email: z.string().email("Email tidak valid"),
    phone: z.string().min(8, "Nomor telepon tidak valid"),
    companySize: z.string().min(1, "Pilih ukuran perusahaan"),
    industry: z.string().min(2, "Masukkan industri perusahaan"),
    needsDescription: z.string().min(10, "Jelaskan kebutuhan tenaga kerja Anda"),
    password: z.string().min(6, "Password minimal 6 karakter"),
    confirmPassword: z.string().min(6, "Konfirmasi password minimal 6 karakter"),
    agree: z.boolean().refine((val) => val === true, {
      message: "Anda harus menyetujui syarat dan ketentuan",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password tidak sama",
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

const DaftarMitra = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      companyName: "",
      picName: "",
      email: "",
      phone: "",
      companySize: "",
      industry: "",
      needsDescription: "",
      password: "",
      confirmPassword: "",
      agree: false,
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setLoading(true);

    const { companyName, picName, email, phone, companySize, industry, needsDescription, password } = values;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: "employer",
          isEmployer: true,
          isWorker: false,
          companyName,
          picName,
          phone,
          companySize,
          industry,
          needsDescription,
        },
      },
    });

    if (error) {
      const message = error.message?.toLowerCase() ?? "";
      if (message.includes("already registered") || message.includes("exists")) {
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError || !signInData.user) {
          setLoading(false);
          toast({
            title: "Email sudah terdaftar",
            description:
              "Gunakan password yang sama dengan akun Anda atau pakai email lain untuk akun baru.",
            variant: "destructive",
          });
          return;
        }

        const currentMetadata = (signInData.user.user_metadata as Record<string, unknown>) || {};
        const updatedMetadata = {
          ...currentMetadata,
          role: currentMetadata.role ?? "employer",
          isEmployer: true,
          companyName,
          picName,
          phone,
          companySize,
          industry,
          needsDescription,
        };

        const { error: updateError } = await supabase.auth.updateUser({
          data: updatedMetadata,
        });

        setLoading(false);

        if (updateError) {
          toast({
            title: "Gagal mengupdate akun",
            description: updateError.message,
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Peran pemberi kerja diaktifkan",
          description: "Akun ini sekarang bisa digunakan untuk pasang lowongan.",
        });

        navigate("/dashboard-mitra");
        return;
      }

      setLoading(false);
      toast({
        title: "Pendaftaran gagal",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setLoading(false);

    toast({
      title: "Pendaftaran terkirim",
      description: "Silakan cek email Anda untuk konfirmasi akun mitra.",
    });

    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <div className="container flex min-h-screen items-center justify-center py-10 md:py-16">
        <div className="grid w-full max-w-6xl grid-cols-1 gap-10 rounded-3xl border border-border bg-card p-6 shadow-xl shadow-black/5 backdrop-blur-xl md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:p-10">
          <div className="flex flex-col justify-between gap-8">
            <header className="flex items-center justify-between">
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-primary">
                  sayabantu<span className="text-accent">.com</span>
                </span>
              </Link>
              <div className="flex items-center gap-3">
                <Link
                  to="/login?mode=employer"
                  className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Sudah jadi mitra? Login pemberi kerja
                </Link>
                <ThemeToggle />
              </div>
            </header>

            <div className="space-y-4">
              <p className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent ring-1 ring-inset ring-accent/40">
                Daftarkan perusahaan Anda dan mulai rekrut kandidat terbaik
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Daftar sebagai pemberi kerja
                <span className="block text-lg font-normal text-muted-foreground">
                  Ceritakan kebutuhan tenaga kerja Anda, kami bantu carikan kandidat yang tepat.
                </span>
              </h1>

              <div className="grid gap-4 text-sm text-muted-foreground sm:grid-cols-2">
                <div className="rounded-2xl bg-muted/30 p-4 ring-1 ring-border">
                  <p className="mb-1 text-xs font-semibold text-foreground">Jangkauan luas</p>
                  <p>Jangkau ribuan pencari kerja aktif di berbagai daerah.</p>
                </div>
                <div className="rounded-2xl bg-muted/30 p-4 ring-1 ring-border">
                  <p className="mb-1 text-xs font-semibold text-foreground">Proses efisien</p>
                  <p>Kelola banyak lowongan dan lamaran dalam satu dashboard.</p>
                </div>
                <div className="rounded-2xl bg-muted/30 p-4 ring-1 ring-border">
                  <p className="mb-1 text-xs font-semibold text-foreground">Kandidat terkurasi</p>
                  <p>Filter kandidat berdasarkan keahlian, lokasi, dan pengalaman.</p>
                </div>
                <div className="rounded-2xl bg-muted/30 p-4 ring-1 ring-border">
                  <p className="mb-1 text-xs font-semibold text-foreground">Dukungan tim</p>
                  <p>Tim kami siap membantu proses rekrutmen Anda.</p>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Data yang Anda kirimkan akan digunakan untuk keperluan verifikasi dan penawaran layanan sayabantu.com.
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
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="companyName" className="text-xs font-semibold text-foreground">
                    Nama perusahaan
                  </Label>
                  <Input
                    id="companyName"
                    placeholder="PT Contoh Jaya Abadi"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("companyName")}
                  />
                  {errors.companyName && <p className="text-xs text-destructive">{errors.companyName.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="picName" className="text-xs font-semibold text-foreground">
                    Nama PIC rekrutmen
                  </Label>
                  <Input
                    id="picName"
                    placeholder="Nama lengkap PIC"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("picName")}
                  />
                  {errors.picName && <p className="text-xs text-destructive">{errors.picName.message}</p>}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                      Email kerja
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="rekrutmen@perusahaan.co.id"
                      autoComplete="email"
                      className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                      {...register("email")}
                    />
                    {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
                      Nomor WhatsApp/telepon
                    </Label>
                    <Input
                      id="phone"
                      placeholder="08xxxxxxxxxx"
                      className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                      {...register("phone")}
                    />
                    {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                      Password akun mitra
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Minimal 6 karakter"
                      autoComplete="new-password"
                      className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                      {...register("password")}
                    />
                    {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword" className="text-xs font-semibold text-foreground">
                      Konfirmasi password
                    </Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="Ulangi password"
                      autoComplete="new-password"
                      className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                      {...register("confirmPassword")}
                    />
                    {errors.confirmPassword && (
                      <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="companySize" className="text-xs font-semibold text-foreground">
                      Ukuran perusahaan
                    </Label>
                    <select
                      id="companySize"
                      className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground shadow-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      {...register("companySize")}
                    >
                      <option value="">Pilih ukuran</option>
                      <option value="1-10">1-10 karyawan</option>
                      <option value="11-50">11-50 karyawan</option>
                      <option value="51-200">51-200 karyawan</option>
                      <option value="200+">&gt; 200 karyawan</option>
                    </select>
                    {errors.companySize && <p className="text-xs text-destructive">{errors.companySize.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="industry" className="text-xs font-semibold text-foreground">
                      Industri
                    </Label>
                    <Input
                      id="industry"
                      placeholder="Contoh: Ritel, Manufaktur, F&B"
                      className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                      {...register("industry")}
                    />
                    {errors.industry && <p className="text-xs text-destructive">{errors.industry.message}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="needsDescription" className="text-xs font-semibold text-foreground">
                    Ceritakan kebutuhan tenaga kerja Anda
                  </Label>
                  <Textarea
                    id="needsDescription"
                    rows={4}
                    placeholder="Contoh: Kami membutuhkan tim kasir dan pramuniaga untuk beberapa cabang baru di area Jakarta dan Bekasi..."
                    className="resize-none border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("needsDescription")}
                  />
                  {errors.needsDescription && (
                    <p className="text-xs text-destructive">{errors.needsDescription.message}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <label className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      className="mt-0.5 h-3.5 w-3.5 border-border data-[state=checked]:border-accent data-[state=checked]:bg-accent"
                      onCheckedChange={(checked) => setValue("agree", checked === true)}
                    />
                    <span>
                      Saya menyetujui{" "}
                      <span className="cursor-pointer text-foreground underline-offset-2 hover:underline">
                        syarat dan ketentuan
                      </span>{" "}
                      serta{" "}
                      <span className="cursor-pointer text-foreground underline-offset-2 hover:underline">
                        kebijakan privasi
                      </span>{" "}
                      sayabantu.com.
                    </span>
                  </label>
                  {errors.agree && <p className="text-xs text-destructive">{errors.agree.message}</p>}
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-accent to-sky-500 px-4 py-2.5 text-sm font-semibold text-accent-foreground shadow-lg shadow-sky-500/30 transition hover:from-sky-400 hover:via-emerald-400 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-[2px] border-accent-foreground border-t-transparent" />
                      Mengirim data...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      Kirim pendaftaran mitra
                      <span className="transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Sudah terdaftar sebagai mitra?{" "}
                  <Link
                    to="/login"
                    className="font-semibold text-sky-600 underline-offset-2 hover:text-sky-500 hover:underline"
                  >
                    Login di sini
                  </Link>
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DaftarMitra;
