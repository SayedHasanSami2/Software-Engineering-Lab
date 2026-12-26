# VoiceDesk BD — Backend API Documentation

Base URL: `http://localhost:5000/api`

## Conventions

- All responses are JSON: `{ "success": true, "data": ... }` or `{ "success": false, "message": "..." }`
- Auth: `Authorization: Bearer <JWT>` header. Token returned by `POST /auth/login` (12h expiry).
- JWT payload: `{ user_id, role_name, department_id }`
- Roles: `Citizen`, `Operator`, `Department Officer`, `Administrator`
- Error format: `{ "success": false, "message": "<human readable>" }` with HTTP status 400/401/403/404/409/500/502/503

## Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | public | Register a **Citizen** only. Body: `full_name`, `password`, `email` and/or `phone`, `address?` |
| POST | `/auth/login` | public | Body: `identifier` (email **or** phone), `password` → `{ token, user }` |
| GET | `/auth/me` | Bearer | Current user profile |

## Complaints

| Method | Path | Roles | Description |
|---|---|---|---|
| POST | `/complaints` | Citizen, Operator | Submit complaint. Body (JSON **or** multipart): `description` (min 5 chars, required), `category`, `location_text`, `latitude`, `longitude`, `transcript`, `severity` (`low\|medium\|high\|critical`, default `medium`), `citizen_id` (Operator only — file on behalf). Multipart field `images[]` accepts up to 5 files → stored as evidence |
| GET | `/complaints` | all | Role-filtered list: Citizen→own, Officer→own department, Operator/Admin→all. Returns `department_name`, `citizen_name` |
| GET | `/complaints/:id` | owner / dept officer / operator / admin | Full detail + `history[]` + `evidence[]` |
| PATCH | `/complaints/:id/status` | per rules below | Body: `status`, `note?` |
| PATCH | `/complaints/:id/assign` | Admin, Officer, Operator | Body: `department_id` (required), `officer_id?` → sets `assigned`, `department_id`, `assigned_officer_id` |
| POST | `/complaints/:id/evidence` | Admin, Officer, Operator | Multipart field `file` + `caption?` → resolution proof |

### Status transition rules (`PATCH /:id/status`)

- Citizen: may only set `confirmed` or `reopened` on **own** complaints.
- Department Officer: own department's complaints only; cannot set `submitted`/`ai_analysis`; cannot touch a `confirmed` complaint.
- Administrator: all complaints; same intake-status and confirmed guards as officers.
- Unassigned complaints (`department_id` null): staff may only set `under_review`.

Statuses: `submitted → ai_analysis → under_review → assigned → received → in_progress → resolved → confirmed` (+ `reopened`). Every change is written to `complaint_status_history` and `audit_logs`.

## Departments & Public

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/departments` | public | All departments |
| GET | `/public/map` | public | Live map pins — non-personal fields only: `reference_code, category, status, location_text, latitude, longitude` |
| GET | `/public/track/:code` | public | Track complaint by `reference_code` (same limited fields) |

## Admin (Administrator only)

| Method | Path | Description |
|---|---|---|
| GET | `/admin/stats` | totals: complaints, open, resolved, users, departments |
| GET/POST | `/admin/users` | list / create staff users (any role) |
| PATCH | `/admin/users/:id` | toggle `is_active` |
| GET/POST/PATCH | `/admin/departments[/:id]` | department CRUD |
| GET/POST/PATCH/DELETE | `/admin/routing-rules[/:id]` | routing rule CRUD (`department_id, category, keywords, priority, is_active`) |
| GET | `/admin/audit-logs` | audit trail |

## AI

### `POST /api/ai/transcribe` — voice → text (Gemini)

Auth: Bearer. Multipart field `audio`. Requires `GEMINI_API_KEY` in `.env` (503 otherwise). Returns `{ transcript, category, location_text, severity }` — transcript normalized to standard Bangla.

### `POST /api/ai/analyze` — complaint analysis (SKELETON)

**Internal pipeline endpoint — currently returns a mock response** (`"mock": true` in response). No auth yet; protect before production use.

Request body — either:
```json
{ "complaint_id": 123 }
```
or raw fields:
```json
{ "description": "...", "transcript": "...", "location_text": "...", "category": "roads", "severity": "high" }
```

Response contract:
```json
{
  "success": true,
  "mock": true,
  "data": {
    "categoryId": "roads",
    "departmentId": null,
    "severity": "medium",
    "urgencyScore": 0.4,
    "locationAddress": "Mirpur bazaar",
    "confidence": 0.62,
    "needsHumanReview": true,
    "reason": "Mock analysis — AI logic not implemented yet",
    "routing": "human_review"
  }
}
```

| Field | Type | Meaning |
|---|---|---|
| `categoryId` | string | Complaint category identifier (maps to `complaints.category` until a categories table exists) |
| `departmentId` | int \| null | Suggested department (`departments.department_id`) |
| `severity` | `low\|medium\|high\|critical` | Urgency severity |
| `urgencyScore` | float 0–1 | Computed urgency |
| `locationAddress` | string \| null | Normalized location/address |
| `confidence` | float 0–1 | Model confidence in the analysis |
| `needsHumanReview` | bool | `true` when confidence below threshold |
| `reason` | string | Human-readable justification |
| `routing` | `auto_assign \| human_review` | Routing decision |

**Routing thresholds** (`src/config/ai.config.js`):
- `confidence >= 0.85` (`AUTO_ASSIGN_MIN_CONFIDENCE`) → `auto_assign`
- `confidence < 0.85` → `human_review`

## Health & dev

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | `{ status: "ok", database: "connected" }` |
| GET | `/api/test/db`, `/api/test/roles` | dev helpers |

## Database

PostgreSQL, schema in `database/schema.sql` (8 tables: `roles, departments, users, complaints, complaint_status_history, complaint_evidence, routing_rules, audit_logs`). No ORM/migrations — apply SQL manually.
