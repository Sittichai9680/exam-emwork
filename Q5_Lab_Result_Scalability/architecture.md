# Architecture — Lab Result Scalability

## System Diagram

```mermaid
flowchart TD
    A[Doctor Mobile App] --> B[API Gateway]
    B --> C[Auth Service]
    B --> D[Lab Result Service]
    D --> E[Metadata Database]
    D --> F[Audit Log Service]
    D --> G[Signed URL Service]
    G --> H[Internal CDN / Edge Cache]
    H --> I[Object Storage]
    J[Lab Machine / PACS] --> K[Upload Service]
    K --> I
    K --> L[Image Processing Service]
    L --> M[Thumbnail / Tile Store]
    M --> H
    K --> E
    K --> F
```

### Components

| Component | หน้าที่ |
|-----------|--------|
| Doctor Mobile App | แพทย์เปิดดูผล lab บนมือถือ |
| API Gateway | Route + rate limit + authenticate |
| Auth Service | ตรวจสอบ identity + session |
| Lab Result Service | จัดการผล lab + permission check |
| Metadata Database | เก็บข้อมูลอ้างอิง (ไม่เก็บภาพ) |
| Audit Log Service | บันทึกทุกครั้งที่เข้าถึง |
| Signed URL Service | สร้าง short-lived URL สำหรับโหลดภาพ |
| Internal CDN / Edge Cache | cache ภายในโรงพยาบาล |
| Object Storage | เก็บภาพจริง (original + optimized) |
| Upload Service | รับภาพจาก lab machine / PACS |
| Image Processing Service | สร้าง thumbnail + preview + tiles |
| Thumbnail / Tile Store | เก็บ optimized images |

---

## Read Flow

Doctor เปิดดูผล lab บน mobile:

```
1. Doctor opens patient lab result on mobile
     ↓
2. Mobile app → API Gateway
     ↓
3. Auth Service ตรวจสอบ identity + session
     ↓
4. Lab Result Service ตรวจ role + patient access
     ↓
5. Metadata Database → return lab metadata
     ↓
6. Audit Log Service → บันทึก access
     ↓
7. Signed URL Service → สร้าง short-lived URL
     ↓
8. Mobile app → โหลด thumbnail/preview จาก Internal CDN
     ↓
9. CDN ให้ service: cached image หรือ fetch จาก Object Storage
```

**Key point**: ทุก step ตรวจสอบสิทธิ์ก่อนสร้าง signed URL

---

## Upload Flow

Lab machine / PACS upload image ใหม่:

```
1. Lab machine / PACS → Upload Service
     ↓
2. Upload Service → เก็บ original file ใน Object Storage
     ↓
3. Image Processing Service → สร้าง:
   - thumbnail (list view)
   - compressed preview (first open)
   - multi-resolution tiles (zoom)
     ↓
4. Metadata → บันทึกใน Metadata Database
     ↓
5. Audit Log → บันทึก upload + processing
     ↓
6. Internal CDN → cache optimized files พร้อมใช้
```

**Key point**: Original file เก็บไว้ก่อน processing เสมอ

---

## Caching Strategy

Layered caching สำหรับ medical images:

| Layer | จุดประสงค์ | TTL |
|-------|-----------|-----|
| Thumbnail cache | fast list view | ชั่วโมง |
| Preview cache | first image open | ชั่วโมง |
| Tile cache | zooming | นาที |
| Session cache | mobile app | session lifetime |

**สำคัญ**:

- Cache เฉพาะภายใน hospital network เท่านั้น
- ห้าม cache บน public CDN
- Short TTL สำหรับ sensitive content
- Cache ทุกชั้นต้อง encrypted

---

## Failure Handling

### Image Processing Fail

```
Keep original file → ไม่สูญหาย
mark processing_status = 'failed'
allow retry job → ลอง processing ใหม่
show fallback message → แพทย์เห็น "processing"
alert system admin → ถ้า failed ซ้ำๆ
```

### CDN Fail

```
Fallback → โหลดตรงจาก Object Storage ผ่าน signed URL
ยัง enforce access control เหมือนเดิม
```

### Audit Log Fail

```
Block access → ห้ามเปิดดูถ้า log ไม่ได้
OR write to durable fallback queue
medical data access should not become invisible
```

---

## Performance Considerations

| Strategy | ผลลัพธ์ |
|---------|--------|
| Multi-resolution tiles | โหลดเฉพาะ zoom level ที่ต้องการ |
| Progressive loading | แสดง thumbnail ก่อน detail |
| Internal CDN | ลด latency ภายใน hospital |
| Background processing | image processing ไม่ block read |
| Signed URL | ไม่ต้อง proxy ทุก request |

---

## Network Architecture

```
┌─────────────────────────────────────────┐
│           Hospital Network             │
│                                         │
│  ┌──────────┐  ┌──────────┐           │
│  │  Mobile   │  │  Edge    │           │
│  │  App      │  │  Cache   │           │
│  └────┬─────┘  └────┬─────┘           │
│       │              │                  │
│  ┌────▼──────────────▼─────┐           │
│  │     API Gateway         │           │
│  └────┬──────────────┬─────┘           │
│       │              │                  │
│  ┌────▼─────┐  ┌────▼──────┐          │
│  │  Auth +  │  │  Lab      │          │
│  │  Audit   │  │  Service  │          │
│  └──────────┘  └────┬──────┘          │
│                     │                   │
│  ┌──────────────────▼──────────────┐  │
│  │     Object Storage (private)    │  │
│  │  - original.dcm                 │  │
│  │  - preview.webp                 │  │
│  │  - thumbnail.webp               │  │
│  │  - tiles/{z}/{x}/{y}.webp      │  │
│  └─────────────────────────────────┘  │
│                                         │
└─────────────────────────────────────────┘
         ↑ ห้ามเข้าจาก internet
```

**Key point**: Object storage อยู่ใน hospital network, private bucket, ไม่มี public access
