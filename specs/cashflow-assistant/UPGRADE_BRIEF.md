# Cashflow upgrade — accepted scope, 2026-12-03

This brief replaces the old 48-hour hold and binary intervention policy. Functional baseline remains in place. No official MoMo/TikTok integration, financial data or account is used. UI and video identify synthetic/local scenarios without impersonating a financial service.

| Impulse score | Safe | Thin | Broken |
|---|---|---|---|
| Below 40 | Pass | Gentle financial reminder | Gentle financial reminder |
| 40–69 | Gentle reminder | Gentle reminder | Gentle reminder |
| 70–100 | Gentle reminder | Red brake | Red brake |

Unknown context remains unknown and receives an explanatory financial reminder. Thin/broken thresholds are disclosed in each assessment; these are product assumptions, not empirically validated financial advice. The score is an inspectable, per-account online logistic model; no claim of measured prediction accuracy or future improvement is made. Decisions supply weak feedback; explicit regret/usefulness has stronger meaning; product faults are neutral to impulse learning.

## Required evidence

- Actual local OCR on an uploaded PNG/JPEG; user review of parties, amount, date and direction before adding an obligation. No screenshot sent to a cloud service.
- Recurring candidates from the most recent one or two months; candidates require confirmation and do not silently change the ledger.
- Salary receipt credited once; in-app call can be accepted/dismissed. Reserving fixed expenses requires user action. Total balance, reserved balance and spendable balance reconcile. Forecast must not subtract reservations twice. Paying a reserved bill consumes its own allocation.
- Local merchant creates a payment intent and redirects to the wallet before any debit. Return status comes from committed wallet state. No claim of integration with TikTok Shop.
- Hold lasts exactly 600 seconds, persists on restart, never purchases automatically and prompts the user to reconsider after expiry. Video may advance the isolated test-server clock only with a visible time-compression caption.
- Buy, cancel and explicit feedback update bounded per-account weights; a confirmed refund credits exactly once. Planned purchases may receive a financial reminder if they break the schedule.
- Preserve 13 baseline Node tests, 18 baseline browser tests and 10 supplementary probes. Previous assistant assertions may change only where the new brief changes behavior, with the reason recorded.

Review status: implementation and verification pending; no user approval inferred.
