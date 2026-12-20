import { api, directionOf } from "@/lib/server/http";
import { routes, trafficFor } from "@/lib/server/routes";

export function GET(request: Request) {
  return api(async () => trafficFor(await routes(directionOf(request))), "Fahrzeiten momentan nicht abrufbar.");
}
