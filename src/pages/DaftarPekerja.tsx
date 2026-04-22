import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabaseClient";
import { ThemeToggle } from "@/components/theme-toggle";
import { locations } from "@/data/jobs";

const registerWorkerSchema = z
  .object({
    fullName: z.string().min(2, "Nama lengkap minimal 2 karakter"),
    email: z.string().email("Email tidak valid"),
    phone: z.string().min(8, "Nomor WhatsApp tidak valid"),
    location: z.string().min(2, "Lokasi wajib diisi"),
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

type RegisterWorkerFormValues = z.infer<typeof registerWorkerSchema>;

const DaftarPekerja = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<RegisterWorkerFormValues>({
    resolver: zodResolver(registerWorkerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      password: "",
      confirmPassword: "",
      agree: false,
    },
  });

  const onSubmit = async (values: RegisterWorkerFormValues) => {
    setLoading(true);

    const { fullName, email, phone, password, location } = values;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: "worker",
          isWorker: true,
          isEmployer: false,
          fullName,
          phone,
          workerLocation: location,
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
          role: currentMetadata.role ?? "worker",
          isWorker: true,
          fullName,
          phone,
          workerLocation: location,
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
          title: "Peran mitra diaktifkan",
          description: "Akun ini sekarang bisa digunakan untuk melamar pekerjaan.",
        });

        navigate("/dashboard-pekerja");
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
      title: "Pendaftaran berhasil",
      description: "Silakan cek email Anda untuk konfirmasi akun mitra.",
    });

    navigate("/login?redirect=/");
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <div className="container flex min-h-screen items-center justify-center py-10 md:py-16">
        <div className="grid w-full max-w-4xl grid-cols-1 gap-10 rounded-3xl border border-border bg-card p-6 shadow-xl shadow-black/5 backdrop-blur-xl md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:p-10">
          <div className="flex flex-col justify-between gap-8">
            <header className="flex items-center justify-between">
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-primary">
                  sayabantu<span className="text-accent">.com</span>
                </span>
              </Link>
              <div className="flex items-center gap-3">
                <Link
                  to="/login?mode=worker"
                  className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Sudah punya akun? Login mitra
                </Link>
                <ThemeToggle />
              </div>
            </header>

            <div className="space-y-4">
              <p className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent ring-1 ring-inset ring-accent/40">
                Daftar sebagai mitra dan ambil pekerjaan yang sesuai denganmu
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Daftar mitra
                <span className="block text-lg font-normal text-muted-foreground">
                  Buat akun untuk menyimpan data dan memudahkan proses lamaran kerja.
                </span>
              </h1>

              <ul className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-accent" />
                  Simpan riwayat minat kerja di satu akun.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                  Diprioritaskan ketika ada lowongan yang cocok.
                </li>
              </ul>
            </div>

            <p className="text-xs text-muted-foreground">
              Dengan mendaftar, Anda menyetujui{" "}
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
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
                    Nama lengkap
                  </Label>
                  <Input
                    id="fullName"
                    placeholder="Nama lengkap sesuai KTP"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("fullName")}
                  />
                  {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                    Email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="nama@email.com"
                    autoComplete="email"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("email")}
                  />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
                    Nomor WhatsApp
                  </Label>
                  <Input
                    id="phone"
                    placeholder="08xxxxxxxxxx"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("phone")}
                  />
                  {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="location" className="text-xs font-semibold text-foreground">
                    Lokasi domisili
                  </Label>
                  <Input
                    id="location"
                    placeholder="Contoh: Jakarta Timur, Bekasi"
                    list="worker-location-list"
                    className="border-border bg-background text-sm placeholder:text-muted-foreground focus-visible:border-sky-500 focus-visible:ring-sky-500"
                    {...register("location")}
                  />
                  <datalist id="worker-location-list">
                    {locations
                      .filter((loc) => loc !== "Semua Lokasi")
                      .map((loc, index) => (
                        <option key={`${loc}-${index}`} value={loc} />
                      ))}
                  </datalist>
                  {errors.location && <p className="text-xs text-destructive">{errors.location.message}</p>}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                      Password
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

                <div className="space-y-2">
                  <label className="inline-flex items-start gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      className="mt-0.5 h-3.5 w-3.5 border-border data-[state=checked]:border-accent data-[state=checked]:bg-accent"
                      onCheckedChange={(checked) => setValue("agree", checked === true)}
                    />
                    <span>
                      Saya menyetujui{" "}
                      <span className="cursor-pointer text-foreground underline-offset-2 hover:underline">
                        syarat & ketentuan
                      </span>{" "}
                      dan{" "}
                      <span className="cursor-pointer text-foreground underline-offset-2 hover:underline">
                        kebijakan privasi
                      </span>
                      .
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
                      Sedang memproses...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      Daftar mitra
                      <span className="transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Ingin pasang lowongan kerja?{" "}
                  <Link
                    to="/daftar-mitra"
                    className="font-medium text-sky-600 underline-offset-2 hover:text-sky-500 hover:underline"
                  >
                    Daftar sebagai pemberi kerja
                  </Link>
                  .
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DaftarPekerja;
