import React, { useState } from "react";
import { ArrowLeft, Lock, Mail, ShieldAlert, ShieldCheck, User, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "./BrandLogo";

type AuthView = "welcome" | "login" | "admin-login" | "register" | "forgot";

export const SplashScreen: React.FC = () => (
  <div className="flex min-h-dvh flex-col items-center justify-center bg-[#060D1A] px-6 text-center">
    <div className="mb-4 scale-125">
      <BrandLogo compact />
    </div>
    <h1 className="text-xl font-bold tracking-tight text-white">Binary School</h1>
    <p className="mt-1 text-xs font-medium text-[#D4AF37]">
      Indian Computer Science Exam Platform
    </p>
    <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-slate-800">
      <div className="h-full w-1/2 animate-pulse rounded-full bg-[#2563EB]" />
    </div>
  </div>
);

export const AuthScreens: React.FC = () => {
  const {
    isDemoMode,
    loginWithEmail,
    loginAsAdmin,
    registerStudent,
    loginWithGoogle,
    loginDemoRole,
    resetPassword,
    enterGuestMode,
    language,
    setLanguage,
  } = useAuth();

  const [view, setView] = useState<AuthView>("welcome");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(email.trim(), password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter admin email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await loginAsAdmin(email.trim(), password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Admin login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and password (at least 6 characters).");
      return;
    }
    setSubmitting(true);
    try {
      await registerStudent(name.trim(), email.trim(), password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim()) {
      setError("Please enter your registered email.");
      return;
    }
    setSubmitting(true);
    try {
      const msg = await resetPassword(email.trim());
      setMessage(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Google Sign-In failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-between bg-[#060D1A] px-5 py-6 text-slate-100">
      <div className="flex items-center justify-between">
        <BrandLogo />
        <button
          onClick={() => setLanguage(language === "en" ? "hi" : "en")}
          className="rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#2563EB]"
        >
          {language === "en" ? "हिंदी / EN" : "EN / हिंदी"}
        </button>
      </div>

      <div className="my-auto py-6">
        {isDemoMode && (
          <div className="mb-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-3 text-xs text-amber-200">
            <strong className="font-semibold text-[#D4AF37]">Firebase configuration required:</strong>{" "}
            Real login/registration requires Firebase keys in <code className="text-white">.env</code>. You may use Preview Roles below for UI testing only.
          </div>
        )}

        {view === "welcome" && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6">
              <span className="inline-block rounded-md bg-[#2563EB]/15 px-2.5 py-1 text-[11px] font-semibold text-blue-400">
                {language === "hi" ? "BPSC TRE 4 & स्कूल CS तैयारी" : "BPSC TRE 4 & School CS Prep"}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
                {language === "hi"
                  ? "कंप्यूटर साइंस परीक्षा की संपूर्ण तैयारी"
                  : "Master Computer Science Exams"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {language === "hi"
                  ? "स्ट्रक्चर्ड कोर्सेस, वीडियो लेक्चर, PDF नोट्स, मॉक टेस्ट और स्टडी स्टोर एक ही ऐप में।"
                  : "Structured courses, video lessons, bilingual PDF notes, timed mock tests, and digital store in one unified platform."}
              </p>

              <div className="mt-6 space-y-2.5">
                <button
                  onClick={() => { setError(null); setView("login"); }}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {language === "hi" ? "छात्र लॉगिन (Student Login)" : "Student Login"}
                </button>
                <button
                  onClick={() => { setError(null); setView("register"); }}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-xl border border-slate-700 bg-[#0F1B33] px-4 text-sm font-semibold text-slate-100 hover:border-slate-500"
                >
                  {language === "hi" ? "नया छात्र रजिस्ट्रेशन" : "Create Student Account"}
                </button>
                <button
                  onClick={() => { setError(null); setView("admin-login"); }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#060D1A] px-4 text-xs font-semibold text-slate-300 hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Portal Login
                </button>
                <button
                  onClick={enterGuestMode}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-xl text-xs font-semibold text-[#D4AF37] hover:underline"
                >
                  {language === "hi" ? "बिना लॉगिन के देखें (Guest Mode) →" : "Browse Free Content as Guest →"}
                </button>
              </div>
            </div>

            {isDemoMode && (
              <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Preview Roles (Demo Only — Not Real Auth)
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => loginDemoRole("student")}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-blue-500/30 bg-[#2563EB]/15 px-3 text-xs font-semibold text-blue-300 hover:bg-[#2563EB]/25"
                  >
                    <UserCheck className="h-4 w-4" />
                    Demo Student
                  </button>
                  <button
                    onClick={() => loginDemoRole("admin")}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/25"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Demo Admin
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {(view === "login" || view === "admin-login" || view === "register" || view === "forgot") && (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6">
            <button
              onClick={() => { setError(null); setMessage(null); setView("welcome"); }}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>

            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              {view === "admin-login" && <ShieldAlert className="h-5 w-5 text-[#D4AF37]" />}
              {view === "login" && "Student Sign In"}
              {view === "admin-login" && "Secure Admin Login"}
              {view === "register" && "Student Registration"}
              {view === "forgot" && "Reset Password"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {view === "login" && "Sign in to access your courses, mock tests, and purchases."}
              {view === "admin-login" && "Restricted to server-verified Admins only. No public admin registration."}
              {view === "register" && "Create a student account. Verification email will be sent automatically."}
              {view === "forgot" && "Enter your registered email to receive a password reset link."}
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            )}
            {message && (
              <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                {message}
              </div>
            )}

            <form
              onSubmit={
                view === "login"
                  ? handleLogin
                  : view === "admin-login"
                  ? handleAdminLogin
                  : view === "register"
                  ? handleRegister
                  : handleReset
              }
              className="mt-4 space-y-3.5"
            >
              {view === "register" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Kumar"
                      className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#060D1A] pl-9 pr-3 text-sm text-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={view === "admin-login" ? "owner@binaryschool.in" : "student@example.com"}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#060D1A] pl-9 pr-3 text-sm text-white focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              {view !== "forgot" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#060D1A] pl-9 pr-3 text-sm text-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting
                  ? "Verifying..."
                  : view === "login"
                  ? "Sign In as Student"
                  : view === "admin-login"
                  ? "Verify & Open Admin Panel"
                  : view === "register"
                  ? "Create Student Account"
                  : "Send Reset Link"}
              </button>
            </form>

            {view === "login" && (
              <>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => { setError(null); setView("forgot"); }}
                    className="text-slate-400 hover:text-white"
                  >
                    Forgot password?
                  </button>
                  <button
                    type="button"
                    onClick={() => { setError(null); setView("register"); }}
                    className="font-semibold text-blue-400 hover:underline"
                  >
                    Register as Student
                  </button>
                </div>

                <div className="my-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-800" />
                  <span className="text-[11px] text-slate-500">OR</span>
                  <div className="h-px flex-1 bg-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleLogin}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#060D1A] text-xs font-semibold text-white hover:border-slate-500 disabled:opacity-50"
                >
                  Continue with Google
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <p className="text-center text-[11px] text-slate-500">
        Binary School • Secure Role-Based Platform
      </p>
    </div>
  );
};
