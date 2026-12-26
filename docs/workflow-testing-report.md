# Workflow End-to-End Test Report

**Date:** run via `node scripts/e2e-workflow-test.js` (repeatable)
**Environment:** local backend `:5000`, live PostgreSQL `voicedesk_db`
**Result: 17/17 PASS** — no bugs found inside the module scope; one test-harness
issue was found and fixed (see note below).

## Test cases

| # | Case | Expected | Actual | Result |
|---|------|----------|--------|--------|
| 1a | Automatic routing, confidence ≥ 0.85 | `auto_assign`, status `assigned`, department set | `auto_assign`, `assigned`, dept=1 | PASS |
| 1b | Real KB analysis (confidence < 0.85) | `pending_review`, status `under_review` | `pending_review`, `under_review`, conf=0.72 | PASS |
| 2 | Manual review: correct category+dept, assign | 200, `assigned`, dept=2, cat=water, `complaint_reviews` row with old/new values | all matched, 1 review row | PASS |
| 3a | Citizen `GET /api/reviews` | 403 | 403 | PASS |
| 3b | Officer `GET /api/reviews` | 403 | 403 | PASS |
| 3c | Citizen `PATCH /:id/review` | 403 | 403 | PASS |
| 3d | Citizen `PATCH /:id/status` (staff transition) | 400/403 | 400 | PASS |
| 3e | Citizen `POST /api/ai/process/:id` | 403 | 403 | PASS |
| 3f | Citizen `PATCH /:id/duplicates/:link` | 400/403/404 | 403 | PASS |
| 4a | `assigned → resolved` | rejected, status unchanged | 400 "Cannot move from 'assigned' to 'resolved'" | PASS |
| 4b | Unknown status name | 400 | 400 | PASS |
| 4c | `under_review → in_progress` (skip assign) | rejected | 400, lists allowed targets | PASS |
| 5 | Two admin reviewers concurrently (`rejected` vs `duplicate`) | one 200, one fails, no overwrite | 200 + **409**, final = winner's status | PASS |
| 6a | Duplicate auto-suggested on submit | SUGGESTED link created | sim=0.769, state=SUGGESTED | PASS |
| 6b | Reviewer confirms duplicate | 200, state=CONFIRMED | 200, CONFIRMED | PASS |
| 6c | Reviewer dismisses duplicate | 200, state=DISMISSED | 200, DISMISSED | PASS |
| 7 | AI analyzer throws (simulated outage) | complaint → human review | `aiFailed=true`, status=`under_review`, `needs_human_review=true`, fallback analysis persisted | PASS |

## Notes

- **Test-harness fix (not a product bug):** the first version of case 5 fired one
  request as Operator, who correctly gets 403 on `/status` — so the CAS path was
  never exercised. Changed to two concurrent Administrator requests; the second
  now fails with **409 Conflict** via the `WHERE status = <expected>` guard.
- **Auto-assign coverage:** the knowledge-base analyzer's confidence ceiling is
  ~0.73, so the real engine never auto-assigns (by design — conservative).
  Case 1a therefore injects a high-confidence analyzer through
  `analyzeAndRoute(id, { analyzer })`, exercising the real persist + routing +
  DB path. Case 1b covers the real KB path.
- Every status change in cases 2, 4, 5, 7 wrote `complaint_status_history`
  (`from_status`/`to_status`) and `audit_logs` inside the same transaction —
  verified via history reads in earlier manual checks.

## Submission flow E2E (post-merge mock removal)

Run: `node scripts/e2e-submission-flow-test.js` — **10/10 PASS**

| # | Case | Expected | Actual | Result |
|---|------|----------|--------|--------|
| A1 | Citizen submits complaint (edited transcript) | 201 | 201, id=57 | PASS |
| A2 | Auto AI analysis persisted on submit | ai_analysis row, all contract fields | cat/severity/urgency/confidence/location/review present | PASS |
| A3 | Routed by confidence threshold | under_review (conf<0.85) | under_review, conf=0.62 | PASS |
| B1 | `/api/ai/analyze` urgencyScore | computed, not mock 0.4 | 100 (severity+keywords) | PASS |
| C1 | Reviewer assigns dept | 200 | 200 | PASS |
| C2 | → in_progress → resolved → confirmed | all 200, final=confirmed | 200/200/200, confirmed | PASS |
| D1 | Operator on-behalf (citizen_id) | both ids recorded | operator_id=8, citizen_id=15 | PASS |
| D2 | On-behalf auto-processed | ai_analysis exists | conf=0.33, under_review | PASS |
| E1 | AI failure → human review | aiFailed, under_review, needs_review | all true | PASS |
| F1 | `/ai/transcribe` no audio | 400 | 400 | PASS |

### Mock removal in this pass
- `urgencyScore` in `/api/ai/analyze`: `MOCK_URGENCY_SCORE` → `computeUrgency()` real
- `MOCK_CONFIDENCE`/`MOCK_URGENCY_SCORE` config deleted
- Complaint submit now auto-runs `analyzeAndRoute` (non-fatal)
- Frontend `VITE_VOICE_MOCK`/`MOCK_VOICE_RESULT` removed — real `/ai/transcribe` only

### Bugs found & fixed (my modules)
- **urgency=0 persisted**: `computeUrgency({urgencyScore:null})` — `Number(null)===0` is finite, so null was treated as AI score 0. Fixed + regression test.

### Blocked (not code bugs)
- **Bengali voice STT**: `GEMINI_API_KEY` is empty in `.env` → `/api/ai/transcribe` returns 503. Endpoint contract verified (400 without audio); real transcription needs the key. A Bengali test clip was generated locally via edge-tts (`bn-BD-NabanitaNeural`) for verification once the key is set.
- `severity`/`locationAddress` in analyze are passthrough echoes — awaiting teammate's LLM module (M6).
- `assigned_officer_id` never set by any code path (M7).

## Not tested

- **Real LLM/STT providers** — teammate-owned module; only the injectable
  analyzer contract is covered. Gemini transcribe endpoint needs `GEMINI_API_KEY`.
- **Frontend UI flows** — pages exist (`/reviews`, `/reviews/:id`) but browser
  E2E (clicks, rendering) was not automated; verified via build + manual API.
- **`received` / `reopened` transitions** — intentionally unreachable per the
  agreed transition map (flagged in workflow module docs).
- **Officer-scoped status updates** — Department Officer can only touch own-dept
  complaints; the dept-match path was not exercised in this run (needs an
  assigned complaint + officer token).
- **Duplicate scan on closed complaints** — closed statuses are excluded by
  design; edge cases like location-less complaints matching on text only were
  unit-tested, not E2E.
- **Concurrent `/review` corrections** — row lock (`FOR UPDATE`) serializes them;
  last writer wins by design, not a failure case.
- **Load/scale** — single-digit concurrency only.
