# Intelligent Priority Queue สำหรับระบบโรงพยาบาล

## Key Idea

ระบบคิวผู้ป่วยแบบ **Linear Scan** ที่ดูผู้ป่วยทุกคนใน queue แล้วเลือกคนที่ควรได้รับการรักษาก่อนสุด ตาม rules ของโรงพยาบาล

## Priority Rules

| ลำดับ | Rule | อธิบาย |
|-------|------|--------|
| 1 | Emergency > Normal | E ชนะ N เสมอ |
| 2 | Severity สูงกว่ามาก่อน | ถ้าอยู่กลุ่มเดียวกัน ดู severity (1-10) |
| 3 | N รอเกิน 60 นาที → urgent | ยกระดับ priority ชั่วคราว |
| 4 | รอนานกว่ามาก่อน | ใน urgent group ให้คนที่รอเกิน 60 นาทีมาก่อน |
| 5 | Severity tie-break | ถ้ารอเท่ากัน ดู severity |
| 6 | arrivalTime tie-break | ถ้ายังเท่ากัน ให้คนที่มาก่อน |

## Algorithm

```
1. ลูปทุกคนใน queue (O(n))
2. สำหรับแต่ละคน คำนวณ waitTime = currentTime - arrivalTime
3. ถ้าเป็น N แล้ว waitTime > 60 → ยกระดับเป็น urgent
4. เปรียบเทียบกับ best ปัจจุบัน ตาม rules
5. return best
```

## Time & Space Complexity

| Complexity | Value | อธิบาย |
|------------|-------|--------|
| Time | O(n) | ลูป queue ครั้งเดียว เทียบแต่ละคน O(1) |
| Space | O(1) | ไม่ใช้ auxiliary data structure เพิ่ม |

## กรณีผู้ป่วย 10,000 คน

ถ้า queue มี 10,000 คน → ทำ 10,000 comparisons → **เสร็จภายในไม่กี่ ms**

O(n) เร็วพอสำหรับ:
- เรียกทุกครั้งที่มีคนใหม่เข้า queue
- เรียกทุก 1-2 นาที

## Production Approach

ถ้าต้อง **remove ทีละคน** ควรใช้ **Priority Queue (Binary Heap)**:

- **Time**: O(log n) ต่อ insert/delete แทน O(n)
- **Space**: O(n) เก็บ heap

### ⚠️ ข้อจำกัดของ Heap

Wait-time เป็น **dynamic priority** ที่เปลี่ยนตามเวลา ทำให้:

- Heap ที่สร้างตอน t=0 จะ **stale** ตอน t=60
- ต้อง **re-heapify** หรือใช้ **increase-key** operation
- ทางแก้: re-build heap ทุกครั้งที่เรียก หรือใช้ data structure แบบ lazy evaluation

## สรุป

| Approach | Best for | Trade-off |
|----------|----------|-----------|
| Linear Scan (O(n)) | เรียกเป็นครั้งคราว | ง่าย เข้าใจง่าย |
| Heap (O(log n)) | เรียกบ่อย / queue ใหญ่ | ซับซ้อนกว่า |
