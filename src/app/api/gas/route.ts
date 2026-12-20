import { api, cached, fetchJson, MissingKey } from "@/lib/server/http";
import { STATION, stationPrices } from "@/lib/server/gas";

const prices = cached(300, async () => {
  const key = process.env.TANKERKOENIG_API_KEY?.trim();
  if (!key) throw new MissingKey();
  const url = new URL("https://creativecommons.tankerkoenig.de/json/prices.php");
  url.search = new URLSearchParams({ ids: STATION, apikey: key }).toString();
  return stationPrices(await fetchJson(url));
});

export function GET() {
  return api(() => prices(STATION), "Spritpreise momentan nicht abrufbar.");
}
