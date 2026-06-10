# Q5: System Scalability — Lab Results

## Key Idea

High-resolution X-Ray images มีขนาดใหญ่ ละเอียดอ่อน และถูกเปิดดูบ่อยโดยแพทย์บน mobile

ระบบไม่ควรส่ง original image ทั้งหมดทันที ควรเก็บ original ไว้อย่างปลอดภัย สร้าง optimized versions และส่ง resolution ที่เหมาะสมตาม device, network, และ zoom level

Balance ระหว่าง:

- fast mobile viewing
- secure access
- patient privacy
- auditability
- hospital network performance

---

## Main Challenge

X-Ray images มีขนาดใหญ่ มาก

ถ้า mobile device โหลด original ทุกครั้ง:

- loading ช้า
- hospital network overload
- mobile memory usage สูง
- user experience แย่
- sensitive data ควบคุมยาก

**ระบบต้อง optimize image และ controlled delivery**

---

## Storage Strategy

ใช้ object storage สำหรับ image files

| File Type | จุดประสงค์ |
|-----------|-----------|
| Original X-Ray (.dcm) | เก็บต้นฉบับทางการแพทย์ |
| Compressed preview (.webp) | preview สำหรับ mobile |
| Thumbnail (.webp) | thumbnail สำหรับ list view |
| Multi-resolution tiles | zoom ได้หลายระดับ |

**Database ไม่เก็บ binary image** — เก็บ metadata เท่านั้น

---

## Metadata Database

เก็บข้อมูลอ้างอิง ไม่เก็บภาพจริง

| Field | ความสำคัญ |
|-------|----------|
| lab_result_id | ID ของผลตรวจ |
| patient_id | ผู้ป่วยคนไหน |
| doctor_id | ใครเป็นคนสั่งตรวจ |
| file_key | path ใน object storage |
| image_type | X-Ray, CT, MRI, etc. |
| study_date | วันที่ตรวจ |
| modality | modality เช่น CR, DX |
| access_level | สิทธิ์เข้าถึง |
| created_at | เวลาบันทึก |
| checksum | ตรวจสอบ integrity |
| storage_status | uploaded / processing / ready |

Query เร็ว ไม่ต้อง load image ทั้งหมด

---

## Object Storage

โครงสร้างไฟล์:

```text
/lab-results/{patient_id}/{study_id}/original.dcm
/lab-results/{patient_id}/{study_id}/preview.webp
/lab-results/{patient_id}/{study_id}/thumbnail.webp
/lab-results/{patient_id}/{study_id}/tiles/{z}/{x}/{y}.webp
```

- Original medical image เก็บไว้สำหรับ medical review
- Optimized images สร้างสำหรับ mobile viewing

---

## Image Processing

เมื่อมี image upload เข้ามา:

1. Store original image securely
2. Generate thumbnail
3. Generate compressed preview
4. Generate multi-resolution tiles
5. Store metadata
6. ทำให้พร้อมใช้งานผ่าน internal CDN

---

## Multi-Resolution Tiles

ภาพ X-Ray ความละเอียดสูงแบ่งเป็น tiles:

- zoom level ต่ำ → โหลด tile น้อย → เร็ว
- zoom level สูง → โหลด tile เฉพาะบริเวณที่ดู → ไม่ต้องโหลดทั้งภาพ
- **节约 bandwidth** + **ลด mobile memory usage**

---

## Mobile Delivery

Mobile app โหลดเป็น stages:

| Stage | โหลดอะไร | เมื่อไหร่ |
|-------|---------|----------|
| 1 | Thumbnail | เปิด list view |
| 2 | Preview image | เปิดภาพครั้งแรก |
| 3 | High-res tiles | zoom เข้าไป |
| 4 | Original file | แพทย์ต้องการดู detail |

**Result**: ลด bandwidth, เพิ่ม perceived speed

---

## Progressive Loading

ไม่ต้องรอโหลดทั้งภาพก่อนแสดง:

1. แสดง thumbnail ทันที
2. แสดง preview ขณะ download tiles
3. แสดง tiles ละเอียดขึ้นเมื่อพร้อม
4. แพทย์ไม่รู้สึกว่ารอนาน

---

## Internal CDN / Edge Cache

ใช้ internal CDN หรือ edge cache ภายในโรงพยาบาล

| Benefit | ผลลัพธ์ |
|---------|--------|
| Faster image loading | แพทย์ไม่ต้องรอ |
| Lower object storage load | ลด bandwidth ไป storage |
| Reduced repeated downloads | ภาพเดียวกันไม่ต้อง download ซ้ำ |
| Better hospital-wide experience | ทุก building เร็วเท่ากัน |

**สำคัญ**: CDN ต้องเป็น internal เท่านั้น — ห้าม public

---

## Signed URL

Image access ผ่าน short-lived signed URLs

Mobile app → API → ตรวจสอบ:

- user identity
- role
- patient relationship
- access purpose
- session validity

ถ้าผ่าน → signed URL อายุสั้น → โหลด image

---

## Security Controls

| Control | จุดประสงค์ |
|---------|-----------|
| Encryption at rest | ป้องกันข้อมูลบน disk |
| TLS encryption in transit | ป้องกันระหว่างทาง |
| RBAC | สิทธิ์ตาม role |
| Audit log | บันทึกการเข้าถึง |
| Short-lived signed URL | URL หมดอายุเร็ว |
| Private bucket | ห้าม public access |
| Internal network restriction | เข้าได้เฉพาะใน hospital |
| Device/session validation | ตรวจสอบ device ทุกครั้ง |

---

## PDPA Controls

Lab images = sensitive personal health data

| PDPA Principle | การนำไปใช้ |
|---------------|-----------|
| Confidentiality | RBAC + encryption |
| Access control | role-based + least privilege |
| Purpose limitation | เข้าได้เพื่อรักษาเท่านั้น |
| Auditability | log ทุกครั้งที่เปิดดู |
| Data retention | เก็บตามกฎหมายกำหนด |
| Breach response | detect + alert + revoke |

---

## Trade-off

```
More caching → faster performance
But → sensitive medical images = higher privacy risk

Safe design:
  ✅ Internal-only cache
  ✅ Short TTL
  ✅ Encrypted storage
  ✅ Strict access control
  ✅ Full audit logs
```

---

## Time Complexity

| Operation | Complexity | เหตุผล |
|-----------|-----------|--------|
| Metadata query | O(log n) | index on patient_id, lab_result_id |
| Thumbnail load | O(1) | pre-generated, CDN cached |
| Tile load | O(1) | specific tile path, CDN cached |
| Signed URL generation | O(log n) | permission check |
| Image processing | O(n) | tile generation (background job) |

