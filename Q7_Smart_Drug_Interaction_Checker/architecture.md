# Q7 Architecture: Smart Drug Interaction Checker

## System Diagram

```mermaid
flowchart TD
    A[Doctor UI] --> B[Prescription Service]
    B --> C[Drug Interaction Service]
    C --> D[Clinical Rule Engine]
    D --> E[Verified Drug Database]
    C --> F[Retrieval / RAG Service]
    F --> E
    F --> G[Clinical References]
    C --> H[AI Model]
    F --> H
    H --> I[Confidence Gate]
    D --> I
    I -->|High confidence + known rule| J[Show Warning to Doctor]
    I -->|Low confidence| K[Pharmacist Review Queue]
    I -->|Severe interaction| L[Hard Stop / Approval Required]
    J --> M[Doctor Decision]
    K --> N[Pharmacist Review]
    L --> N
    M --> O[Audit Log]
    N --> O
    C --> O
    J --> P[Notification Service]
    K --> P
    L --> P
```

---

## Components

| Component | หน้าที่ |
|-----------|--------|
| Doctor UI | แพทย์สร้าง/แก้ไข prescription |
| Prescription Service | extract drug list จาก prescription |
| Drug Interaction Service | ตรวจ drug pair ทุกคู่ |
| Clinical Rule Engine | ตรวจ interaction rules |
| Verified Drug Database | source of truth สำหรับ interactions |
| Retrieval / RAG Service | ดึง official drug references |
| AI Model | สรุป interaction ให้เข้าใจง่าย |
| Confidence Gate | ตัดสิน confidence + source quality |
| Pharmacist Review Queue | ส่งเคส confidence ต่ำให้ review |
| Audit Log | บันทึกทุก action |
| Notification Service | แจ้งเตือนแพทย์/เภสัชกร |

---

## Read Flow

1. Doctor creates or edits prescription.
2. Prescription Service extracts drug list.
3. Drug Interaction Service sends drug pairs to Clinical Rule Engine.
4. Rule Engine checks verified drug database.
5. Retrieval service fetches official drug references.
6. AI Model summarizes the interaction in readable language.
7. Confidence Gate checks:
   - rule match confidence
   - source availability
   - model confidence
   - severity level
8. System displays warning or escalates to pharmacist.
9. Every action is written to audit log.

---

## Key Principle

```
Verified Drug Database + Clinical Rule Engine = Source of Truth
AI = Explains and summarizes
Human = Makes the final clinical decision
```

The AI does not make the final clinical decision.

---

## Confidence Gate Logic

```
Input:
  - interaction found in rule engine? (yes/no)
  - source reference available? (yes/no)
  - AI confidence score (0-1)
  - interaction severity level

Logic:
  IF rule_engine_match = true
     AND source_available = true
     AND ai_confidence >= threshold
     AND severity != contraindicated:
    → Show warning with source to doctor

  IF ai_confidence < threshold
     OR source_available = false
     OR rule_engine_match = false:
    → Route to pharmacist review queue

  IF severity = major OR contraindicated:
    → Hard stop / require approval

Output: warning | escalate | hard_stop
```

---

## Severity → Action Matrix

| Severity | Default Action | Override By |
|----------|---------------|-------------|
| none | show info | — |
| minor | show warning | — |
| moderate | show warning + acknowledge | doctor |
| major | hard stop + review | pharmacist |
| contraindicated | hard stop | pharmacist + senior doctor |

---

## Data Flow Detail

```
Doctor UI
    │
    ▼
Prescription Service
    │  extract: [drug_A, drug_B, drug_C]
    │  pairs: (A,B), (A,C), (B,C)
    ▼
Drug Interaction Service
    │
    ├──▶ Clinical Rule Engine
    │       │  query: drug pair (A,B)
    │       │  return: severity, mechanism, recommendation
    │       └──▶ Verified Drug Database
    │
    ├──▶ RAG Service
    │       │  query: drug pair + clinical context
    │       │  return: official references, citations
    │       └──▶ Verified Drug Database
    │       └──▶ Clinical References
    │
    ├──▶ AI Model
    │       │  input: rule result + references
    │       │  output: summary explanation + confidence
    │
    └──▶ Confidence Gate
            │  input: all above results
            │
            ├──▶ HIGH confidence → Warning to Doctor
            │       └──▶ Doctor decides
            │       └──▶ Audit Log
            │
            ├──▶ LOW confidence → Pharmacist Review
            │       └──▶ Pharmacist reviews
            │       └──▶ Audit Log
            │
            └──▶ SEVERE → Hard Stop
                    └──▶ Approval required
                    └──▶ Audit Log
```

---

## Key Insight

Rule engine + verified database ตรวจก่อนเสมอ

AI สรุปทีหลัง

ถ้า rule engine ไม่รู้จัก interaction → ไม่ให้ AI เดา

ถ้า AI ไม่มั่นใจ → escalate ไป human

ไม่มี "AI decided" ใน medical system

---

## Notification Flow

| Event | Notify |
|-------|--------|
| interaction found | doctor |
| hard stop triggered | doctor + pharmacist |
| pharmacist review assigned | pharmacist |
| override completed | doctor + pharmacist + audit |
| confidence below threshold | pharmacist |
