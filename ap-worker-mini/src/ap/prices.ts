// Prices read on 2026-12-28 from
// https://platform.claude.com/docs/en/about-claude/pricing
// USD per million tokens is the same number as micro-USD per token.
type Rate = { input: number; output: number };
export type Price = Rate & {
  /** Rates for the whole request when its prompt is longer than `over` tokens. */
  long?: Rate & { over: number };
};
const prices: Record<string, Price> = {
  "claude-haiku-5-5": {
    input: 0.1,
    output: 0.5,
    long: { over: 100000, input: 0.5, output: 2.5 },
  },
  "claude-sonnet-5-6": { input: 2, output: 10 },
  "claude-opus-5-6": { input: 4, output: 20 },
};
export function priceFor(model: string): Price {
  const price = prices[model];
  // Without a price the dollar limit cannot work, so the run must not start.
  if (!price) throw Error("No price for model " + model);
  return price;
}
/** Cost of one request in micro-USD, rounded up. Prompt caching is not used. */
export function cost(price: Price, input: number, output: number) {
  const rate = price.long && input > price.long.over ? price.long : price;
  // Rounding to 6 places first removes floating-point noise before the ceil.
  return Math.ceil(
    Number((input * rate.input + output * rate.output).toFixed(6)),
  );
}
