-- ============================================================
-- Q4: Drug Allergy & Safety Design — PostgreSQL Schema
-- ============================================================

-- ── Core tables ──

CREATE TABLE patients (
    id UUID PRIMARY KEY,
    full_name TEXT NOT NULL
);

CREATE TABLE doctors (
    id UUID PRIMARY KEY,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
        role IN ('doctor', 'attending_doctor', 'pharmacist', 'medical_director')
    )
);

CREATE TABLE drugs (
    id UUID PRIMARY KEY,
    generic_name TEXT NOT NULL,
    brand_name TEXT,
    active_ingredient TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ── Allergy records ──

CREATE TABLE drug_allergies (
    id UUID PRIMARY KEY,
    patient_id UUID NOT NULL REFERENCES patients(id),
    drug_id UUID NOT NULL REFERENCES drugs(id),
    reaction TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (
        severity IN ('mild', 'moderate', 'severe', 'life_threatening')
    ),
    recorded_by UUID NOT NULL REFERENCES doctors(id),
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (patient_id, drug_id)
);

-- ── Prescription header ──

CREATE TABLE prescriptions (
    id UUID PRIMARY KEY,
    patient_id UUID NOT NULL REFERENCES patients(id),
    doctor_id UUID NOT NULL REFERENCES doctors(id),
    status TEXT NOT NULL CHECK (
        status IN ('draft', 'pending_review', 'approved', 'cancelled')
    ),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ── Override audit log (ต้องสร้างก่อน prescription_items) ──

CREATE TABLE allergy_override_audits (
    id UUID PRIMARY KEY,
    prescription_id UUID NOT NULL REFERENCES prescriptions(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    drug_id UUID NOT NULL REFERENCES drugs(id),
    overridden_by UUID NOT NULL REFERENCES doctors(id),
    override_reason TEXT NOT NULL,
    risk_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    second_verified_by UUID REFERENCES doctors(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ── Prescription items (individual drugs) ──

CREATE TABLE prescription_items (
    id UUID PRIMARY KEY,
    prescription_id UUID NOT NULL REFERENCES prescriptions(id),
    drug_id UUID NOT NULL REFERENCES drugs(id),
    dosage TEXT NOT NULL,
    frequency TEXT NOT NULL,
    duration_days INT NOT NULL CHECK (duration_days > 0),
    override_audit_id UUID REFERENCES allergy_override_audits(id)
);

-- ── Trigger function: block allergic prescriptions ──

CREATE OR REPLACE FUNCTION prevent_allergy_prescription()
RETURNS TRIGGER AS $$
DECLARE
    v_patient_id UUID;
    v_allergy_exists BOOLEAN;
    v_valid_override BOOLEAN;
BEGIN
    -- 1. หา patient จาก prescription header
    SELECT patient_id
    INTO v_patient_id
    FROM prescriptions
    WHERE id = NEW.prescription_id;

    -- 2. ตรวจว่าผู้ป่วยแพ้ยานี้หรือไม่
    SELECT EXISTS (
        SELECT 1
        FROM drug_allergies da
        WHERE da.patient_id = v_patient_id
          AND da.drug_id = NEW.drug_id
          AND da.is_active = TRUE
    )
    INTO v_allergy_exists;

    -- 3. ถ้าแพ้ → ต้องมี valid override
    IF v_allergy_exists THEN
        SELECT EXISTS (
            SELECT 1
            FROM allergy_override_audits aoa
            WHERE aoa.id = NEW.override_audit_id
              AND aoa.prescription_id = NEW.prescription_id
              AND aoa.patient_id = v_patient_id
              AND aoa.drug_id = NEW.drug_id
              AND aoa.risk_acknowledged = TRUE
              AND aoa.override_reason IS NOT NULL
        )
        INTO v_valid_override;

        IF NOT v_valid_override THEN
            RAISE EXCEPTION
                'Blocked: patient has active allergy to this drug. '
                'Provide valid override_audit_id with risk_acknowledged=TRUE to proceed.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_allergy_prescription
BEFORE INSERT OR UPDATE ON prescription_items
FOR EACH ROW
EXECUTE FUNCTION prevent_allergy_prescription();

-- ── Indexes ──

CREATE INDEX idx_drug_allergies_patient_drug
    ON drug_allergies(patient_id, drug_id)
    WHERE is_active = TRUE;

CREATE INDEX idx_prescriptions_patient
    ON prescriptions(patient_id);

CREATE INDEX idx_prescription_items_prescription
    ON prescription_items(prescription_id);

CREATE INDEX idx_override_audit_lookup
    ON allergy_override_audits(prescription_id, patient_id, drug_id);
