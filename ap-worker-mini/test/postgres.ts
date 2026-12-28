import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { readFileSync } from "node:fs";
export default async function setup() {
  const db = await PGlite.create();
  await db.exec(readFileSync("db/migrations/001_inventory.sql", "utf8"));
  await db.exec(readFileSync("db/migrations/002_ap.sql", "utf8"));
  // Test only. Company ids are random and the runtime role cannot insert
  // invoices, so tests seed the current company through this owner function.
  await db.exec(
    "CREATE FUNCTION public.test_seed_ap() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=inventory,pg_catalog AS $seed$ BEGIN\n" +
      readFileSync("db/seed_ap.sql", "utf8") +
      "\nEND $seed$",
  );
  await db.exec("SET ROLE inventory_runtime");
  const server = new PGLiteSocketServer({ db, port: 45432, host: "127.0.0.1" });
  await server.start();
  return async () => {
    await server.stop();
    await db.close();
  };
}
