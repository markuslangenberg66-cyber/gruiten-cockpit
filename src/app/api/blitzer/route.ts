import { alertsFor, alertTypes, boxes } from "@/lib/server/alerts";
import { api, cached, directionOf, fetchJson } from "@/lib/server/http";
import { routes } from "@/lib/server/routes";

const types = [...alertTypes.keys()].join(",");
const markers = cached(60, (box: string) => fetchJson(
  `https://www.blitzer.de/karte/api/markers?type=${types}&box=${box}&z=18`
));

export function GET(request: Request) {
  return api(async () => {
    const [route, data] = await Promise.all([
      routes(directionOf(request)),
      Promise.all(boxes.map(box => markers(box).catch(() => null))),
    ]);
    return alertsFor(data, route.main, route.alternative);
  }, "Streckenmeldungen momentan nicht abrufbar.");
}
