-- Migration 002: Platform Universities, Referrals & Metric Snapshots
-- Owner: Member 1 (feature/platform)
-- Additive-only migration; preserves existing departments table.

CREATE TABLE IF NOT EXISTS universities (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    total_students INTEGER NOT NULL CHECK (total_students >= 0),
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    synthetic BOOLEAN NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referrals (
    referral_id VARCHAR(40) PRIMARY KEY,
    university_id VARCHAR(20) NOT NULL DEFAULT 'UNI001',
    department_id VARCHAR(20) NOT NULL,
    date TEXT NOT NULL,
    period VARCHAR(20) NOT NULL CHECK (period IN ('previous', 'current')),
    synthetic BOOLEAN NOT NULL DEFAULT 1,
    FOREIGN KEY (university_id) REFERENCES universities(id),
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_dept_period
    ON referrals (department_id, period);

CREATE INDEX IF NOT EXISTS idx_referrals_date
    ON referrals (date);

CREATE TABLE IF NOT EXISTS metric_snapshots (
    snapshot_id VARCHAR(40) PRIMARY KEY,
    university_id VARCHAR(20) NOT NULL DEFAULT 'UNI001',
    department_id VARCHAR(20),
    metric_name VARCHAR(80) NOT NULL,
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    numeric_value REAL,
    unit VARCHAR(40) NOT NULL,
    sample_size INTEGER,
    source VARCHAR(80) NOT NULL,
    evidence_status VARCHAR(20) NOT NULL CHECK (evidence_status IN ('observed', 'estimated', 'possible', 'unknown')),
    synthetic BOOLEAN NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (university_id) REFERENCES universities(id),
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE INDEX IF NOT EXISTS idx_metric_snapshots_lookup
    ON metric_snapshots (university_id, metric_name, period_start, period_end);
