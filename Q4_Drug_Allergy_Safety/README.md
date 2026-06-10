# Q4: Drug Allergy & Safety Design

## Key Idea

ระบบต้องป้องกันไม่ให้แพทย์สั่งยาที่ผู้ป่วยแพ้ **ที่ database level** ไม่ใช่แค่ frontend alert

Frontend alert ถูก bypass ได้ — ผ่าน API, import job, integration, หรือคนกดข้าม

**Database trigger คือ safety net สุดท้าย** — เขียน data ไม่ได้ถ้าไม่ผ่าน rule

---

## Data Model

### drug_allergies

เก็บประวัติแพ้ยาของผู้ป่วย

| Field | ความสำคัญ |
|-------|----------|
| patient_id | ผู้ป่วยคนไหน |
| drug_id | แพ้ยาตัวไหน |
| reaction | ปฏิกิริยา是什么 (ex. anaphylaxis, rash, swelling) |
| severity | mild / moderate / severe / life_threatening |
| recorded_by | ใครเป็นคนบันทึก |
| is_active | ยัง active อยู่ไหม (soft delete) |

**Constraint**: `UNIQUE (patient_id, drug_id)` — กัน record ซ้ำ

### prescriptions

เก็บ header ของใบสั่งยา

| Field | ความสำคัญ |
|-------|----------|
| patient_id | สั่งให้ใคร |
| doctor_id | ใครเป็นคนสั่ง |
| status | draft → pending_review → approved → cancelled |

### prescription_items

เก็บรายการยาแต่ละตัวในใบสั่งยา

| Field | ความสำคัญ |
|-------|----------|
| prescription_id | อยู่ในใบสั่งยาไหน |
| drug_id | ยาตัวไหน |
| dosage | ขนาด (เช่น 500mg) |
| frequency | ความถี่ (เช่น 3 times/day) |
| duration_days | กี่วัน |
| override_audit_id | FK → override audit (ถ้ามี) |

### allergy_override_audits

เก็บหลักฐานการ override กรณีจำเป็นต้องสั่งยาที่ผู้ป่วยแพ้

| Field | ความสำคัญ |
|-------|----------|
| prescription_id | อ้างอิงใบสั่งยา |
| patient_id | ผู้ป่วย |
| drug_id | ยาที่แพ้ |
| overridden_by | ใคร override |
| override_reason | เหตุผลทางการแพทย์ |
| risk_acknowledged | ยอมรับความเสี่ยงแล้ว |
| second_verified_by | second opinion (สำหรับ severe/life_threatening) |
| created_at | เวลาที่ override |

---

## Database Protection

### Trigger Function: `prevent_allergy_prescription()`

ทุกครั้งที่ INSERT หรือ UPDATE `prescription_items`:

```
1. หา patient_id จาก prescription header
       ↓
2. ตรวจ drug_allergies → มี active allergy ไหม
       ↓
3. ไม่มี → ผ่าน
   มี → ตรวจ override audit
       ↓
4. มี valid override → ผ่าน
   ไม่มี → RAISE EXCEPTION → block
```

**สำคัญ**: นี่คือ **database-level protection** — ไม่ว่าจะ INSERT ผ่าน app, API, direct SQL, หรือ import job trigger ก็ตรวจทุกครั้ง

---

## ทำไมต้อง Database-Level Protection

| Protection Layer | ป้องกันอะไร | bypass ได้ไหม |
|-----------------|-----------|-------------|
| Frontend alert | คนกดเร็วๆ | ✅ bypass ได้ (API call, import) |
| Backend validation | Developer bug | ✅ bypass ได้ (direct SQL, migration) |
| Database trigger ✅ | ทุกช่องทาง | ❌ ไม่มีทาง bypass |

**Hospital system ไม่ควรพึ่งแค่ frontend** — ข้อผิดพลาด = ชีวิตคน

---

## Override Policy

**Default: HARD BLOCK**

 Override ได้เฉพาะ:

| Condition | รายละเอียด |
|-----------|-----------|
| Authorized role | `attending_doctor`, `pharmacist`, `medical_director` |
| Override reason | ต้องใส่เหตุผลทางการแพทย์ |
| Risk acknowledgement | ต้องรับรู้ความเสี่ยง (risk_acknowledged = TRUE) |
| Second verification | สำหรับ severe/life_threatening ต้องมี second verifier |
| Audit log | บันทึกถาวร ไม่ลบ |

---

## Patient Safety

```
Patient Safety = Database Integrity + Audit Trail + RBAC

1. Database Integrity
   - Trigger ตรวจทุกครั้งก่อนบันทึก
   - ไม่มีทาง bypass

2. Audit Trail
   - Override ทุกครั้งมี record
   - ใคร override, เมื่อไหร่, ทำไม, ใคร verify

3. RBAC
   - เฉพาะ role ที่ได้รับอนุญาตเท่านั้น
   - ไม่ใช่ใครก็ override ได้
```

---

## Trade-off

```
Hard Block (ไม่มี override)
  ✅ ปลอดภัยสุด
  ❌ กรณีฉุกเฉินทางการแพทย์ → แพทย์ช่วยผู้ป่วยไม่ได้

Hard Block + Controlled Override
  ✅ ปลอดภัย + มีทางออกสำหรับกรณีจำเป็น
  ✅ Override ต้องมีเหตุผล + ยอมรับความเสี่ยง + second opinion
  ✅ Audit log ตรวจสอบได้
```

**โรงพยาบาลต้องมี override** — เพราะกรณีฉุกเฉินมีจริง แต่ override ต้อง **deliberate, logged, reviewable**

---

## Time Complexity

- **Trigger check (allergy lookup)**: O(log n) — ใช้ composite index `(patient_id, drug_id)`
- **Override validation**: O(log n) — ใช้ index `(prescription_id, patient_id, drug_id)`
- **INSERT/UPDATE**: O(log n) — index-based lookup
- **ไม่มี full table scan** ถ้ามี index ถูกต้อง
