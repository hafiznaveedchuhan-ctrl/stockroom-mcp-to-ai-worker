// The three-way match: invoice against purchase order and goods receipt.
// Pure code: no model, no database, no clock. Money is integer paisa.
export type InvoiceLine = { sku: string; qty: number; unit_price_paisa: number };
export type PoLine = { sku: string; units: number; price_paisa: number };
export type Receipt = { delivery: string; sku: string; units: number };
/** Another invoice of the same company for the same PO. */
export type OtherInvoice = {
  supplier: string;
  status: string;
  total_paisa: number;
  /** True when it arrived before the invoice being checked. */
  earlier: boolean;
  lines: { sku: string; qty: number }[];
};
export type Policy = {
  price_tolerance_paisa: number;
  qty_tolerance: number;
  auto_settle_limit_paisa: number;
};
export type MatchInput = {
  invoice: { supplier: string; total_paisa: number; lines: InvoiceLine[] };
  po: { supplier: string; status: string; lines: PoLine[] } | null;
  receipts: Receipt[];
  others: OtherInvoice[];
  policy: Policy;
};
export type Reason = {
  code:
    | "unknown_po"
    | "po_not_approved"
    | "supplier_differs"
    | "duplicate"
    | "no_lines"
    | "line_not_on_po"
    | "price_differs"
    | "quantity_differs"
    | "total_differs";
  sku?: string;
  expected?: number;
  billed?: number;
};
export type MatchResult = {
  clean: boolean;
  within_auto_settle_limit: boolean;
  reasons: Reason[];
};

const units = (lines: { sku: string; qty: number }[], sku: string) =>
  lines.reduce((sum, l) => (l.sku === sku ? sum + l.qty : sum), 0);

export function match(input: MatchInput): MatchResult {
  const { invoice, po, receipts, others, policy } = input;
  const reasons: Reason[] = [];

  // Only the later copy is the duplicate. After a rejection the supplier may bill again.
  if (
    others.some(
      (o) =>
        o.earlier &&
        o.status !== "rejected" &&
        o.supplier === invoice.supplier &&
        o.total_paisa === invoice.total_paisa,
    )
  )
    reasons.push({ code: "duplicate" });

  if (!invoice.lines.length) reasons.push({ code: "no_lines" });
  const sum = invoice.lines.reduce(
    (total, l) => total + l.qty * l.unit_price_paisa,
    0,
  );
  if (sum !== invoice.total_paisa)
    reasons.push({
      code: "total_differs",
      expected: sum,
      billed: invoice.total_paisa,
    });

  if (!po) reasons.push({ code: "unknown_po" });
  else {
    if (!["approved", "received", "closed"].includes(po.status))
      reasons.push({ code: "po_not_approved" });
    if (po.supplier !== invoice.supplier)
      reasons.push({ code: "supplier_differs" });

    for (const line of invoice.lines) {
      const ordered = po.lines.find((l) => l.sku === line.sku);
      if (!ordered) reasons.push({ code: "line_not_on_po", sku: line.sku });
      else if (
        Math.abs(line.unit_price_paisa - ordered.price_paisa) >
        policy.price_tolerance_paisa
      )
        reasons.push({
          code: "price_differs",
          sku: line.sku,
          expected: ordered.price_paisa,
          billed: line.unit_price_paisa,
        });
    }

    // Everything billed on this PO so far, including this invoice, must equal
    // what was received. Two partial invoices therefore cannot bill goods twice.
    const paid = others
      .filter((o) => o.status === "settled" || o.status === "approved")
      .flatMap((o) => o.lines);
    for (const ordered of po.lines) {
      const received = receipts.reduce(
        (total, r) => (r.sku === ordered.sku ? total + r.units : total),
        0,
      );
      const expected = Math.min(received, ordered.units);
      const billed =
        units(invoice.lines, ordered.sku) + units(paid, ordered.sku);
      if (Math.abs(billed - expected) > policy.qty_tolerance)
        reasons.push({
          code: "quantity_differs",
          sku: ordered.sku,
          expected,
          billed,
        });
    }
  }
  return {
    clean: reasons.length === 0,
    within_auto_settle_limit:
      invoice.total_paisa <= policy.auto_settle_limit_paisa,
    reasons,
  };
}
