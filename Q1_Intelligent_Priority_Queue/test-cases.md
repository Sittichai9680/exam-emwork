# Test Cases สำหรับ Intelligent Priority Queue

## Test Case 1: Emergency ชนะ Normal

**Scenario**: มี N severity สูง แต่ E severity ต่ำ → E ต้องมาก่อน

```
Queue:
- N1: type=N, severity=8, arrivalTime=0
- E1: type=E, severity=5, arrivalTime=10

currentTime = 15
Result: E1 (Emergency ชนะ Normal เสมอ)
```

**Rule**: Rule 1 - E > N

---

## Test Case 2: Severity สูงกว่าชนะในกลุ่มเดียวกัน

**Scenario**: ทั้งคู่เป็น E แต่ severity ต่างกัน

```
Queue:
- E1: type=E, severity=3, arrivalTime=0
- E2: type=E, severity=9, arrivalTime=5

currentTime = 10
Result: E2 (severity 9 > 3)
```

**Rule**: Rule 2 - Severity สูงกว่ามาก่อน

---

## Test Case 3: Normal ที่รอเกิน 60 นาทีถูกยกระดับ

**Scenario**: N รอเกิน 60 นาที ยกระดับเป็น urgent ชนะ E severity ต่ำ

```
Queue:
- E1: type=E, severity=3, arrivalTime=0
- N1: type=N, severity=5, arrivalTime=0  (waitTime = 70 > 60)

currentTime = 70
Result: N1 (N รอเกิน 60 นาที → urgent ชนะ E severity ต่ำ)
```

**Rule**: Rule 3 - N รอ > 60 นาที → ยกระดับเป็น urgent

---

## Test Case 4: Normal ที่รอนานกว่าชนะใน urgent group

**Scenario**: ทั้งคู่เป็น N รอเกิน 60 นาที แต่รอนานไม่เท่ากัน

```
Queue:
- N1: type=N, severity=5, arrivalTime=10  (waitTime = 60)
- N2: type=N, severity=5, arrivalTime=0   (waitTime = 70 > 60, urgent)

currentTime = 70
Result: N2 (รอนานกว่า 70 > 60)
```

**Rule**: Rule 4 - ใน urgent group ให้คนที่รอนานกว่ามาก่อน

---

## Test Case 5: Tie-break ด้วย arrivalTime

**Scenario**: ทั้งคู่เป็น E, severity เท่ากัน → arrivalTime น้อยกว่ามาก่อน

```
Queue:
- E1: type=E, severity=7, arrivalTime=20
- E2: type=E, severity=7, arrivalTime=5

currentTime = 30
Result: E2 (arrivalTime 5 < 20 → มาถึงก่อน)
```

**Rule**: Rule 6 - arrivalTime น้อยกว่ามาก่อน

---

## Test Case 6: Queue ว่าง return null

```
Queue: []
currentTime = 10
Result: null
```

---

## Summary Table

| Test | Scenario | Expected | Rule |
|------|----------|----------|------|
| 1 | E ชนะ N | E1 | Rule 1 |
| 2 | Severity สูงกว่า | E2 | Rule 2 |
| 3 | N รอ > 60 นาที | N1 | Rule 3 |
| 4 | รอนานกว่า | N2 | Rule 4 |
| 5 | Tie-break arrivalTime | E2 | Rule 6 |
| 6 | Queue ว่าง | null | - |
