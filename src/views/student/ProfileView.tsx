import React from "react";
import { Award, BookOpen, FileText, Globe, LogOut, ShoppingBag, User } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";

interface ProfileViewProps {
  onRequireLogin: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ onRequireLogin }) => {
  const { user, isDemoMode, resendVerificationEmail, logout, language, setLanguage } = useAuth();
  const { courses, pdfs, attempts, orders } = useAppData();
  const [verifyMsg, setVerifyMsg] = React.useState<string | null>(null);

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-center space-y-3">
        <User className="mx-auto h-10 w-10 text-slate-500" />
        <h2 className="text-base font-bold text-white">Guest Mode Active</h2>
        <p className="text-xs text-slate-400">
          Sign in or register to save learning progress, attempt paid tests, and access purchased courses and PDFs.
        </p>
        <button
          onClick={onRequireLogin}
          className="min-h-[44px] w-full rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
        >
          Login / Register
        </button>
      </div>
    );
  }

  const myCourses = courses.filter((c) => c.isFree || user.purchasedCourseIds.includes(c.id));
  const myPdfs = pdfs.filter((p) => user.purchasedPdfIds.includes(p.id));
  const myAttempts = attempts.filter((a) => a.userId === user.uid);
  const myOrders = orders.filter((o) => o.userId === user.uid);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB]/20 text-base font-bold text-blue-400">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-base font-bold text-white">{user.name}</h1>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        {!isDemoMode && user.emailVerified === false && (
          <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            Email not verified yet.{" "}
            <button
              onClick={async () => {
                try {
                  const msg = await resendVerificationEmail();
                  setVerifyMsg(msg);
                } catch (e) {
                  setVerifyMsg(e instanceof Error ? e.message : "Could not send email.");
                }
              }}
              className="font-semibold text-white underline"
            >
              Resend verification link
            </button>
            {verifyMsg && <div className="mt-1 text-emerald-300">{verifyMsg}</div>}
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5">
          <BookOpen className="h-4 w-4 text-[#2563EB]" />
          <div className="mt-2 text-lg font-bold text-white">{myCourses.length}</div>
          <div className="text-[11px] text-slate-400">Accessible Courses</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5">
          <FileText className="h-4 w-4 text-[#D4AF37]" />
          <div className="mt-2 text-lg font-bold text-white">{myPdfs.length}</div>
          <div className="text-[11px] text-slate-400">Purchased PDFs</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5">
          <Award className="h-4 w-4 text-[#00B894]" />
          <div className="mt-2 text-lg font-bold text-white">{myAttempts.length}</div>
          <div className="text-[11px] text-slate-400">Attempted Tests</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5">
          <ShoppingBag className="h-4 w-4 text-blue-400" />
          <div className="mt-2 text-lg font-bold text-white">{myOrders.length}</div>
          <div className="text-[11px] text-slate-400">Orders Placed</div>
        </div>
      </div>

      {/* Settings */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Globe className="h-4 w-4 text-slate-400" />
            Interface Language
          </div>
          <button
            onClick={() => setLanguage(language === "en" ? "hi" : "en")}
            className="rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-1.5 text-xs font-semibold text-white"
          >
            {language === "en" ? "English" : "हिंदी"}
          </button>
        </div>

        <button
          onClick={logout}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-semibold text-red-300"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </div>
  );
};
