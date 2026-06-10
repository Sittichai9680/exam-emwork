# Q3: Insurance Race Condition

## Key Idea

โค้ดเดิม **อ่าน limit แล้วค่อย update** → race condition เมื่อมี 2 request พร้อมกัน

**วิธีแก้**: Transaction + `SELECT ... FOR UPDATE` → lock row แล้วค่อย操作

---

## 7 ปัญหาที่พบในโค้ดเดิม

### 1. SQL Injection

```sql
-- ❌ โค้ดเดิม: string interpolation
SELECT limit FROM patients WHERE id = ${patientId}

-- ถ้า patientId = "1 OR 1=1" → query เปลี่ยน meaning ทันที
-- ✅ แก้: parameterized query
WHERE id = $1
```

**ทำไมร้ายแรง**: Attacker ควบคุม SQL logic ได้ → อ่าน/แก้/ลบ ข้อมูลทั้งหมด

### 2. Race Condition

```
Request A: READ limit = 1000
Request B: READ limit = 1000          ← อ่านค่าเดียวกัน
Request A: UPDATE limit = 300
Request B: UPDATE limit = 300         ← ไม่รู้ว่า A หักไปแล้ว
Result:    limit = 300  (ควรเป็น -400 ไม่ได้เลย หรือ 300 เท่านั้น)
```

สอง request อ่านค่าเดียวกันก่อนที่ใครจะ update → ตัดเงินซ้ำ

### 3. Lost Update

Request A อ่าน 1000 → หัก 700 → เขียน 300
Request B อ่าน 1000 → หัก 700 → เขียน 300 (ทับ A)

**Lost update** = update ของ A หายไปเพราะ B เขียนทับ

### 4. Missing Transaction

ไม่มี `BEGIN`/`COMMIT`/`ROLLBACK` → ถ้า error ตรงกลาง ข้อมูลอาจอยู่ใน half-state

### 5. No Row-level Locking

ไม่มี `FOR UPDATE` → transaction สองตัวอ่าน row เดียวกันได้พร้อมกัน

### 6. No Rollback/Commit Handling

ไม่มี try/catch → ถ้า error → connection leak + ข้อมูลอาจไม่ consistent

### 7. No Input Validation

ไม่เช็ค `patientId` หรือ `treatmentCost` → อาจส่งค่าแปลกเข้ามา

---

## Transaction ช่วยอะไร

```
BEGIN;
  -- ทุก query ในนี้เป็น "กลุ่มเดียวกัน"
  -- ถ้าสำเร็จทั้งหมด → COMMIT (บันทึกจริง)
  -- ถ้ามีจุดใดจุดหนึ่ง error → ROLLBACK (ย้อนกลับทั้งหมด)
COMMIT;
```

**Analogy**: เหมือนกด "Save All" ใน Word → ถ้า crash ระหว่างทาง ไม่มีอะไรหาย เพราะยังไม่ได้ save จริง

---

## SELECT ... FOR UPDATE ช่วยอะไร

```sql
SELECT insurance_limit FROM patients WHERE id = $1 FOR UPDATE;
```

**ล็อค row นี้ไว้** → request อื่นที่จะอ่าน row เดียวกันต้องรอ

```
Request A: SELECT ... FOR UPDATE → ได้ lock
Request B: SELECT ... FOR UPDATE → รอ... (blocked)
Request A: UPDATE + COMMIT → lock ปล่อย
Request B: ได้ lock → อ่านค่าใหม่ = 300 → 300 < 700 → fail
```

ไม่มี lock → สอง request อ่านค่าเดียวกัน → race condition

---

## ทำไมต้อง Parameterized Query

| แบบ | ตัวอย่าง | ปลอดภัย? |
|-----|---------|----------|
| String interpolation | `WHERE id = ${patientId}` | ❌ SQL Injection |
| Parameterized | `WHERE id = $1` + `[patientId]` | ✅ DB แยก SQL กับ data |

PostgreSQL แยก SQL template กับ parameter values → data ไม่มีทางถูก interpret เป็น SQL

---

## Flow แบบ Step-by-Step

```
1. Validate input
     ↓
2. db.connect() → ได้ client สำหรับ transaction
     ↓
3. BEGIN
     ↓
4. SELECT ... FOR UPDATE → lock row + อ่าน insurance_limit
     ↓
5.  patient ไม่มี? → ROLLBACK, return false
     ↓
6.  limit < treatmentCost? → ROLLBACK, return false
     ↓
7.  UPDATE SET insurance_limit = insurance_limit - treatmentCost
     ↓
8. COMMIT → return true
     ↓
9. catch error → ROLLBACK, throw error
     ↓
10. finally → client.release()
```

---

## Atomic Subtraction

```sql
-- ❌ โค้ดเดิม: คำนวณใน app code
newLimit = p.limit - treatmentCost;
UPDATE SET limit = newLimit;

-- ✅ โค้ดใหม่: คำนวณใน DB
UPDATE SET insurance_limit = insurance_limit - $2
```

**ทำไมดีกว่า**: DB ทำ subtraction เป็น operation เดียว → ไม่ต้องพึ่งค่าที่อ่านมา

ถึงจะมี lock แล้ว atomic subtraction ก็ยังดีกว่า เพราะถ้า logic ซับซ้อนขึ้น (เช่น หักจากหลาย column) ไม่ต้องคำนวณใน app

---

## Isolation / Concurrency

```
Transaction Isolation Level: READ COMMITTED (PostgreSQL default)
+ FOR UPDATE = pessimistic lock

Pessimistic lock = "ล็อคก่อน ค่อยทำ"
Optimistic lock   = "ทำก่อน ค่อยเช็คว่า conflict" (ใช้ version column)

FOR UPDATE = pessimistic → เหมาะกับ financial/insurance ที่ห้าม error
```

---

## Time Complexity

- **BY PRIMARY KEY + FOR UPDATE**: O(1) average (index lookup + row lock)
- **UPDATE by PK**: O(1) average
- **Transaction overhead**: minimal (BEGIN/COMMIT เป็น no-op สำหรับ single statement)

**สำคัญ**: ไม่ใช่ Big-O ที่ยาก แต่เป็น **correctness under concurrency** ที่ยาก
