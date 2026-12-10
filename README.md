# BLINDSPOT

See the demand you never knew existed.

A capacity-aware invisible demand intelligence platform
for university wellbeing.

ServiceNow Virtual Co-Innovation Day - Team 78

## Project Status

Shared foundation prepared.
Individual module development pending.

All current datasets are synthetic demonstration data.

## Prerequisites

- Git
- Node.js and npm
- Python 3.10 or newer

Use a Node.js version supported by the installed Vite version.

## Clone Repository

git clone https://github.com/hasinisriramoju/BLINDSPOT.git
cd BLINDSPOT

## Frontend Setup

cd frontend
npm ci
npm run dev

Frontend: http://localhost:5173

## Backend Setup - macOS / Linux

Open a separate terminal from the project root.

cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --port 8000

## Backend Setup - Windows PowerShell

Open a separate terminal from the project root.

cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m app.seed
python -m uvicorn app.main:app --reload --port 8000

## Backend URLs

API: http://localhost:8000
API Documentation: http://localhost:8000/docs
Health: http://localhost:8000/api/health

## Branches

main - Stable application
develop - Integration and testing

feature/platform - Member 1
feature/demand - Member 2
feature/simulator - Member 3
feature/workflow - Member 4

## Required Reading

Before development, read:

- docs/ARCHITECTURE.md
- docs/API_CONTRACTS.md
- docs/DESIGN_SYSTEM.md
- docs/TEAM_RESPONSIBILITIES.md

## Development Rules

Work on your assigned feature branch.
Submit pull requests to develop.
Follow shared API contracts.
Use synthetic data only.
Never commit credentials or local database files.

The initial design is temporary and can be refined
during actual development.
