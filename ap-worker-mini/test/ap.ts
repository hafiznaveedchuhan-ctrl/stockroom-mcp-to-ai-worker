import { forTenant, type TenantContext } from "../src/tenant";

export const context = (orgId: string): TenantContext => ({
  orgId,
  userId: "test",
  role: "manager",
  requestId: "test",
  tier: "shared",
});

/** Loads db/seed_ap.sql for one company. Returns invoice number -> invoice id. */
export async function seedAp(orgId: string) {
  return forTenant(context(orgId), async (q) => {
    await q("select public.test_seed_ap()");
    const rows = await q<{ invoice_no: string; id: string }>(
      "select invoice_no,id from supplier_invoices",
    );
    return new Map(rows.map((r) => [r.invoice_no, r.id]));
  });
}
