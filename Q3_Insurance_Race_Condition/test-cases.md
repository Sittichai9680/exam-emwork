# Test Cases — Insurance Race Condition

## Case 1: Claim สำเร็จเมื่อวงเงินพอ

```
Input:
  patientId = "P001"
  insurance_limit = 1000
  treatmentCost = 300

Steps:
  1. BEGIN
  2. SELECT ... FOR UPDATE → ได้ lock, limit = 1000
  3. 1000 >= 300 → พอ
  4. UPDATE SET insurance_limit = 1000 - 300 = 700
  5. COMMIT

Expected:
  - return true
  - insurance_limit = 700
```

---

## Case 2: Claim fail เมื่อวงเงินไม่พอ

```
Input:
  patientId = "P001"
  insurance_limit = 200
  treatmentCost = 300

Steps:
  1. BEGIN
  2. SELECT ... FOR UPDATE → limit = 200
  3. 200 < 300 → ไม่พอ
  4. ROLLBACK

Expected:
  - return false
  - insurance_limit ยัง = 200
```

---

## Case 3: Concurrent claim 2 requests ต้องไม่ตัดเงินเกินจริง

```
Input:
  insurance_limit = 1000
  Request A: treatmentCost = 700
  Request B: treatmentCost = 700

Scenario (timeline):
  Time 1: Request A → BEGIN → SELECT FOR UPDATE → ได้ lock
  Time 2: Request B → BEGIN → SELECT FOR UPDATE → รอ lock...
  Time 3: Request A → 1000 >= 700 → UPDATE limit = 300 → COMMIT → lock ปล่อย
  Time 4: Request B → ได้ lock → อ่าน limit = 300
  Time 5: Request B → 300 < 700 → ROLLBACK

Expected:
  - Request A: return true, limit = 300
  - Request B: return false, limit = 300
  - ห้าม approve ทั้งคู่ (limit ติดลบ)
  - Final limit = 300
```

**Key**: `FOR UPDATE` บังคับให้ Request B รอ Request A commit ก่อน

---

## Case 4: SQL Injection input ต้องไม่ทำงาน

```
Input:
  patientId = "1' OR '1'='1"
  treatmentCost = 300

Without parameterized query:
  → query จะเป็น WHERE id = 1' OR '1'='1
  → เลือกทุก row → เสียหาย

With parameterized query:
  → PostgreSQL  treat patientId เป็น plain string value
  → WHERE id = $1 with value "1' OR '1'='1"
  → ไม่มี patient with that id → ไม่ match

Expected:
  - query treats patientId as value ไม่ใช่ SQL logic
  - ไม่ select row ที่ไม่ต้องการ
  - return false (patient not found)
```

---

## Case 5: Database error ต้อง rollback

```
Input:
  patientId = "P001"
  insurance_limit = 1000
  treatmentCost = 300
  DB error occurs during UPDATE

Steps:
  1. BEGIN
  2. SELECT ... FOR UPDATE → สำเร็จ
  3. UPDATE → DB error (e.g. disk full, constraint violation)
  4. catch block → ROLLBACK
  5. finally → client.release()

Expected:
  - transaction rollback สำเร็จ
  - insurance_limit ยัง = 1000 (ไม่เปลี่ยน)
  - error ถูก throw ออกไปให้ caller จัดการ
  - client ถูก release กลับ pool (ไม่ leak)
```

---

## Case 6: Patient not found

```
Input:
  patientId = "P999" (ไม่มีใน DB)
  treatmentCost = 300

Steps:
  1. BEGIN
  2. SELECT ... FOR UPDATE → rows = 0
  3. ROLLBACK
  4. return false

Expected:
  - return false
  - ไม่มี update เกิดขึ้น
  - transaction rollback เรียบร้อย
```

---

## Case 7: Input validation — treatmentCost <= 0

```
Input:
  patientId = "P001"
  treatmentCost = -100

Steps:
  1. ไม่ connect DB เลย
  2. throw Error("treatmentCost must be greater than zero")

Expected:
  - throw Error
  - ไม่ touch database
```

---

## Summary

| Test | Scenario | Expected | Rule |
|------|----------|----------|------|
| 1 | limit พอ | ✅ true, limit -= cost | หักสำเร็จ |
| 2 | limit ไม่พอ | ❌ false, limit ไม่เปลี่ยน | ไม่พอ → rollback |
| 3 | concurrent 700+700 จาก 1000 | ✅ ตัวเดียว succeed | FOR UPDATE lock |
| 4 | SQL injection input | ❌ ไม่ execute | parameterized query |
| 5 | DB error during update | ❌ rollback, limit ไม่เปลี่ยน | catch → rollback |
| 6 | patient not found | ❌ false, no update | rows.length === 0 |
| 7 | treatmentCost <= 0 | ❌ throw error | input validation |

---

## สิ่งที่ Exam ตรวจ

| หัวข้อ | ถูกต้องเมื่อ |
|--------|-------------|
| SQL Injection | ไม่มี string interpolation ใน SQL |
| Race Condition | ใช้ SELECT ... FOR UPDATE |
| Lost Update | Atomic subtraction ใน DB |
| Transaction | BEGIN → COMMIT หรือ ROLLBACK |
| Row Locking | FOR UPDATE ทุกครั้งที่อ่านก่อน update |
| Rollback | catch block → ROLLBACK + finally → release |
| Input Validation | เช็ค patientId + treatmentCost ก่อน connect DB |
