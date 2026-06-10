type DbClient = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>;
  release?: () => void;
};

type DbPool = {
  connect: () => Promise<DbClient>;
};

export async function claimInsurance(
  db: DbPool,
  patientId: string,
  treatmentCost: number
): Promise<boolean> {
  // ── Input Validation ──
  if (!patientId) {
    throw new Error("patientId is required");
  }
  if (treatmentCost <= 0) {
    throw new Error("treatmentCost must be greater than zero");
  }

  // ── Get dedicated client for transaction ──
  const client = await db.connect();

  try {
    // ── Start Transaction ──
    await client.query("BEGIN");

    // ── Lock the patient row (SELECT ... FOR UPDATE) ──
    // This blocks other transactions from reading the same row
    // until this transaction commits or rolls back.
    const patientResult = await client.query(
      `SELECT insurance_limit
       FROM patients
       WHERE id = $1
       FOR UPDATE`,
      [patientId]
    );

    // ── Patient not found ──
    if (patientResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return false;
    }

    // ── Check if limit is sufficient ──
    const currentLimit = Number(patientResult.rows[0].insurance_limit);

    if (currentLimit < treatmentCost) {
      // Not enough balance → rollback (release the lock)
      await client.query("ROLLBACK");
      return false;
    }

    // ── Deduct using atomic subtraction ──
    // Subtract at DB level instead of calculating in application code.
    // This prevents lost update when two requests process sequentially.
    await client.query(
      `UPDATE patients
       SET insurance_limit = insurance_limit - $2
       WHERE id = $1`,
      [patientId, treatmentCost]
    );

    // ── Commit ──
    await client.query("COMMIT");
    return true;
  } catch (error) {
    // ── Any error → rollback ──
    await client.query("ROLLBACK");
    throw error;
  } finally {
    // ── Always release client back to pool ──
    client.release?.();
  }
}
