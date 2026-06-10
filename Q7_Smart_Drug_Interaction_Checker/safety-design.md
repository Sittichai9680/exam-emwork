# Safety First Design — Drug Interaction Checker

## Core Rule

AI must never be the final decision maker.

The system uses AI only to summarize verified information from trusted drug databases and clinical rules.

---

## AI Boundary

| AI ทำได้ | AI ห้ามทำ |
|---------|----------|
| สรุป interaction | approve/reject prescription |
| อธิบาย severity | ตัดสินใจแทนแพทย์ |
| แสดง confidence score | เดา interaction |
| แสดง source citation | แนะนำยาเอง |
| แจ้งว่าไม่มั่นใจ | override rule engine |

**Key point**: AI เป็นผู้ช่วย ไม่ใช่ผู้ตัดสิน

---

## Confidence Handling

### High Confidence

ถ้า AI confidence สูง และ interaction มี verified source รองรับ:

- แสดง interaction warning
- แสดง severity level
- แสดง source/reference
- แสดง recommended clinical action จาก rule base

### Low Confidence

ถ้า AI confidence ต่ำ:

- ❌ ไม่แสดง definitive advice
- ✅ แสดง "insufficient confidence"
- ✅ ส่งไป pharmacist review queue
- ✅ แจ้งแพทย์ว่าต้อง manual review

```
IF ai_confidence < 0.7:
    display "insufficient confidence for automated recommendation"
    route_to_pharmacist_review()
    log(confidence_low, drug_pair, ai_output)
```

---

## Severity Handling

### Minor

- แสดง warning เฉพาะ
- ไม่ block

### Moderate

- แสดง warning
- ต้อง doctor acknowledgement

### Major

- แสดง warning
- ต้อง doctor reason
- ต้อง pharmacist review

### Contraindicated

- **Hard stop by default**
- Override ได้เฉพาะ authorized role
- ต้อง documented reason
- บันทึก audit log

```
IF severity = 'contraindicated':
    block_prescription()
    require(pharmacist_approval)
    require(documented_reason)
    log(hard_stop, drug_pair, doctor_id, timestamp)
```

---

## Human-in-the-Loop

Pharmacist หรือ senior doctor ต้อง review เมื่อ:

| Condition | เหตุผล |
|-----------|--------|
| AI confidence ต่ำ | ข้อมูลไม่พอสำหรับ automated decision |
| interaction severity สูง | ผลกระทบต่อผู้ป่วยมาก |
| drug database มี conflicting references | ข้อมูลขัดแย้ง |
| AI output ไม่มี verified source | ไม่รู้ว่า AI เดาหรือจริง |
| patient มี special risk factors | ต้อง consideration เพิ่ม |

---

## Override Policy

Override ต้องมี:

| Requirement | จุดประสงค์ |
|-------------|-----------|
| authorized role | เฉพาะ role ที่ได้รับอนุญาต |
| clinical reason | ทำไมถึง override |
| risk acknowledgement | เข้าใจความเสี่ยง |
| timestamp | เมื่อไหร่ |
| user identity | ใครเป็นคน override |
| linked prescription | prescription ไหน |
| audit log | หลักฐาน |

```
Override requires:
  role IN ('pharmacist', 'senior_doctor')
  AND reason IS NOT NULL
  AND risk_acknowledged = true
  AND audit_log_written = true
```

---

## Fail-Safe Behavior

เมื่อ system ไม่แน่ใจ → เลือก safety

| Condition | Action |
|-----------|--------|
| ไม่มี source | ไม่แสดง recommendation |
| low confidence | escalate ไป human |
| severe interaction | hard stop |
| system error | block หรือ require manual review |
| drug database ไม่ available | ห้าม rely on AI-only output |

**Fail-safe คือ default**

```
WHEN uncertain:
  DO NOT guess
  DO NOT show AI-only recommendation
  DO escalate to human
  DO log uncertainty
```

Because "the model sounded confident" is not a medical safety strategy. Tragic, I know.

---

## Source Citation

ทุก interaction warning ต้องแสดง:

| Field | จุดประสงค์ |
|-------|-----------|
| drug pair | ยาคู่ไหน |
| severity | ระดับไหน |
| mechanism | ทำไม interaction เกิด |
| reference source | จากฐานข้อมูลไหน |
| confidence score | AI มั่นใจแค่ไหน |
| rule engine match | rule engine ยืนยันหรือไม่ |

ถ้าไม่มี source → ไม่แสดง warning นั้น

---

## Audit Trail

Log ทุก interaction check:

| Field | จุดประสงค์ |
|-------|-----------|
| doctor_id | ใครสั่งยา |
| patient_id | ผู้ป่วยคนไหน |
| prescription_id | prescription ไหน |
| drugs checked | ตรวจยาคู่ไหนบ้าง |
| interaction result | พบ interaction หรือไม่ |
| severity | ระดับไหน |
| confidence score | เท่าไหร่ |
| source references | จากฐานข้อมูลไหน |
| AI output | AI สรุปว่าอะไร |
| user action | doctor ทำอะไรต่อ |
| override reason | ถ้า override ทำไม |
| reviewer identity | ใครเป็นคน review |
| timestamp | เมื่อไหร่ |

**Audit logs ต้อง tamper-resistant** — ห้ามแก้ไขหรือลบ

---

## Monitoring

Track อย่างต่อเนื่อง:

| Metric | จุดประสงค์ |
|--------|-----------|
| false positives | AI เตือนเกินจริงบ่อยแค่ไหน |
| false negatives | AI พลาด interaction จริงบ่อยแค่ไหน |
| override frequency | มี override เยอะแค่ไหน |
| pharmacist review time | review ใช้เวลานานแค่ไหน |
| model uncertainty rate | AI ไม่มั่นใจบ่อยแค่ไหน |
| missing drug references | drug ไหนไม่มีข้อมูล |
| incident reports | มี incident ไหม |

ถ้า false negative สูง → ต้อง retrain หรือ recheck rule engine

ถ้า override frequency สูง → ต้อง review threshold

---

## Role-Based Approval

| Role | Action |
|------|--------|
| doctor | create prescription, acknowledge warning |
| pharmacist | review escalated cases, approve override |
| senior doctor | approve contraindicated override |
| system admin | manage rule engine, monitor metrics |

**Least privilege**: แต่ละ role ทำได้เท่าที่จำเป็น

---

## Summary

| Principle | การนำไปใช้ |
|-----------|-----------|
| Drug database + Rule engine first | source of truth |
| AI second | สรุปและอธิบายเท่านั้น |
| Human for uncertainty | pharmacist review เมื่อไม่มั่นใจ |
| Hard stop for severe | contraindicated = block default |
| Audit log always | ทุก action บันทึก |
| Fail-safe default | ไม่แน่ใจ → escalate |

The safest design is:

```
Drug Database + Rule Engine = truth
AI = explanation
Human = decision
Audit Log = evidence
```
