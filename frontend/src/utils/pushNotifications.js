import { notificationApi } from "../api/services";

const SYNCED_KEY = "bulkfit_push_synced";

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIosSafariNotStandalone() {
  if (typeof window === "undefined") return false;
  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  return isIos && !isStandalone;
}

function getCurrentUserId() {
  try {
    const raw = localStorage.getItem("bulkfit_user");
    return raw ? String(JSON.parse(raw)?.id || "") : "";
  } catch {
    return "";
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeDeviceToPush({
  vapidPublicKey = "",
  hasServerSubscription = false,
  forceSync = false,
} = {}) {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported on this browser.");
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") {
    throw new Error(
      "Notification permission is blocked. Enable notifications in your browser/app settings."
    );
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    let publicKey = vapidPublicKey?.trim();
    if (!publicKey) {
      const { data } = await notificationApi.getVapidPublicKey();
      publicKey = data?.publicKey?.trim();
    }
    if (!publicKey) {
      throw new Error("Push server key is not available yet.");
    }

    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  const endpoint = json?.endpoint || subscription.endpoint;
  const p256dh = json?.keys?.p256dh;
  const auth = json?.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    throw new Error("Could not read browser push keys. Please try again.");
  }

  const syncToken = `${getCurrentUserId()}:${endpoint}`;
  if (!forceSync && hasServerSubscription && localStorage.getItem(SYNCED_KEY) === syncToken) {
    return { alreadySynced: true };
  }

  const { data: settings } = await notificationApi.subscribe({
    endpoint,
    p256dh,
    auth,
  });

  localStorage.setItem(SYNCED_KEY, syncToken);
  return settings;
}