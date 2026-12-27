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

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled.";
    default:
      return err instanceof Error ? err.message : "Authentication failed.";
  }
}

interface AuthContextValue {
  user: UserProfile | null;
  isGuest: boolean;
  loading: boolean;
  isDemoMode: boolean;
  language: Language;
  setLanguage: (lang: Language) => void;
  enterGuestMode: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginAsAdmin: (email: string, password: string) => Promise<void>;
  registerStudent: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginDemoRole: (role: "student" | "admin") => void;
  resetPassword: (email: string) => Promise<string>;
  resendVerificationEmail: () => Promise<string>;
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
        const tokenResult = await fbUser.getIdTokenResult();
        const isServerAdmin = tokenResult.claims.admin === true;

        const userRef = doc(db!, "users", fbUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setUser({
            ...data,
            emailVerified: fbUser.emailVerified,
            role: isServerAdmin ? "admin" : "student",
          });
        } else {
          const newProfile: UserProfile = {
            uid: fbUser.uid,
            name: fbUser.displayName || "Student",
            email: fbUser.email || "",
            photoURL: fbUser.photoURL || "",
            emailVerified: fbUser.emailVerified,
            status: "active",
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
      throw new Error("Firebase configuration required.");
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setIsGuest(false);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const loginAsAdmin = async (email: string, password: string) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error("Firebase configuration required.");
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const tokenResult = await cred.user.getIdTokenResult(true);
      if (tokenResult.claims.admin !== true) {
        await signOut(auth);
        throw new Error("Access Denied: Admin privileges are required for this portal.");
      }
      setIsGuest(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.startsWith("Access Denied")) throw err;
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const registerStudent = async (name: string, email: string, password: string) => {
    if (!isFirebaseConfigured || !auth || !db) {
      throw new Error("Firebase configuration required.");
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user).catch(() => {});
      const profile: UserProfile = {
        uid: cred.user.uid,
        name,
        email,
        photoURL: cred.user.photoURL || "",
        emailVerified: cred.user.emailVerified,
        status: "active",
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
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      throw new Error("Firebase configuration required.");
    }
    try {
      await signInWithPopup(auth, googleProvider);
      setIsGuest(false);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const loginDemoRole = (role: "student" | "admin") => {
    const demoUser: UserProfile =
      role === "admin"
        ? {
            uid: "adm-demo-01",
            name: "Binary School Owner (Demo Admin)",
            email: "admin-preview@binaryschool.in",
            status: "active",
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
            status: "active",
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
      throw new Error("Firebase configuration required.");
    }
    try {
      await sendPasswordResetEmail(auth, email);
      return `Password reset email sent to ${email}.`;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const resendVerificationEmail = async () => {
    if (!isFirebaseConfigured || !auth || !auth.currentUser) {
      throw new Error("Firebase configuration required.");
    }
    await sendEmailVerification(auth.currentUser);
    return `Verification email sent to ${auth.currentUser.email}.`;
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
        loginAsAdmin,
        registerStudent,
        loginWithGoogle,
        loginDemoRole,
        resetPassword,
        resendVerificationEmail,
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
