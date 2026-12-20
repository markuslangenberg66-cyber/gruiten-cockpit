import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";

// Nur das Manifest der eigenen App akzeptieren. Niemals einen Port durch Beenden fremder Prozesse freimachen.
export async function serverStatus() {
  try {
    const response = await fetch("http://127.0.0.1:3000/manifest.json", {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return "occupied";
    const manifest = await response.json();
    return manifest?.name === "Gruitener Cockpit" && manifest.start_url === "/" ? "ready" : "occupied";
  } catch (error) {
    return error.cause?.code === "ECONNREFUSED" ? "free" : "occupied";
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wait = process.argv.includes("--wait");
  const deadline = Date.now() + 60_000;
  let status = await serverStatus();
  while (wait && status !== "ready" && Date.now() < deadline) {
    await pause(500);
    status = await serverStatus();
  }
  process.exitCode = status === "ready" ? 0 : status === "free" ? 1 : 2;
}
