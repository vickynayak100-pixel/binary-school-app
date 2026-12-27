import React, { useEffect, useState } from "react";
import { AuthScreens, SplashScreen } from "./components/AuthScreens";
import { AppDataProvider } from "./context/AppDataContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { canAccessAdminPanel } from "./lib/authGuard";
import { initCapacitorAndroid } from "./lib/capacitor";
import { AdminShell } from "./views/admin/AdminShell";
import { StudentShell } from "./views/student/StudentShell";

const RootRouter: React.FC = () => {
  const { user, isGuest, loading, logout } = useAuth();
  const [showSplash, setShowSplash] = useState(true);
  const [forceAuthScreen, setForceAuthScreen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 700);
    let cleanup = () => {};
    initCapacitorAndroid((connected) => setIsOnline(connected)).then((fn) => {
      cleanup = fn;
    });
    return () => {
      clearTimeout(t);
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (user || isGuest) setForceAuthScreen(false);
  }, [user, isGuest]);

  if (showSplash || loading) {
    return <SplashScreen />;
  }

  const offlineBanner = !isOnline ? (
    <div className="sticky top-0 z-50 bg-amber-500 px-3 py-1.5 text-center text-xs font-semibold text-slate-950">
      No Internet Connection — Running in Offline / Cached Mode
    </div>
  ) : null;

  if (forceAuthScreen || (!user && !isGuest)) {
    return (
      <>
        {offlineBanner}
        <AuthScreens />
      </>
    );
  }

  const requestedAdminRoute =
    typeof window !== "undefined" &&
    (window.location.hash === "#admin" || window.location.search.includes("admin=1"));

  if (requestedAdminRoute && !canAccessAdminPanel(user)) {
    return (
      <>
        {offlineBanner}
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-[#060D1A] px-6 text-center text-slate-100">
          <div className="rounded-2xl border border-red-500/40 bg-[#0B1324] p-6 space-y-3">
            <h1 className="text-lg font-bold text-red-400">Access Denied</h1>
            <p className="text-xs text-slate-300">
              Admin privileges verified by the server are required to access the Admin Dashboard.
            </p>
            <button
              onClick={() => {
                window.history.replaceState(null, "", "/");
                setForceAuthScreen(false);
              }}
              className="min-h-[42px] w-full rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white"
            >
              Return to Binary School
            </button>
          </div>
        </div>
      </>
    );
  }

  if (canAccessAdminPanel(user)) {
    return (
      <>
        {offlineBanner}
        <AdminShell />
      </>
    );
  }

  return (
    <>
      {offlineBanner}
      <StudentShell
        onRequireLogin={() => {
          logout();
          setForceAuthScreen(true);
        }}
      />
    </>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppDataProvider>
        <RootRouter />
      </AppDataProvider>
    </AuthProvider>
  );
}

export default App;
