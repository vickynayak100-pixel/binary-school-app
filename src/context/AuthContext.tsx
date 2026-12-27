import React, { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "../lib/firebase";
import type { Language, UserProfile } from "../types";

const DEMO_USER_STORAGE_KEY = "bs_demo_auth_user_v1";

interface AuthContextValue {
  user: UserProfile | null;
  isGuest: boolean;
  loading: boolean;
  isDemoMode: boolean;
  language: Language;
  setLanguage: (lang: Language) => void;
  enterGuestMode: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerStudent: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginDemoRole: (role: "student" | "admin") => void;
  resetPassword: (email: string) => Promise<string>;
  logout: () => Promise<void>;
  updateCurrentUser: (updater: (prev: UserProfile) => UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<Language>("en");

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      try {
        const saved = localStorage.getItem(DEMO_USER_STORAGE_KEY);
        if (saved) {
          setUser(JSON.parse(saved));
        }
      } catch {}
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        // Server-verified role from Firebase Custom Claims
        const tokenResult = await fbUser.getIdTokenResult();
        const isServerAdmin = tokenResult.claims.admin === true;

        const userRef = doc(db!, "users", fbUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setUser({ ...data, role: isServerAdmin ? "admin" : "student" });
        } else {
          const newProfile: UserProfile = {
            uid: fbUser.uid,
            name: fbUser.displayName || "Student",
            email: fbUser.email || "",
            role: isServerAdmin ? "admin" : "student",
            createdAt: new Date().toISOString(),
            purchasedCourseIds: [],
            purchasedPdfIds: [],
            purchasedTestIds: [],
            completedLessonIds: [],
          };
          await setDoc(userRef, newProfile);
          setUser(newProfile);
        }
      } catch (err) {
        console.error("Failed to load user profile:", err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const persistDemoUser = (u: UserProfile | null) => {
    if (u) localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(u));
    else localStorage.removeItem(DEMO_USER_STORAGE_KEY);
  };

  const enterGuestMode = () => {
    setUser(null);
    setIsGuest(true);
    persistDemoUser(null);
  };

  const loginWithEmail = async (email: string, password: string) => {
    if (!isFirebaseConfigured || !auth) {
      const demoStudent: UserProfile = {
        uid: "stu-demo-01",
        name: email.split("@")[0] || "Student",
        email,
        role: "student",
        createdAt: new Date().toISOString(),
        purchasedCourseIds: [],
        purchasedPdfIds: [],
        purchasedTestIds: [],
        completedLessonIds: ["les-01"],
      };
      setUser(demoStudent);
      setIsGuest(false);
      persistDemoUser(demoStudent);
      return;
    }
    await signInWithEmailAndPassword(auth, email, password);
    setIsGuest(false);
  };

  const registerStudent = async (name: string, email: string, password: string) => {
    if (!isFirebaseConfigured || !auth || !db) {
      const newStudent: UserProfile = {
        uid: `stu-${Date.now()}`,
        name,
        email,
        role: "student",
        createdAt: new Date().toISOString(),
        purchasedCourseIds: [],
        purchasedPdfIds: [],
        purchasedTestIds: [],
        completedLessonIds: [],
      };
      setUser(newStudent);
      setIsGuest(false);
      persistDemoUser(newStudent);
      return;
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await sendEmailVerification(cred.user).catch(() => {});
    const profile: UserProfile = {
      uid: cred.user.uid,
      name,
      email,
      role: "student",
      createdAt: new Date().toISOString(),
      purchasedCourseIds: [],
      purchasedPdfIds: [],
      purchasedTestIds: [],
      completedLessonIds: [],
    };
    await setDoc(doc(db, "users", cred.user.uid), profile);
    setUser(profile);
    setIsGuest(false);
  };

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      loginDemoRole("student");
      return;
    }
    await signInWithPopup(auth, googleProvider);
    setIsGuest(false);
  };

  const loginDemoRole = (role: "student" | "admin") => {
    const demoUser: UserProfile =
      role === "admin"
        ? {
            uid: "adm-demo-01",
            name: "Binary School Owner (Demo Admin)",
            email: "admin-preview@binaryschool.in",
            role: "admin",
            createdAt: "2026-12-01T08:00:00Z",
            purchasedCourseIds: [],
            purchasedPdfIds: [],
            purchasedTestIds: [],
            completedLessonIds: [],
          }
        : {
            uid: "stu-demo-01",
            name: "Aarav Kumar (Demo Student)",
            email: "student@binaryschool.in",
            role: "student",
            createdAt: "2026-12-15T10:00:00Z",
            purchasedCourseIds: [],
            purchasedPdfIds: [],
            purchasedTestIds: [],
            completedLessonIds: ["les-01"],
          };
    setUser(demoUser);
    setIsGuest(false);
    persistDemoUser(demoUser);
  };

  const resetPassword = async (email: string) => {
    if (!isFirebaseConfigured || !auth) {
      return `Demo Mode: Password reset link simulated for ${email}.`;
    }
    await sendPasswordResetEmail(auth, email);
    return `Password reset email sent to ${email}.`;
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    setUser(null);
    setIsGuest(false);
    persistDemoUser(null);
  };

  const updateCurrentUser = (updater: (prev: UserProfile) => UserProfile) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      if (!isFirebaseConfigured) persistDemoUser(next);
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        loading,
        isDemoMode: !isFirebaseConfigured,
        language,
        setLanguage,
        enterGuestMode,
        loginWithEmail,
        registerStudent,
        loginWithGoogle,
        loginDemoRole,
        resetPassword,
        logout,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
