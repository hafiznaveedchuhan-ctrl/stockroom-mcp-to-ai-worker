-- Accounts payable tables. Run once, after 001, as the migration owner.
BEGIN;
SET LOCAL search_path=inventory,pg_catalog;
-- Identifiers on an invoice are supplier-written, so their characters are limited here.
-- po_id has no foreign key: an invoice for an unknown PO must be stored, then held.
CREATE TABLE supplier_invoices(
 org_id text NOT NULL DEFAULT current_setting('app.tenant_id'),
 id text NOT NULL DEFAULT 'AP-'||gen_random_uuid(),
 supplier text NOT NULL CHECK(supplier ~ '^[^<>[:cntrl:]]{1,80}$'),
 invoice_no text NOT NULL CHECK(invoice_no ~ '^[A-Za-z0-9._/-]{1,40}$'),
 po_id text NOT NULL CHECK(po_id ~ '^[A-Za-z0-9._/-]{1,80}$'),
 invoice_date date NOT NULL,
 total_paisa bigint NOT NULL CHECK(total_paisa BETWEEN 0 AND 9007199254740991),
 supplier_note text NOT NULL DEFAULT '' CHECK(length(supplier_note)<=2000),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','settled','held','approved','rejected')),
 received_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(org_id,id),UNIQUE(org_id,supplier,invoice_no));
CREATE TABLE supplier_invoice_lines(
 org_id text NOT NULL DEFAULT current_setting('app.tenant_id'),
 invoice_id text NOT NULL,line_no int NOT NULL CHECK(line_no>0),
 sku text NOT NULL CHECK(sku ~ '^[A-Za-z0-9_-]{1,40}$'),
 qty int NOT NULL CHECK(qty BETWEEN 1 AND 1000000),
 unit_price_paisa int NOT NULL CHECK(unit_price_paisa BETWEEN 0 AND 10000000),
 PRIMARY KEY(org_id,invoice_id,line_no),FOREIGN KEY(org_id,invoice_id) REFERENCES supplier_invoices);
CREATE TABLE ap_policies(
 org_id text PRIMARY KEY DEFAULT current_setting('app.tenant_id'),
 price_tolerance_paisa int NOT NULL CHECK(price_tolerance_paisa>=0),
 qty_tolerance int NOT NULL CHECK(qty_tolerance>=0),
 auto_settle_limit_paisa bigint NOT NULL CHECK(auto_settle_limit_paisa BETWEEN 0 AND 9007199254740991));
CREATE TABLE ap_decisions(
 org_id text NOT NULL DEFAULT current_setting('app.tenant_id'),
 id bigint GENERATED ALWAYS AS IDENTITY,invoice_id text NOT NULL,
 decision text NOT NULL CHECK(decision IN ('settled','held','approved','rejected')),
 reason text NOT NULL,decided_by text NOT NULL DEFAULT current_setting('app.actor'),
 idempotency_key text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(org_id,id),UNIQUE(org_id,idempotency_key),UNIQUE(org_id,invoice_id,decision),
 FOREIGN KEY(org_id,invoice_id) REFERENCES supplier_invoices);
CREATE TABLE worker_runs(
 org_id text NOT NULL DEFAULT current_setting('app.tenant_id'),run_id text NOT NULL,
 started_at timestamptz NOT NULL,ended_at timestamptz NOT NULL,
 stop_reason text NOT NULL CHECK(stop_reason IN ('finished','turn_limit','cost_cap','time_limit','model_declined','failed')),
 turns int NOT NULL CHECK(turns>=0),
 input_tokens bigint NOT NULL CHECK(input_tokens>=0),output_tokens bigint NOT NULL CHECK(output_tokens>=0),
 cost_micro_usd bigint NOT NULL CHECK(cost_micro_usd>=0),
 invoices_seen int NOT NULL CHECK(invoices_seen>=0),invoices_settled int NOT NULL CHECK(invoices_settled>=0),
 invoices_held int NOT NULL CHECK(invoices_held>=0),
 PRIMARY KEY(org_id,run_id),CHECK(ended_at>=started_at));
CREATE INDEX open_invoices ON supplier_invoices(org_id,status,received_at);
CREATE INDEX invoices_by_po ON supplier_invoices(org_id,po_id);
-- Only these five tables: 001 already gave its own tables a policy.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['supplier_invoices','supplier_invoice_lines','ap_policies','ap_decisions','worker_runs'] LOOP
 EXECUTE format('ALTER TABLE inventory.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE inventory.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format($sql$CREATE POLICY tenant ON inventory.%I USING(org_id=current_setting('app.tenant_id',true)) WITH CHECK(org_id=current_setting('app.tenant_id',true))$sql$,t);
 END LOOP;
END $$;
GRANT SELECT ON supplier_invoices,supplier_invoice_lines,ap_policies,ap_decisions,worker_runs TO inventory_runtime;
GRANT UPDATE(status) ON supplier_invoices TO inventory_runtime;
-- Column list on purpose: who decided and when always come from the session, never from a caller.
GRANT INSERT(invoice_id,decision,reason,idempotency_key) ON ap_decisions TO inventory_runtime;
GRANT INSERT ON worker_runs TO inventory_runtime;
COMMIT;
