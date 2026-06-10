# Q6: Symptom to Structured Data

## Key Idea

The AI should act as a **structured data extractor**, not as a doctor.

The input text is:
> "ปวดท้องบิดๆ มา 2 ชั่วโมง กินส้มตำปูปลาร้ามา"

The AI should extract only what the patient explicitly said.

---

## Extracted Facts

The patient explicitly provided:

| Field | Value |
|-------|-------|
| symptom | ปวดท้องบิดๆ |
| duration | 2 ชั่วโมง |
| food history | กินส้มตำปูปลาร้า |

The patient did **not** provide:

- diagnosis
- severity score
- fever status
- vomiting status
- diarrhea status
- medication history
- allergy history

---

## Hallucination Prevention

To prevent hallucination, the prompt must clearly state:

- do not diagnose
- do not infer cause
- do not recommend medication
- do not add missing symptoms
- use null when data is unavailable
- output JSON only

---

## Why Diagnosis Is Null

Even though abdominal pain after eating food may suggest possible clinical concerns, **the patient did not provide enough information for diagnosis**.

Therefore:

```json
"diagnosis": null
```

This prevents the AI from pretending to be a physician, which is apparently necessary because models enjoy wearing tiny imaginary stethoscopes.

---

## JSON Schema

A fixed schema reduces ambiguity and makes the output easier to validate in backend systems.

Recommended fields:

| Field | Type | จุดประสงค์ |
|-------|------|-----------|
| `symptoms` | array | อาการที่ผู้ป่วยบอก |
| `duration` | object | ระยะเวลาของอาการ |
| `food_history` | array | ประวัติทานอาหาร |
| `diagnosis` | null | ห้าม AI วินิจฉัย |
| `recommendation` | null | ห้าม AI แนะนำ |
| `missing_information` | array | ข้อมูลที่ขาด |
| `safety_note` | string | แจ้งว่าไม่ใช่การวินิจฉัย |

---

## Safety Guardrails

The system should validate that:

- output is valid JSON
- `diagnosis` remains null
- `recommendation` remains null
- no extra medical claims are added
- all fields come from patient-provided text

---

## Hallucination vs Extraction

| AI Role | ทำอะไร | ห้ามทำอะไร |
|---------|--------|-----------|
| Extractor ✅ | แปลงข้อความเป็น JSON | วินิจฉัย, เดา, แนะนำ |
| Doctor ❌ | — | ห้าม diagnose, recommend, infer |

**Key point**: AI เป็น extractor ไม่ใช่ doctor

---

## ทำไมต้อง JSON Schema

| Benefit | ผลลัพธ์ |
|---------|--------|
| Standardized output | backend รับประกันได้ |
| Easy validation | ตรวจ schema ได้ |
| Predictable fields | frontend แสดงผลง่าย |
| Null handling | รู้ว่าข้อมูลไหนขาด |
| Audit-friendly | log แล้วเข้าใจง่าย |

---

## Missing Information

AI ต้อง list ข้อมูลที่ขาด เช่น:

- อายุผู้ป่วย
- เพศ
- ตำแหน่งที่ปวดท้อง
- ระดับความรุนแรง
- ไข้/อาเจียน/ถ่ายเหลว
- โรคประจำตัว
- ยาที่ใช้
- ประวัติแพ้

ช่วยให้ clinician รู้ว่าต้องถามอะไรเพิ่ม

