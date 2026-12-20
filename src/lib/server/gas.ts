import { z } from "zod";

// Shell, Gruitener Str. 2, Haan
export const STATION = "896f1856-5255-4eae-aa80-9636335ae927";

const price = z.number().positive().nullable().catch(null);
const gasData = z.object({
  ok: z.literal(true),
  prices: z.object({
    [STATION]: z.object({
      status: z.enum(["open", "closed"]), e5: price, e10: price,
    }),
  }),
});

export function stationPrices(raw: unknown) {
  return gasData.parse(raw).prices[STATION];
}
