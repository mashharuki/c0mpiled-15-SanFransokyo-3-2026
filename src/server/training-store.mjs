import awsCa from "aws-ssl-profiles";
import pg from "pg";

const limit = 20;

export function databasePool() {
  const pool = new pg.Pool({
    max: 3,
    connectionTimeoutMillis: 5000,
    ssl:
      process.env.CONVERGE_RDS_TLS === "1"
        ? { ca: awsCa.ca, rejectUnauthorized: true }
        : undefined,
  });
  pool.on("error", () => console.error("Idle PostgreSQL connection closed."));
  return pool;
}

export function memoryTrainingRuns() {
  const runs = [];
  return {
    list: () => runs.slice(),
    save(run) {
      runs.unshift(run);
      if (runs.length > limit) runs.pop();
    },
  };
}

// One row per shared reviewer workspace. UPDATE takes a row lock, so two
// concurrent submissions each prepend to the last committed history.
export function postgresTrainingRuns(pool) {
  return {
    async list() {
      const { rows } = await pool.query(
        "SELECT runs FROM public.training_history WHERE workspace = 'reviewer'",
      );
      return rows[0].runs;
    },
    async save(run) {
      const result = await pool.query(
        "UPDATE public.training_history SET runs = jsonb_path_query_array(jsonb_build_array($1::jsonb) || runs, $2::jsonpath) WHERE workspace = 'reviewer'",
        [JSON.stringify(run), `$[0 to ${limit - 1}]`],
      );
      if (result.rowCount !== 1) throw new Error("Reviewer workspace missing");
    },
  };
}
