import { Pool } from "pg";

const pool = new Pool({
  host: process.env.SUPABASE_DB_HOST || "db.ihszpvfiqfuqqpjgqmhp.supabase.co",
  database: process.env.SUPABASE_DB_NAME || "postgres",
  user: process.env.SUPABASE_DB_USER || "postgres",
  password: process.env.SUPABASE_DB_PASSWORD || "csjmu@2026@python",
  port: Number(process.env.SUPABASE_DB_PORT || 5432),
  ssl: {
    rejectUnauthorized: false,
  },
});

export async function queryDb<T = any>(
  text: string, 
  params?: any[], 
  userId?: string
): Promise<T[]> {
  const client = await pool.connect();
  try {
    if (userId) {
      // Run queries within a local transaction to set RLS credentials
      await client.query("BEGIN");
      await client.query(
        "SELECT set_config('request.jwt.claims', $1, true)",
        [JSON.stringify({ sub: userId, role: "authenticated" })]
      );
      await client.query("SELECT set_config('role', 'authenticated', true)");
      const res = await client.query(text, params);
      await client.query("COMMIT");
      return res.rows;
    } else {
      const res = await client.query(text, params);
      return res.rows;
    }
  } catch (err) {
    if (userId) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackErr) {
        // Ignore rollback errors
      }
    }
    throw err;
  } finally {
    client.release();
  }
}
