# Q7: Smart Drug Interaction Checker

## Key Idea

ระบบตรวจสอบปฏิกิริยาระหว่างยาใช้ verified clinical data เป็นแกนหลัก

AI ทำหน้าที่ช่วยสรุปและอธิบายเท่านั้น

ไม่ใช่ source of truth

ไม่ใช่ final decision maker

---

## Main Components

| Component | หน้าที่ |
|-----------|--------|
| Doctor UI | แพทย์สร้าง/แก้ไข prescription |
| Prescription Service | จัดการ prescription + extract drug list |
| Drug Interaction Service | ตรวจ drug pair ทุกคู่ |
| Clinical Rule Engine | ตรวจ interaction rules จาก verified database |
| Verified Drug Database | source of truth สำหรับ drug interactions |
| Retrieval / RAG Service | ดึง official drug references |
| AI Model | สรุป interaction ให้เข้าใจง่าย |
| Confidence Gate | ตัดสินว่า output ปลอดภัยพอจะแสดงหรือไม่ |
| Pharmacist Review Queue | ส่งเคสที่ confidence ต่ำให้ review |
| Audit Log | บันทึกทุก action |
| Notification Service | แจ้งเตือนแพทย์/เภสัชกร |

---

## Workflow

```
1. Doctor creates prescription
     ↓
2. Prescription Service extracts drug list
     ↓
3. Drug Interaction Service ตรวจ drug pair ทุกคู่
     ↓
4. Clinical Rule Engine ตรวจ verified interaction rules
     ↓
5. RAG Service ดึง trusted references จาก verified drug database
     ↓
6. AI Model สรุปผลเป็น language ที่แพทย์เข้าใจง่าย
     ↓
7. Confidence Gate ตรวจ confidence + source quality
     ↓
8. แสดง warning หรือ escalate ไป pharmacist
     ↓
9. ทุก action เขียน audit log
```

---

## Risk Levels

| Severity | ความหมาย | ระบบตอบสนอง |
|----------|----------|-------------|
| none | ไม่มี interaction | แสดงปกติ |
| minor | อาจมีผลเล็กน้อย | แสดง warning |
| moderate | ควรระวัง | ต้อง doctor acknowledgement |
| major | อันตราย | ต้อง doctor reason + pharmacist review |
| contraindicated | ห้ามใช้ร่วมกัน | Hard stop by default |

---

## Confidence Gate

Confidence Gate ตรวจ 4 อย่าง:

| Check | จุดประสงค์ |
|-------|-----------|
| rule match confidence | interaction มี rule รองรับหรือไม่ |
| source availability | มี verified source หรือไม่ |
| AI answer match | AI output ตรงกับ retrieved evidence หรือไม่ |
| severity level | severity สูงหรือไม่ |

ถ้าทุก check ผ่าน → แสดง warning พร้อม source

ถ้า check ใดไม่ผ่าน → escalate

---

## Low Confidence Behavior

ถ้า AI ไม่มั่นใจ:

- ❌ ไม่แสดง definitive advice
- ✅ แสดง uncertainty ชัดเจน
- ✅ ส่งไป pharmacist review
- ✅ ต้อง human confirmation ก่อน dispensing

---

## High Severity Behavior

ถ้า interaction รุนแรง (major / contraindicated):

- ❌ Block default submission
- ✅ ต้อง pharmacist หรือ senior doctor approval
- ✅ ต้อง override reason
- ✅ บันทึก audit log

---

## Source of Truth

```
Verified Drug Database + Clinical Rule Engine
              ↑
        Source of Truth
              ↓
         AI explains
              ↓
        Human decides
```

AI ไม่ใช่ source of truth

AI อธิบายข้อมูลจาก verified database

Human เป็นคนตัดสินใจสุดท้าย

---

## Auditability

ทุก interaction check ต้อง log:

- ใครตรวจ (doctor_id)
- ผู้ป่วยคนไหน (patient_id)
- prescription ไหน (prescription_id)
- ยาอะไรบ้าง (drug pairs)
- ผลเป็นอย่างไร (interaction result)
- severity ระดับไหน
- confidence score เท่าไหร่
- source อะไร
- AI output อะไร
- ใครเป็นคน action
- override reason ถ้ามี

**เพราะ clinical decision ต้อง review ได้เสมอ**

---

## บทบาทของ AI

| AI ทำได้ | AI ห้ามทำ |
|---------|----------|
| สรุป interaction | approve/reject prescription |
| อธิบาย severity | ตัดสินใจแทนแพทย์ |
| แสดง source | เดา interaction |
| แสดง confidence | แนะนำยาเอง |
| แจ้ง uncertainty | override rule engine |

**AI เป็น assistant สำหรับสรุปและอธิบาย ไม่ใช่ผู้ตัดสิน**

---

## Final Principle

Drug Database + Rule Engine = ข้อมูลจริง

AI = ผู้ช่วยสรุป

Human = ผู้ตัดสินใจ

Audit Log = หลักฐานเสมอ

เพราะ "the model sounded confident" ไม่ใช่ medical safety strategy

