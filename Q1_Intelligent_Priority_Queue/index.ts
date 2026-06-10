// Intelligent Priority Queue สำหรับระบบโรงพยาบาล

type Patient = {
  id: string;
  type: "E" | "N";
  severity: number;
  arrivalTime: number;
};

// คำนวณเวลาที่รอ = currentTime - arrivalTime
function calculateWaitTime(patient: Patient, currentTime: number): number {
  return currentTime - patient.arrivalTime;
}

// ถ้าเป็น N แล้วรอเกิน 60 นาที → ยกระดับเป็น urgent ชั่วคราว
function isUrgent(patient: Patient, currentTime: number): boolean {
  return patient.type === "N" && calculateWaitTime(patient, currentTime) > 60;
}

// เปรียบเทียบ 2 คน ว่าใครควรได้รับการรักษาก่อน
// return true = patientA มาก่อน
function comparePatient(a: Patient, b: Patient, currentTime: number): number {
  const aUrgent = isUrgent(a, currentTime);
  const bUrgent = isUrgent(b, currentTime);

  // Priority 1: Emergency ชนะ Normal
  // แต่ถ้า N ยกระดับเป็น urgent แล้ว ให้เทียบกับ E ได้
  if (aUrgent && !bUrgent && b.type === "N") return -1; // a urgent, b normal → a มาก่อน
  if (bUrgent && !aUrgent && a.type === "N") return 1;  // b urgent, a normal → b มาก่อน
  if (a.type === "E" && b.type === "N" && !bUrgent) return -1; // E ชนะ N ปกติ
  if (b.type === "E" && a.type === "N" && !aUrgent) return 1;  // E ชนะ N ปกติ

  // Priority 2: ถ้าอยู่กลุ่มเดียวกัน (E vs E หรือ N vs N หรือ urgent vs E)
  if (a.type === "E" && b.type === "E") {
    // Priority 2: severity สูงกว่ามาก่อน
    if (a.severity !== b.severity) return b.severity - a.severity;
    // Priority 6: arrivalTime น้อยกว่ามาก่อน
    return a.arrivalTime - b.arrivalTime;
  }

  // ทั้งคู่เป็น N
  // ถ้าทั้งคู่ urgent หรือทั้งคู่ไม่ urgent
  if (aUrgent && bUrgent) {
    // Priority 4: รอนานกว่ามาก่อน
    const waitA = calculateWaitTime(a, currentTime);
    const waitB = calculateWaitTime(b, currentTime);
    if (waitA !== waitB) return waitB - waitA;
    // Priority 5: severity สูงกว่ามาก่อน
    if (a.severity !== b.severity) return b.severity - a.severity;
    // Priority 6: arrivalTime น้อยกว่ามาก่อน
    return a.arrivalTime - b.arrivalTime;
  }

  // ทั้งคู่ไม่urgent → severity สูงกว่ามาก่อน
  if (!aUrgent && !bUrgent) {
    if (a.severity !== b.severity) return b.severity - a.severity;
    return a.arrivalTime - b.arrivalTime;
  }

  // หนึ่งurgent หนึ่งไม่urgent ในกลุ่ม N → urgent มาก่อน
  if (aUrgent) return -1;
  return 1;
}

// หาคนที่ควรได้รับการรักษาก่อนสุด
function getUrgentPatient(queue: Patient[], currentTime: number): Patient | null {
  if (queue.length === 0) return null;

  let best = queue[0];
  for (let i = 1; i < queue.length; i++) {
    if (comparePatient(queue[i], best, currentTime) < 0) {
      best = queue[i];
    }
  }
  return best;
}

// ==================== Test Cases ====================

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
  } else {
    console.log(`❌ FAIL: ${testName}`);
  }
}

// Test 1: Emergency ชนะ Normal
const test1: Patient[] = [
  { id: "N1", type: "N", severity: 8, arrivalTime: 0 },
  { id: "E1", type: "E", severity: 5, arrivalTime: 10 },
];
const result1 = getUrgentPatient(test1, 15);
assert(result1?.id === "E1", "Test 1: Emergency ชนะ Normal");

// Test 2: severity สูงกว่าชนะในกลุ่มเดียวกัน
const test2: Patient[] = [
  { id: "E1", type: "E", severity: 3, arrivalTime: 0 },
  { id: "E2", type: "E", severity: 9, arrivalTime: 5 },
];
const result2 = getUrgentPatient(test2, 10);
assert(result2?.id === "E2", "Test 2: severity สูงกว่าชนะใน E group");

// Test 3: Normal ที่รอเกิน 60 นาทีถูกยกระดับ
const test3: Patient[] = [
  { id: "E1", type: "E", severity: 3, arrivalTime: 0 },
  { id: "N1", type: "N", severity: 5, arrivalTime: 0 }, // รอ 70 นาที → urgent
];
const result3 = getUrgentPatient(test3, 70);
assert(result3?.id === "N1", "Test 3: N รอเกิน 60 นาทีถูกยกระดับ");

// Test 4: N ที่รอนานกว่าชนะใน urgent group
const test4: Patient[] = [
  { id: "N1", type: "N", severity: 5, arrivalTime: 10 }, // รอ 60 นาที
  { id: "N2", type: "N", severity: 5, arrivalTime: 0 },  // รอ 70 นาที → รอนานกว่า
];
const result4 = getUrgentPatient(test4, 70);
assert(result4?.id === "N2", "Test 4: N ที่รอนานกว่าชนะใน urgent group");

// Test 5: tie-break ด้วย arrivalTime
const test5: Patient[] = [
  { id: "E1", type: "E", severity: 7, arrivalTime: 20 },
  { id: "E2", type: "E", severity: 7, arrivalTime: 5 },
];
const result5 = getUrgentPatient(test5, 30);
assert(result5?.id === "E2", "Test 5: tie-break ด้วย arrivalTime น้อยกว่า");

// Test 6: queue ว่าง return null
const result6 = getUrgentPatient([], 10);
assert(result6 === null, "Test 6: queue ว่าง return null");

// สรุปผล
console.log("\n--- เสร็จสิ้นการทดสอบ ---");
