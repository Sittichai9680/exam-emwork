# Test Cases — Doctor's Availability SQL

## Test Data Setup

```sql
-- หมอ 3 คน
INSERT INTO doctors VALUES (1, 'Dr. Somchai', 'Cardiology', TRUE);
INSERT INTO doctors VALUES (2, 'Dr. Ploy',    'Neurology', TRUE);
INSERT INTO doctors VALUES (3, 'Dr. Bank',    'General',   TRUE);

-- Requested slot: 2026-03-19 10:00 - 11:00
```

---

## Test Case 1: หมอไม่มีนัด → แสดงผล

```sql
-- Dr. Somchai: ไม่มี appointment, ไม่มี shift
-- Expected: Dr. Somchai อยู่ในผลลัพธ์
```

**Rule**: ไม่มี confirmed appointment + ไม่มี break → ว่าง

---

## Test Case 2: หมอมี confirmed appointment 10:00-11:00 → ไม่แสดง

```sql
INSERT INTO appointments VALUES (1, 1, 101,
    '2026-03-19 10:00:00', '2026-03-19 11:00:00', 'confirmed');

-- Dr. Somchai: start < req_end (10:00 < 11:00) ✅
--              end > req_start (11:00 > 10:00)  ✅
--              → overlap → ไม่ว่าง
-- Expected: Dr. Somchai ไม่อยู่ในผลลัพธ์
```

**Rule**: overlap logic จับนัดตรงช่วงพอดี

---

## Test Case 3: หมอมี appointment 09:30-10:30 → ไม่แสดง

```sql
INSERT INTO appointments VALUES (2, 1, 102,
    '2026-03-19 09:30:00', '2026-03-19 10:30:00', 'confirmed');

-- Dr. Somchai: start (09:30) < req_end (11:00)   ✅
--              end   (10:30) > req_start (10:00)  ✅
--              → overlap (นัดล้นมาถึง 10:00)
-- Expected: Dr. Somchai ไม่อยู่ในผลลัพธ์
```

**Rule**: นัดก่อนหน้ากินเวลาล้นมา overlap → ไม่ว่าง

---

## Test Case 4: หมอมี cancelled appointment ช่วงเดียวกัน → ยังแสดง

```sql
INSERT INTO appointments VALUES (3, 1, 103,
    '2026-03-19 10:00:00', '2026-03-09 11:00:00', 'cancelled');

-- Dr. Somchai: status = 'cancelled' → NOT EXISTS ไม่จับ
-- Expected: Dr. Somchai อยู่ในผลลัพธ์
```

**Rule**: กรองเฉพาะ status = 'confirmed'

---

## Test Case 5: หมอพักกะ 10:00-10:30 → ไม่แสดง

```sql
INSERT INTO doctor_shifts VALUES (1, 1, '2026-03-19',
    '08:00', '17:00', '10:00', '10:30', TRUE);

-- Dr. Somchai: break_start (10:00) < req_end (11:00)  ✅
--              break_end   (10:30) > req_start (10:00) ✅
--              → break overlap → ไม่ว่าง
-- Expected: Dr. Somchai ไม่อยู่ในผลลัพธ์
```

**Rule**: break time overlap → ไม่ว่าง

---

## Test Case 6: หมอมีนัด 11:00-12:00 → ยังแสดง

```sql
INSERT INTO appointments VALUES (4, 1, 104,
    '2026-03-19 11:00:00', '2026-03-19 12:00:00', 'confirmed');

-- Dr. Somchai: start (11:00) < req_end (11:00)  → FALSE (11:00 < 11:00 ไม่จริง)
--              → ไม่ overlap
-- Expected: Dr. Somchai อยู่ในผลลัพธ์
```

**Rule**: นัดหลัง 11:00 พอดี → ไม่ overlap → ว่าง

---

## Summary

| Test | Scenario | Expected | Rule |
|------|----------|----------|------|
| 1 | ไม่มีนัด | ✅ แสดง | ว่าง |
| 2 | confirmed 10:00-11:00 | ❌ ไม่แสดง | overlap |
| 3 | confirmed 09:30-10:30 | ❌ ไม่แสดง | overlap ล้นมา |
| 4 | cancelled 10:00-11:00 | ✅ แสดง | status ≠ confirmed |
| 5 | break 10:00-10:30 | ❌ ไม่แสดง | break overlap |
| 6 | confirmed 11:00-12:00 | ✅ แสดง | ไม่ overlap |
