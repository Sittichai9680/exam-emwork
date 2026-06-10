-- ============================================================
-- Doctor's Availability Query
-- หาแพทย์ที่ว่างในวันที่ 2026-03-19 ช่วง 10:00 - 11:00
-- ============================================================

WITH requested_slot AS (
    SELECT
        TIMESTAMP '2026-03-19 10:00:00' AS requested_start,
        TIMESTAMP '2026-03-19 11:00:00' AS requested_end,
        DATE '2026-03-19'                AS requested_date
)
SELECT
    d.id,
    d.name,
    d.specialty
FROM doctors d
CROSS JOIN requested_slot rs
WHERE d.is_active = TRUE
  -- ── Rule 1: ไม่มี confirmed appointment ที่ overlap ──
  AND NOT EXISTS (
      SELECT 1
      FROM appointments a
      WHERE a.doctor_id  = d.id
        AND a.status     = 'confirmed'
        AND a.start_time <  rs.requested_end   -- overlap logic
        AND a.end_time   >  rs.requested_start
  )
  -- ── Rule 2: ไม่ได้อยู่ในช่วงพักกะ ──
  AND NOT EXISTS (
      SELECT 1
      FROM doctor_shifts ds
      WHERE ds.doctor_id  = d.id
        AND ds.shift_date = rs.requested_date
        AND ds.is_active  = TRUE
        AND ds.break_start < TIME '11:00:00'   -- break overlap
        AND ds.break_end   > TIME '10:00:00'
  )
ORDER BY d.name;
