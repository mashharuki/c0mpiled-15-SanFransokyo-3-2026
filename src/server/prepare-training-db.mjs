import { databasePool } from "./training-store.mjs";

const pool = databasePool();
const client = await pool.connect();
try {
  const password = process.env.CONVERGE_APP_PASSWORD;
  if (!password) throw new Error("Missing database application credential");
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(4173001)");
  const existing = await client.query(
    "SELECT 1 FROM pg_roles WHERE rolname = 'converge_app'",
  );
  // PostgreSQL role DDL cannot bind a password directly. Quote it on the server.
  const { rows } = await client.query(
    "SELECT format('%s ROLE converge_app LOGIN PASSWORD %L', $1::text, $2::text) AS statement",
    [existing.rowCount ? "ALTER" : "CREATE", password],
  );
  await client.query(rows[0].statement);
  await client.query(
    "CREATE TABLE IF NOT EXISTS public.training_history (workspace text PRIMARY KEY, runs jsonb NOT NULL)",
  );
  await client.query(
    "INSERT INTO public.training_history VALUES ('reviewer', '[]') ON CONFLICT DO NOTHING",
  );
  await client.query("GRANT USAGE ON SCHEMA public TO converge_app");
  await client.query(
    "GRANT SELECT, UPDATE (runs) ON public.training_history TO converge_app",
  );
  await client.query("COMMIT");
} catch {
  await client.query("ROLLBACK");
  throw new Error("Training database initialization failed");
} finally {
  client.release();
  await pool.end();
}
