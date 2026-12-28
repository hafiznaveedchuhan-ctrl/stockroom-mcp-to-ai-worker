// Read-only AP queries, shared by the MCP tools and the worker. The company is
// never a parameter: forTenant() sets it and RLS applies it.
import type { Query } from "../tenant.ts";
import { check } from "../rules.ts";
import {
  match,
  type InvoiceLine,
  type OtherInvoice,
  type PoLine,
  type Policy,
  type Receipt,
} from "./match.ts";
import { untrusted } from "./prompt.ts";

// pg returns bigint as a string. The tables cap these values at 2^53-1, so
// float8 returns them as exact numbers.
type Invoice = {
  id: string;
  supplier: string;
  invoice_no: string;
  po_id: string;
  invoice_date: string;
  total_paisa: number;
  supplier_note: string;
  status: string;
};

export function listOpenInvoices(q: Query, offset = 0) {
  return q(
    "select id as invoice,supplier,invoice_no,po_id,invoice_date::text,total_paisa::float8 as total_paisa from supplier_invoices where status='open' order by received_at,id limit 50 offset $1",
    [offset],
  );
}

/** Loads one invoice with its PO and receipts, and computes the match. */
export async function loadMatch(q: Query, id: string) {
  const [invoice] = await q<Invoice>(
    "select id,supplier,invoice_no,po_id,invoice_date::text,total_paisa::float8 as total_paisa,supplier_note,status from supplier_invoices where id=$1",
    [id],
  );
  check(invoice);
  const [policy] = await q<Policy>(
    "select price_tolerance_paisa,qty_tolerance,auto_settle_limit_paisa::float8 as auto_settle_limit_paisa from ap_policies",
  );
  check(policy, "This company has no invoice policy yet.");
  const lines = await q<InvoiceLine>(
    "select sku,qty,unit_price_paisa from supplier_invoice_lines where invoice_id=$1 order by line_no",
    [id],
  );
  const [head] = await q<{ supplier: string; status: string }>(
    "select supplier,status from purchase_orders where po=$1",
    [invoice.po_id],
  );
  const poLines = await q<PoLine>(
    "select sku,units,price_paisa from purchase_order_lines where po=$1 order by sku",
    [invoice.po_id],
  );
  const receipts = await q<Receipt>(
    "select delivery,sku,units from goods_receipt_lines where po=$1 order by delivery,sku",
    [invoice.po_id],
  );
  const others = await q<OtherInvoice>(
    `select o.supplier,o.status,o.total_paisa::float8 as total_paisa,
 (o.received_at,o.id)<(i.received_at,i.id) as earlier,
 coalesce((select json_agg(json_build_object('sku',l.sku,'qty',l.qty)) from supplier_invoice_lines l
 where (l.org_id,l.invoice_id)=(o.org_id,o.id)),'[]'::json) as lines
 from supplier_invoices i join supplier_invoices o on o.org_id=i.org_id and o.po_id=i.po_id and o.id<>i.id
 where i.id=$1`,
    [id],
  );
  const po = head ? { ...head, lines: poLines } : null;
  const result = match({
    invoice: { ...invoice, lines },
    po,
    receipts,
    others,
    policy,
  });
  return { invoice, lines, po, receipts, result };
}

export async function getInvoiceMatch(q: Query, id: string) {
  const { invoice, lines, po, receipts, result } = await loadMatch(q, id);
  return {
    invoice: invoice.id,
    supplier: invoice.supplier,
    invoice_no: invoice.invoice_no,
    po_id: invoice.po_id,
    invoice_date: invoice.invoice_date,
    status: invoice.status,
    total_paisa: invoice.total_paisa,
    ...result,
    invoice_lines: lines,
    po_status: po?.status ?? null,
    po_lines: po?.lines ?? [],
    receipt_lines: receipts,
    supplier_note: untrusted(invoice.supplier_note),
  };
}
