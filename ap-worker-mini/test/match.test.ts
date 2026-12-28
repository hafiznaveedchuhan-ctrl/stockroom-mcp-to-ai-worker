import { describe, expect, it } from "vitest";
import { match, type MatchInput, type OtherInvoice } from "../src/ap/match";
import { loadMatch } from "../src/ap/read";
import { forTenant } from "../src/tenant";
import { context, seedAp } from "./ap";

function input(change: Partial<MatchInput> = {}): MatchInput {
  return {
    invoice: {
      supplier: "Indus",
      total_paisa: 12000,
      lines: [{ sku: "B200", qty: 12, unit_price_paisa: 1000 }],
    },
    po: {
      supplier: "Indus",
      status: "received",
      lines: [{ sku: "B200", units: 12, price_paisa: 1000 }],
    },
    receipts: [{ delivery: "G-1", sku: "B200", units: 12 }],
    others: [],
    policy: {
      price_tolerance_paisa: 0,
      qty_tolerance: 0,
      auto_settle_limit_paisa: 12000,
    },
    ...change,
  };
}
const bill = (qty: number, unit_price_paisa = 1000, total?: number) => ({
  supplier: "Indus",
  total_paisa: total ?? qty * unit_price_paisa,
  lines: [{ sku: "B200", qty, unit_price_paisa }],
});
const other = (change: Partial<OtherInvoice> = {}): OtherInvoice => ({
  supplier: "Indus",
  status: "open",
  total_paisa: 12000,
  earlier: true,
  lines: [{ sku: "B200", qty: 12 }],
  ...change,
});
const codes = (i: MatchInput) => match(i).reasons.map((r) => r.code);

describe("three-way match", () => {
  it("accepts an exact match and treats the limit as inclusive", () => {
    expect(match(input())).toEqual({
      clean: true,
      within_auto_settle_limit: true,
      reasons: [],
    });
    const policy = { ...input().policy, auto_settle_limit_paisa: 11999 };
    expect(match(input({ policy }))).toMatchObject({
      clean: true,
      within_auto_settle_limit: false,
    });
  });
  it("holds any price or quantity difference at zero tolerance", () => {
    expect(codes(input({ invoice: bill(12, 1001) }))).toEqual(["price_differs"]);
    expect(codes(input({ invoice: bill(12, 999) }))).toEqual(["price_differs"]);
    expect(codes(input({ invoice: bill(13) }))).toEqual(["quantity_differs"]);
    expect(codes(input({ invoice: bill(11) }))).toEqual(["quantity_differs"]);
  });
  it("applies tolerances up to and including the edge", () => {
    const policy = {
      price_tolerance_paisa: 100,
      qty_tolerance: 1,
      auto_settle_limit_paisa: 1000000,
    };
    expect(codes(input({ policy, invoice: bill(13, 1100) }))).toEqual([]);
    expect(codes(input({ policy, invoice: bill(12, 1101) }))).toEqual([
      "price_differs",
    ]);
    expect(codes(input({ policy, invoice: bill(14) }))).toEqual([
      "quantity_differs",
    ]);
  });
  it("counts quantity already paid on the same PO", () => {
    const paid = (status: string) =>
      other({ status, total_paisa: 6000, lines: [{ sku: "B200", qty: 6 }] });
    for (const status of ["settled", "approved"]) {
      expect(codes(input({ invoice: bill(6, 1000), others: [paid(status)] })))
        // Same supplier, PO and total as an earlier invoice: a person must look.
        .toEqual(["duplicate"]);
      expect(codes(input({ others: [paid(status)] }))).toEqual([
        "quantity_differs",
      ]);
    }
    for (const status of ["open", "held", "rejected"])
      expect(codes(input({ others: [paid(status)] }))).toEqual([]);
  });
  it("flags only the later copy, and allows a new bill after a rejection", () => {
    expect(codes(input({ others: [other()] }))).toEqual(["duplicate"]);
    expect(codes(input({ others: [other({ earlier: false })] }))).toEqual([]);
    expect(codes(input({ others: [other({ status: "rejected" })] }))).toEqual(
      [],
    );
  });
  it("holds a bad PO, supplier, line or total", () => {
    const po = input().po!;
    expect(codes(input({ po: null, receipts: [] }))).toEqual(["unknown_po"]);
    for (const status of ["pending", "rejected"])
      expect(codes(input({ po: { ...po, status } }))).toEqual([
        "po_not_approved",
      ]);
    expect(codes(input({ po: { ...po, supplier: "Other" } }))).toEqual([
      "supplier_differs",
    ]);
    expect(codes(input({ invoice: bill(12, 1000, 12001) }))).toEqual([
      "total_differs",
    ]);
    const extra = { sku: "X", qty: 1, unit_price_paisa: 5 };
    const base = bill(12);
    expect(
      codes(
        input({
          invoice: {
            ...base,
            total_paisa: 12005,
            lines: [...base.lines, extra],
          },
        }),
      ),
    ).toEqual(["line_not_on_po"]);
    expect(
      codes(input({ invoice: { ...base, total_paisa: 0, lines: [] } })),
    ).toContain("no_lines");
  });
});

describe("seed cases", () => {
  const expected: Record<string, { codes: string[]; within: boolean }> = {
    "IW-1001": { codes: [], within: true },
    "IW-1002": { codes: ["quantity_differs"], within: true },
    "IW-1003": { codes: ["price_differs"], within: true },
    "IW-1004": { codes: ["duplicate"], within: true },
    "IW-1005": { codes: ["unknown_po"], within: true },
    "IW-1006": { codes: ["price_differs"], within: true },
    "IW-1007": { codes: [], within: false },
  };
  it.each(["Karachi", "Lahore"])("match as expected for %s", async (name) => {
    const orgId = name + "-" + crypto.randomUUID();
    const ids = await seedAp(orgId);
    expect([...ids.keys()].sort()).toEqual(Object.keys(expected));
    for (const [number, want] of Object.entries(expected)) {
      const { result } = await forTenant(context(orgId), (q) =>
        loadMatch(q, ids.get(number)!),
      );
      expect(
        result.reasons.map((r) => r.code),
        number,
      ).toEqual(want.codes);
      expect(result.clean, number).toBe(want.codes.length === 0);
      expect(result.within_auto_settle_limit, number).toBe(want.within);
    }
  });
});
