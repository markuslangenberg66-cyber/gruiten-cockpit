const changed = "cockpit:notifications";

export function notificationsEnabled() {
  try {
    return typeof Notification !== "undefined" && Notification.permission === "granted"
      && localStorage.getItem("pushEnabled") === "true";
  } catch {
    // Der Browser kann den Zugriff auf seinen Speicher sperren.
    return false;
  }
}

export function subscribeNotifications(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener(changed, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("focus", refresh);
    window.removeEventListener(changed, refresh);
  };
}

export function saveNotifications(enabled: boolean) {
  localStorage.setItem("pushEnabled", String(enabled));
  window.dispatchEvent(new Event(changed));
}

export async function notify(title: string, body: string) {
  if (!notificationsEnabled()) return false;
  const options = { body, icon: "/icon-192.png", tag: title };
  try {
    // Auf Mobilgeräten ist der Notification-Konstruktor oft nicht nutzbar.
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active && registration.showNotification) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    // Desktop-Browser können trotz gesperrtem Service Worker Benachrichtigungen anzeigen.
  }
  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
