# Allergy Safety Workflow

## Step 1: Doctor selects drug

Doctor creates a prescription and adds drug items.

System รับ prescription_id + drug_id + dosage + frequency + duration_days

---

## Step 2: System checks allergy records

```sql
SELECT EXISTS (
    SELECT 1 FROM drug_allergies
    WHERE patient_id = :patient_id
      AND drug_id = :drug_id
      AND is_active = TRUE
) AS has_allergy;
```

---

## Step 3: If no allergy found

Prescription item ถูกบันทึกปกติ ไม่มี warning

---

## Step 4: If allergy found — HIGH SEVERITY ALERT

System แสดง alert:

```
⚠️ DRUG ALLERGY WARNING ⚠️

Patient:    [ชื่อผู้ป่วย]
Drug:       [ชื่อยา]
Reaction:   [ex. Anaphylaxis]
Severity:   [ex. LIFE_THREATENING]
Recorded:   [วันที่บันทึก]
Recorded by: [ชื่อแพทย์]

⛔ SUBMISSION BLOCKED BY DEFAULT
```

---

## Step 5: Default block

Prescription item **ไม่สามารถ submit ได้**

ถ้าแพทย์ไม่ได้ override → INSERT จะถูก trigger block ด้วย `RAISE EXCEPTION`

**สำคัญ**: ไม่ใช่แค่ UI block — database trigger block ด้วย

---

## Step 6: Override flow

### Who can override

| Role | Override ได้ |
|------|-------------|
| `attending_doctor` | ✅ |
| `pharmacist` | ✅ |
| `medical_director` | ✅ |
| `doctor` | ❌ ไม่มีสิทธิ์ override |

### Override requirements

| Requirement | ความสำคัญ |
|-------------|----------|
| Clinical reason | ทำไมถึงต้องสั่งยานี้แม้ผู้ป่วยแพ้ |
| Risk acknowledgement | แพทย์รับรู้ความเสี่ยงแล้ว |
| Second verifier | สำหรับ severe/life_threatening |
| Timestamp | เมื่อไหร่ |
| User identity | ใครเป็นคน override |

---

## Step 7: Audit log

System เขียน `allergy_override_audits` record:

```sql
INSERT INTO allergy_override_audits (
    id, prescription_id, patient_id, drug_id,
    overridden_by, override_reason, risk_acknowledged,
    second_verified_by, created_at
) VALUES (
    :id, :prescription_id, :patient_id, :drug_id,
    :overridden_by, :override_reason, TRUE,
    :second_verified_by, CURRENT_TIMESTAMP
);
```

แล้ว INSERT prescription_items พร้อม `override_audit_id` อ้างอิง record นี้

---

## Step 8: Pharmacist review

Prescription status เปลี่ยนเป็น `pending_review`

Pharmacist ต้อง review ก่อน dispense

---

## Step 9: Final display

Prescription record แสดง:

- ยาที่สั่ง
- Allergy warning (ถ้ามี)
- Override status (ถ้ามี)
- Audit trail

**ข้อมูลความเสี่ยงต้อง visible** — ไม่ซ่อนใน database row
