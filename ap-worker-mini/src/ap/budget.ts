import { cost, type Price } from "./prices.ts";

export type StopReason =
  | "finished"
  | "turn_limit"
  | "cost_cap"
  | "time_limit"
  | "model_declined"
  | "failed";
export type Limits = { turns: number; micro_usd: number; seconds: number };
/** ADR-0007: 15 turns, $0.15 and 120 seconds per company run. */
export const RUN_LIMITS: Limits = {
  turns: 15,
  micro_usd: 150000,
  seconds: 120,
};

export class RunBudget {
  turns = 0;
  inputTokens = 0;
  outputTokens = 0;
  costMicroUsd = 0;
  private readonly price: Price;
  private readonly limits: Limits;
  private readonly now: () => number;
  private readonly deadline: number;

  constructor(price: Price, limits = RUN_LIMITS, now = () => Date.now()) {
    this.price = price;
    this.limits = limits;
    this.now = now;
    this.deadline = now() + limits.seconds * 1000;
  }
  remainingMs() {
    return this.deadline - this.now();
  }
  /**
   * Call before every model request, with the most tokens it could use.
   * Returns the limit that forbids the request, or null when it may be sent.
   */
  blocks(maxInput: number, maxOutput: number): StopReason | null {
    if (this.turns >= this.limits.turns) return "turn_limit";
    if (this.remainingMs() <= 0) return "time_limit";
    const worst = this.costMicroUsd + cost(this.price, maxInput, maxOutput);
    return worst > this.limits.micro_usd ? "cost_cap" : null;
  }
  /** Call with the usage the API reported. */
  record(input: number, output: number) {
    this.turns += 1;
    this.inputTokens += input;
    this.outputTokens += output;
    this.costMicroUsd += cost(this.price, input, output);
  }
}
