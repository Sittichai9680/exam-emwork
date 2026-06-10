# PDPA Privacy Design — Lab Results

## Data Classification

X-Ray และ lab results = **sensitive personal health data**

ต้องปฏิบัติในฐานะ confidential สูงสุด

---

## Access Control

Role-based access control (RBAC)

| Role | เข้าถึงได้ |
|------|----------|
| Treating doctor | ✅ ผล lab ของผู้ป่วยที่ดูแล |
| Assigned nurse | ✅ ผล lab ของผู้ป่วยที่รับผิดชอบ |
| Radiologist | ✅ images ที่เกี่ยวข้อง |
| Pharmacist | ✅ เมื่อมี clinical requirement |
| Authorized admin | ✅ support เท่านั้น |

**Least privilege**: แต่ละ role เข้าถึงเท่าที่จำเป็น ไม่มากกว่า

---

## Purpose Limitation

เปิดดู lab results เฉพาะ:

- treatment
- diagnosis support
- hospital operations

Non-treatment access ต้องมี:

- stronger approval
- additional audit
- documented reason

---

## Signed URLs

ระบบไม่ควร expose permanent file URLs

| Property | ค่าที่แนะนำ |
|---------|-----------|
| Expiry | ภายในไม่กี่นาที |
| Scope | one file, one user/session |
| Permission | read-only |
| Bucket listing | ห้าม list bucket contents |

**Key point**: Signed URL หมดอายุเร็ว = ลดความเสี่ยงข้อมูลหลุด

---

## Encryption

### At Rest

- Object storage: encryption at rest
- Metadata database: encryption at rest

### In Transit

- TLS สำหรับ network traffic ทุกตัว
- Internal hospital traffic ต้อง encrypted ด้วย

**เพราะ**: "internal network" ไม่ใช่ magic castle wall

---

## Private Storage

| Rule | รายละเอียด |
|------|-----------|
| Private bucket | ห้าม public access |
| No direct paths | ไม่ expose object paths ให้ user |
| Signed URL only | เข้าผ่าน signed URL เท่านั้น |
| No public CDN | ห้ามใช้ public CDN สำหรับ medical images |

---

## Internal CDN

Controls:

- ✅ no public internet access
- ✅ short TTL
- ✅ encrypted cache
- ✅ cache purge support
- ✅ access through signed URL only
- ❌ ห้าม public CDN caching

---

## Audit Trail

Log ทุกครั้งที่มีการเข้าถึง:

| Field | จุดประสงค์ |
|-------|-----------|
| user_id | ใคร |
| patient_id | ผู้ป่วยคนไหน |
| lab_result_id | ผล lab ไหน |
| action | เปิดดู / download / share |
| timestamp | เมื่อไหร่ |
| device_id | device ไหน |
| IP address | จากที่ไหน |
| purpose | ทำไม (treatment / review / admin) |
| success/failure | สำเร็จหรือไม่ |

**Audit logs ต้อง tamper-resistant** — ห้ามแก้ไขหรือลบ

---

## Mobile Protection

Mobile app ควร:

| Control | จุดประสงค์ |
|---------|-----------|
| ไม่เก็บ image ใน device นาน | ป้องกันข้อมูลหลุดจาก device |
| Clear cached images หลัง session | ลดความเสี่ยง |
| ป้องกัน screenshot (ถ้า policy ต้องการ) | ป้องกัน capture |
| Viewer-only mode | ไม่ให้ download/save |
| Watermark (user + date) | trace ถ้าข้อมูลหลุด |

---

## Network Restriction

เข้าถึงได้เฉพาะ:

- ✅ hospital network
- ✅ VPN
- ✅ managed devices
- ✅ secure MDM profile

❌ ห้ามเข้าจาก public internet
❌ ห้ามเข้าจาก unmanaged device

---

## Data Retention

เก็บ lab results ตาม hospital policy + PDPA requirement

เมื่อหมดอายุ retention:

1. Archive หรือ delete ตาม policy
2. เก็บ deletion audit log
3. ห้าม orphaned image files ใน object storage

---

## Breach Response

ระบบต้องรองรับ:

| Response | รายละเอียด |
|---------|-----------|
| Abnormal access detection | detect unusual pattern |
| Bulk download alert | แจ้งเตือนถ้า download เยอะผิดปกติ |
| Audit export | ส่งออก log สำหรับ investigation |
| Access revocation | ระงับสิทธิ์ทันที |
| Signed URL invalidation | ยกเลิก signed URLs ที่ออกแล้ว |
| Incident report workflow | รายงานเหตุการณ์ตามขั้นตอน |

---

## Log Monitoring

Monitor อย่างต่อเนื่อง:

- access pattern ผิดปกติ
- failed access attempts จำนวนมาก
- access นอกเวลาทำการ
- access จาก unusual location
- bulk data export

---

## Summary

เป้าหมายไม่ใช่แค่ image loading เร็ว

เป้าหมายคือ **fast, controlled, auditable image access** ที่ protect patient data ตาม PDPA

| Principle | การนำไปใช้ |
|-----------|-----------|
| Fast viewing | multi-resolution tiles + CDN |
| Controlled access | RBAC + signed URL + network restriction |
| Auditable | log ทุกครั้งที่เข้าถึง |
| Privacy | encryption + private bucket + retention |
| Compliance | PDPA + hospital policy |
