# Complex SQL — Doctor's Availability

## Key Idea

ใช้ **CTE + NOT EXISTS x2** เพื่อ "ตัด" หมอที่ไม่ว่างออกทีละเงื่อน

```
doctors (ทั้งหมด)
  → NOT EXISTS appointment overlap → เหลือหมอที่ไม่มีนัด confirmed
  → NOT EXISTS break overlap → เหลือหมอที่ไม่ได้พักกะ
  = หมอที่ว่างจริง
```

## Overlap Condition

หัวใจของโจทย์: จับ **ช่วงเวลาที่คาบเกี่ยวกัน**

```
existing.start_time < requested_end
AND existing.end_time > requested_start
```

| สถานการณ์ | start < req_end | end > req_start | Result |
|-----------|----------------|-----------------|--------|
| นัด 09:30-10:30 | ✅ 10:30 < 11:00 | ✅ 09:30 < 10:00 ❌ → **จริงคือ** 09:30 < 11:00 ✅ AND 10:30 > 10:00 ✅ | Overlap |
| นัด 11:00-12:00 | ✅ 11:00 < 11:00 ❌ | — | ไม่ overlap |
| นัด 08:00-09:00 | ❌ 08:00 < 11:00 ✅ | ❌ 09:00 > 10:00 ❌ | ไม่ overlap |

**สำคัญ**: อย่าใช้ `BETWEEN` เพราะมันจับแค่จุดเริ่ม-จุดจบ ไม่จับ overlap จริง

## ทำไมต้อง NOT EXISTS

| Approach | ปัญหา |
|----------|-------|
| `NOT IN` | ถ้ามี NULL → query คืน empty set เลย |
| `LEFT JOIN ... IS NULL` | อ่านยาก + performance แย่กว่า |
| `NOT EXISTS` ✅ | ปลอดภัยจาก NULL + optimizer ทำได้ดี |

## วิธีกันนัดที่ล้นมาถึง 10:00

```
นัด 09:30 - 10:30 (กินเวลาล้นมาถึง 10:00)

overlap check:
  a.start_time (09:30) < requested_end (11:00)  → TRUE
  a.end_time   (10:30) > requested_start (10:00) → TRUE
  → จับได้! หมอคนนี้ไม่ว่าง
```

## Index ที่ควรมี

```sql
-- เร็วสุดสำหรับ appointment overlap check
CREATE INDEX idx_appt_doctor_status_time
    ON appointments (doctor_id, status, start_time, end_time);

-- เร็วสุดสำหรับ break overlap check
CREATE INDEX idx_shift_doctor_date_active
    ON doctor_shifts (doctor_id, shift_date, is_active, break_start, break_end);
```

## Time Complexity (Database Perspective)

- **NOT EXISTS subquery**: ใช้ **index range scan** ไม่ใช่ full scan
- ถ้ามี index ที่ doctor_id + status + start_time → **O(log n + k)** โดย k = จำนวนนัดของหมอคนนั้น
- ถ้าไม่มี index → **O(n)** full table scan
- โดยรวม query เร็วพอใช้ใน production ถ้ามี index ถูกต้อง
