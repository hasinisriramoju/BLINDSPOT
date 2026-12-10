-- Migration 001: Initial Departments Table (Existing Baseline)
-- Owner: Member 1 (feature/platform)
-- Compatible with SQLite and PostgreSQL.

CREATE TABLE IF NOT EXISTS departments (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(150) NOT NULL
);
