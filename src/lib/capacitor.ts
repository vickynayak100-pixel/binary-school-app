import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function initCapacitorAndroid(
  onNetworkChange: (connected: boolean) => void
) {
  if (!Capacitor.isNativePlatform()) {
    window.addEventListener("online", () => onNetworkChange(true));
    window.addEventListener("offline", () => onNetworkChange(false));
    onNetworkChange(navigator.onLine);
    return () => {};
  }

  try {
    await SplashScreen.hide();
  } catch {}

  try {
    const status = await Network.getStatus();
    onNetworkChange(status.connected);
    const netListener = await Network.addListener("networkStatusChange", (s) => {
      onNetworkChange(s.connected);
    });

    const backListener = await CapApp.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });

    return () => {
      netListener.remove();
      backListener.remove();
    };
  } catch {
    return () => {};
  }
}
