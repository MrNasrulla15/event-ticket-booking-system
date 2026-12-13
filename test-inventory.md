# Test Inventory Report

- **Generated At (UTC):** `2026-12-13T19:15:28.928Z`
- **Vitest Exit Code:** `0`
- **Results Source Status:** Valid Vitest JSON report

## Summary

| Metric | Count |
| :--- | ---: |
| Total Assessment Requirements | 17 |
| Covered & Passing | 17 |
| Failing / Partial Failing Requirements | 0 |
| Unverified / Partial Unverified Requirements | 0 |
| Missing Coverage | 0 |
| Executed Test Cases (Vitest) | 56 |
| Passed Tests | 56 |
| Failed Tests | 0 |
| Skipped / Pending / Other | 0 |
| Unmapped Executed Tests | 0 |

## Requirement Coverage Matrix

| ID | Priority | Assessment Requirement | Expected Behavior | Status | Mapped | Passed | Failed | Unverified | Missing Coverage |
| :--- | :---: | :--- | :--- | :--- | ---: | ---: | ---: | ---: | :---: |
| AUTH-01 | P0 | User Registration (Standard User & Password Hashing) | POST /api/auth/register persists user with bcrypt passwordHash, assigns USER role (even if role=ADMIN is sent), and omits password fields in response. | Covered & Passing | 2 | 2 | 0 | 0 | No |
| AUTH-02 | P0 | Duplicate Email Rejection & Normalization | POST /api/auth/register normalizes email (trim/lowercase) and rejects duplicate registrations with 409 Conflict without creating extra rows. | Covered & Passing | 2 | 2 | 0 | 0 | No |
| AUTH-03 | P0 | Registration Input Validation | POST /api/auth/register rejects empty name, invalid email format, short password (<8), or missing password with 400 Bad Request and creates no user. | Covered & Passing | 4 | 4 | 0 | 0 | No |
| AUTH-04 | P0 | User Login with Signed JWT HttpOnly Cookie | POST /api/auth/login verifies valid credentials, issues a signed JWT in an HttpOnly SameSite=Lax cookie, and returns safe user fields. | Covered & Passing | 1 | 1 | 0 | 0 | No |
| AUTH-04B | P0 | Login Rejection for Invalid Credentials | POST /api/auth/login rejects unknown email or wrong password with 401 Unauthorized and does not set an access_token cookie. | Covered & Passing | 2 | 2 | 0 | 0 | No |
| AUTH-05 | P0 | JWT Cookie Session Verification & Protected Auth | GET /api/auth/me authenticates valid access_token cookies (200) and rejects missing, malformed, or expired cookies (401). | Covered & Passing | 3 | 3 | 0 | 0 | No |
| AUTH-06 | P0 | User Logout & Cookie Invalidation | POST /api/auth/logout clears the access_token cookie with matching flags and causes subsequent authenticated requests to return 401. | Covered & Passing | 1 | 1 | 0 | 0 | No |
| AUTH-07 | P0 | Role-Based Access Control (Admin vs Standard User) | Protected admin endpoints return 403 Forbidden for standard USER accounts and permit ADMIN accounts. | Covered & Passing | 1 | 1 | 0 | 0 | No |
| AUTH-08 | P1 | CORS & CSRF Origin/Referer Protection | Credentialed CORS is restricted to FRONTEND_URL and state-changing cookie-authenticated requests reject untrusted Origin/Referer headers. | Covered & Passing | 4 | 4 | 0 | 0 | No |
| EVT-01 | P0 | Create Event (Admin Only, Unique Code, Validations) | POST /api/events creates an event with unique eventCode, integer paise price, and valid seat counts (ADMIN only; 409 on duplicate code, 400 on invalid input, 403 for USER). | Covered & Passing | 9 | 9 | 0 | 0 | No |
| EVT-02 | P1 | List Upcoming Events & Search/Filter | GET /api/events returns upcoming events; GET /api/events/search filters by name, venue, category, date range, and price range without colliding with :id route. | Covered & Passing | 4 | 4 | 0 | 0 | No |
| EVT-03 | P0 | Update Event, Add Seats & Historical Price Preservation | PUT /api/events/:id and POST /api/events/:id/add-seats enforce ADMIN auth, unique eventCode, prevent reducing seats below confirmed reservations, and reject adding seats after start time. | Covered & Passing | 6 | 6 | 0 | 0 | No |
| EVT-04 | P1 | Delete Eligible Event (Block If Booking History Exists) | DELETE /api/events/:id deletes events with zero booking history (ADMIN only) and rejects deletion with 409 when booking history exists. | Covered & Passing | 3 | 3 | 0 | 0 | No |
| BKG-01 | P0 | Book Tickets (Atomic Seat Decrement & Server Total Paise) | POST /api/events/:id/book validates integer tickets >= 1, rejects past or sold-out events, calculates integer totalPricePaise server-side, stores CONFIRMED record, and leaves seats untouched on failure. | Covered & Passing | 6 | 6 | 0 | 0 | No |
| BKG-02 | P0 | Concurrent Booking Oversell Prevention (Real SQLite) | Simultaneous booking attempts against SQLite never oversell available capacity, never make availableSeats negative, and leave zero partial updates on failure. | Covered & Passing | 2 | 2 | 0 | 0 | No |
| BKG-03 | P0 | User Booking History & Historical Price Preservation | GET /api/bookings/me returns only the logged-in user's bookings (including cancelled records) with original unitPricePaise and totalPricePaise unchanged after admin price edits. | Covered & Passing | 2 | 2 | 0 | 0 | No |
| BKG-04 | P0 | Booking Cancellation (Owner Only, Before Start, Once Only) | POST /api/bookings/:id/cancel enforces owner-only access, rejects started or already-cancelled bookings, restores seats atomically exactly once, and handles concurrent cancel attempts safely. | Covered & Passing | 4 | 4 | 0 | 0 | No |

## Requirement Details

### AUTH-01 — User Registration (Standard User & Password Hashing) (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/auth/register persists user with bcrypt passwordHash, assigns USER role (even if role=ADMIN is sent), and omits password fields in response.
- **Mapped Test Cases (2):**
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register registers a standard USER, hashes the password in SQLite, and omits password fields from the response`
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register ignores client-supplied role and always assigns standard USER role`
- **Passed Tests (2):** `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register registers a standard USER, hashes the password in SQLite, and omits password fields from the response`; `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register ignores client-supplied role and always assigns standard USER role`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-02 — Duplicate Email Rejection & Normalization (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/auth/register normalizes email (trim/lowercase) and rejects duplicate registrations with 409 Conflict without creating extra rows.
- **Mapped Test Cases (2):**
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects duplicate email registration with 409 Conflict and leaves only one user in SQLite`
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register treats mixed-case and whitespace-padded duplicate emails as 409 Conflict`
- **Passed Tests (2):** `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects duplicate email registration with 409 Conflict and leaves only one user in SQLite`; `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register treats mixed-case and whitespace-padded duplicate emails as 409 Conflict`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-03 — Registration Input Validation (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/auth/register rejects empty name, invalid email format, short password (<8), or missing password with 400 Bad Request and creates no user.
- **Mapped Test Cases (4):**
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('empty name') with 400 Bad Request and persists no user`
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('invalid email format') with 400 Bad Request and persists no user`
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('password shorter than 8 characters') with 400 Bad Request and persists no user`
  - `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('missing password') with 400 Bad Request and persists no user`
- **Passed Tests (4):** `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('empty name') with 400 Bad Request and persists no user`; `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('invalid email format') with 400 Bad Request and persists no user`; `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('password shorter than 8 characters') with 400 Bad Request and persists no user`; `backend/tests/integration/auth.register.test.ts` -> `POST /api/auth/register rejects invalid input ('missing password') with 400 Bad Request and persists no user`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-04 — User Login with Signed JWT HttpOnly Cookie (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/auth/login verifies valid credentials, issues a signed JWT in an HttpOnly SameSite=Lax cookie, and returns safe user fields.
- **Mapped Test Cases (1):**
  - `backend/tests/integration/auth.login.test.ts` -> `POST /api/auth/login authenticates a registered user, sets a signed JWT in an HttpOnly cookie, and returns safe user fields`
- **Passed Tests (1):** `backend/tests/integration/auth.login.test.ts` -> `POST /api/auth/login authenticates a registered user, sets a signed JWT in an HttpOnly cookie, and returns safe user fields`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-04B — Login Rejection for Invalid Credentials (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/auth/login rejects unknown email or wrong password with 401 Unauthorized and does not set an access_token cookie.
- **Mapped Test Cases (2):**
  - `backend/tests/integration/auth.login.test.ts` -> `POST /api/auth/login rejects wrong password with 401 Unauthorized and sets no access_token cookie`
  - `backend/tests/integration/auth.login.test.ts` -> `POST /api/auth/login rejects unknown email with 401 Unauthorized and sets no access_token cookie`
- **Passed Tests (2):** `backend/tests/integration/auth.login.test.ts` -> `POST /api/auth/login rejects wrong password with 401 Unauthorized and sets no access_token cookie`; `backend/tests/integration/auth.login.test.ts` -> `POST /api/auth/login rejects unknown email with 401 Unauthorized and sets no access_token cookie`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-05 — JWT Cookie Session Verification & Protected Auth (P0 · Covered & Passing)

- **Expected Behavior:** GET /api/auth/me authenticates valid access_token cookies (200) and rejects missing, malformed, or expired cookies (401).
- **Mapped Test Cases (3):**
  - `backend/tests/integration/auth.session.test.ts` -> `GET /api/auth/me returns 200 and the authenticated user when a valid access_token cookie is sent`
  - `backend/tests/integration/auth.session.test.ts` -> `GET /api/auth/me returns 401 Unauthorized when no access_token cookie is provided`
  - `backend/tests/integration/auth.session.test.ts` -> `GET /api/auth/me returns 401 Unauthorized when the JWT cookie is malformed or expired`
- **Passed Tests (3):** `backend/tests/integration/auth.session.test.ts` -> `GET /api/auth/me returns 200 and the authenticated user when a valid access_token cookie is sent`; `backend/tests/integration/auth.session.test.ts` -> `GET /api/auth/me returns 401 Unauthorized when no access_token cookie is provided`; `backend/tests/integration/auth.session.test.ts` -> `GET /api/auth/me returns 401 Unauthorized when the JWT cookie is malformed or expired`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-06 — User Logout & Cookie Invalidation (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/auth/logout clears the access_token cookie with matching flags and causes subsequent authenticated requests to return 401.
- **Mapped Test Cases (1):**
  - `backend/tests/integration/auth.session.test.ts` -> `POST /api/auth/logout clears the access_token cookie with matching options and invalidates subsequent /api/auth/me requests`
- **Passed Tests (1):** `backend/tests/integration/auth.session.test.ts` -> `POST /api/auth/logout clears the access_token cookie with matching options and invalidates subsequent /api/auth/me requests`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-07 — Role-Based Access Control (Admin vs Standard User) (P0 · Covered & Passing)

- **Expected Behavior:** Protected admin endpoints return 403 Forbidden for standard USER accounts and permit ADMIN accounts.
- **Mapped Test Cases (1):**
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events forbids standard USER from creating an event with 403 Forbidden`
- **Passed Tests (1):** `backend/tests/integration/events.create.test.ts` -> `POST /api/events forbids standard USER from creating an event with 403 Forbidden`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### AUTH-08 — CORS & CSRF Origin/Referer Protection (P1 · Covered & Passing)

- **Expected Behavior:** Credentialed CORS is restricted to FRONTEND_URL and state-changing cookie-authenticated requests reject untrusted Origin/Referer headers.
- **Mapped Test Cases (4):**
  - `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection allows credentialed CORS only for FRONTEND_URL and omits Access-Control-Allow-Origin for untrusted origins`
  - `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection rejects state-changing requests with untrusted Origin or Referer with 403 Forbidden`
  - `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection allows state-changing requests from the trusted FRONTEND_URL origin`
  - `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection sets defensive security headers and disables X-Powered-By`
- **Passed Tests (4):** `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection allows credentialed CORS only for FRONTEND_URL and omits Access-Control-Allow-Origin for untrusted origins`; `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection rejects state-changing requests with untrusted Origin or Referer with 403 Forbidden`; `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection allows state-changing requests from the trusted FRONTEND_URL origin`; `backend/tests/integration/auth.security.test.ts` -> `CORS and Origin/Referer CSRF protection sets defensive security headers and disables X-Powered-By`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### EVT-01 — Create Event (Admin Only, Unique Code, Validations) (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/events creates an event with unique eventCode, integer paise price, and valid seat counts (ADMIN only; 409 on duplicate code, 400 on invalid input, 403 for USER).
- **Mapped Test Cases (9):**
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events allows ADMIN to create an event and persists it in SQLite with availableSeats equal to totalSeats`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects unauthenticated requests to POST /api/events with 401 Unauthorized`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects duplicate eventCode (including case variations) with 409 Conflict`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('negative ticketPricePaise') with 400 Bad Request`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('fractional ticketPricePaise') with 400 Bad Request`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('zero totalSeats') with 400 Bad Request`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('invalid category') with 400 Bad Request`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('invalid dateTime') with 400 Bad Request`
  - `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects non-HTTP(S) imageUrl schemes such as javascript: and data: with 400 Bad Request`
- **Passed Tests (9):** `backend/tests/integration/events.create.test.ts` -> `POST /api/events allows ADMIN to create an event and persists it in SQLite with availableSeats equal to totalSeats`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects unauthenticated requests to POST /api/events with 401 Unauthorized`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects duplicate eventCode (including case variations) with 409 Conflict`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('negative ticketPricePaise') with 400 Bad Request`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('fractional ticketPricePaise') with 400 Bad Request`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('zero totalSeats') with 400 Bad Request`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('invalid category') with 400 Bad Request`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects invalid event payload ('invalid dateTime') with 400 Bad Request`; `backend/tests/integration/events.create.test.ts` -> `POST /api/events rejects non-HTTP(S) imageUrl schemes such as javascript: and data: with 400 Bad Request`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### EVT-02 — List Upcoming Events & Search/Filter (P1 · Covered & Passing)

- **Expected Behavior:** GET /api/events returns upcoming events; GET /api/events/search filters by name, venue, category, date range, and price range without colliding with :id route.
- **Mapped Test Cases (4):**
  - `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search rejects unauthenticated requests to GET /api/events and GET /api/events/search with 401`
  - `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search returns only upcoming events sorted chronologically from GET /api/events`
  - `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search filters upcoming events by name, venue, category, date range, and price range via GET /api/events/search`
  - `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search returns event details via GET /api/events/:id and returns 404 for unknown events or 401 if unauthenticated`
- **Passed Tests (4):** `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search rejects unauthenticated requests to GET /api/events and GET /api/events/search with 401`; `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search returns only upcoming events sorted chronologically from GET /api/events`; `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search filters upcoming events by name, venue, category, date range, and price range via GET /api/events/search`; `backend/tests/integration/events.query.test.ts` -> `GET /api/events and GET /api/events/search returns event details via GET /api/events/:id and returns 404 for unknown events or 401 if unauthenticated`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### EVT-03 — Update Event, Add Seats & Historical Price Preservation (P0 · Covered & Passing)

- **Expected Behavior:** PUT /api/events/:id and POST /api/events/:id/add-seats enforce ADMIN auth, unique eventCode, prevent reducing seats below confirmed reservations, and reject adding seats after start time.
- **Mapped Test Cases (6):**
  - `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats allows ADMIN to update an event and recalculates availableSeats while preserving reserved seats`
  - `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats rejects reducing totalSeats below confirmed reserved seats with 409 Conflict`
  - `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats rejects updating an event with another event code (409) and enforces ADMIN/404 checks`
  - `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats allows ADMIN to add seats to an upcoming event and blocks USER or invalid seat counts`
  - `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats rejects adding seats to an event that has already started with 409 Conflict`
  - `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats allows ADMIN to clear optional description and imageUrl to null on PUT /api/events/:id`
- **Passed Tests (6):** `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats allows ADMIN to update an event and recalculates availableSeats while preserving reserved seats`; `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats rejects reducing totalSeats below confirmed reserved seats with 409 Conflict`; `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats rejects updating an event with another event code (409) and enforces ADMIN/404 checks`; `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats allows ADMIN to add seats to an upcoming event and blocks USER or invalid seat counts`; `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats rejects adding seats to an event that has already started with 409 Conflict`; `backend/tests/integration/events.manage.test.ts` -> `PUT /api/events/:id and POST /api/events/:id/add-seats allows ADMIN to clear optional description and imageUrl to null on PUT /api/events/:id`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### EVT-04 — Delete Eligible Event (Block If Booking History Exists) (P1 · Covered & Passing)

- **Expected Behavior:** DELETE /api/events/:id deletes events with zero booking history (ADMIN only) and rejects deletion with 409 when booking history exists.
- **Mapped Test Cases (3):**
  - `backend/tests/integration/events.delete.test.ts` -> `DELETE /api/events/:id allows ADMIN to delete an event with zero booking history`
  - `backend/tests/integration/events.delete.test.ts` -> `DELETE /api/events/:id rejects deleting an event that has booking history with 409 Conflict`
  - `backend/tests/integration/events.delete.test.ts` -> `DELETE /api/events/:id forbids standard USER with 403 and returns 404 for nonexistent events`
- **Passed Tests (3):** `backend/tests/integration/events.delete.test.ts` -> `DELETE /api/events/:id allows ADMIN to delete an event with zero booking history`; `backend/tests/integration/events.delete.test.ts` -> `DELETE /api/events/:id rejects deleting an event that has booking history with 409 Conflict`; `backend/tests/integration/events.delete.test.ts` -> `DELETE /api/events/:id forbids standard USER with 403 and returns 404 for nonexistent events`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### BKG-01 — Book Tickets (Atomic Seat Decrement & Server Total Paise) (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/events/:id/book validates integer tickets >= 1, rejects past or sold-out events, calculates integer totalPricePaise server-side, stores CONFIRMED record, and leaves seats untouched on failure.
- **Mapped Test Cases (6):**
  - `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book books tickets atomically, computes integer paise total server-side, decrements seats, and stores CONFIRMED booking`
  - `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('zero tickets') with 400 Bad Request and leaves seats unchanged`
  - `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('negative tickets') with 400 Bad Request and leaves seats unchanged`
  - `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('fractional tickets') with 400 Bad Request and leaves seats unchanged`
  - `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('missing tickets') with 400 Bad Request and leaves seats unchanged`
  - `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects insufficient seats (409), nonexistent event (404), started event (409), and unauthenticated requests (401)`
- **Passed Tests (6):** `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book books tickets atomically, computes integer paise total server-side, decrements seats, and stores CONFIRMED booking`; `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('zero tickets') with 400 Bad Request and leaves seats unchanged`; `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('negative tickets') with 400 Bad Request and leaves seats unchanged`; `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('fractional tickets') with 400 Bad Request and leaves seats unchanged`; `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects invalid ticket count ('missing tickets') with 400 Bad Request and leaves seats unchanged`; `backend/tests/integration/bookings.book.test.ts` -> `POST /api/events/:id/book rejects insufficient seats (409), nonexistent event (404), started event (409), and unauthenticated requests (401)`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### BKG-02 — Concurrent Booking Oversell Prevention (Real SQLite) (P0 · Covered & Passing)

- **Expected Behavior:** Simultaneous booking attempts against SQLite never oversell available capacity, never make availableSeats negative, and leave zero partial updates on failure.
- **Mapped Test Cases (2):**
  - `backend/tests/integration/bookings.concurrency.test.ts` -> `Booking concurrency safety (real SQLite) prevents overselling when 10 users concurrently book 2 tickets each on a 5-seat event`
  - `backend/tests/integration/bookings.concurrency.test.ts` -> `Booking concurrency safety (real SQLite) allows only one winner when 6 users concurrently race for the final remaining seat`
- **Passed Tests (2):** `backend/tests/integration/bookings.concurrency.test.ts` -> `Booking concurrency safety (real SQLite) prevents overselling when 10 users concurrently book 2 tickets each on a 5-seat event`; `backend/tests/integration/bookings.concurrency.test.ts` -> `Booking concurrency safety (real SQLite) allows only one winner when 6 users concurrently race for the final remaining seat`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### BKG-03 — User Booking History & Historical Price Preservation (P0 · Covered & Passing)

- **Expected Behavior:** GET /api/bookings/me returns only the logged-in user's bookings (including cancelled records) with original unitPricePaise and totalPricePaise unchanged after admin price edits.
- **Mapped Test Cases (2):**
  - `backend/tests/integration/bookings.history.test.ts` -> `GET /api/bookings/me returns only the logged-in user bookings (including cancelled) and rejects unauthenticated requests`
  - `backend/tests/integration/bookings.history.test.ts` -> `GET /api/bookings/me preserves historical unitPricePaise and totalPricePaise after an admin increases the event ticket price`
- **Passed Tests (2):** `backend/tests/integration/bookings.history.test.ts` -> `GET /api/bookings/me returns only the logged-in user bookings (including cancelled) and rejects unauthenticated requests`; `backend/tests/integration/bookings.history.test.ts` -> `GET /api/bookings/me preserves historical unitPricePaise and totalPricePaise after an admin increases the event ticket price`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

### BKG-04 — Booking Cancellation (Owner Only, Before Start, Once Only) (P0 · Covered & Passing)

- **Expected Behavior:** POST /api/bookings/:id/cancel enforces owner-only access, rejects started or already-cancelled bookings, restores seats atomically exactly once, and handles concurrent cancel attempts safely.
- **Mapped Test Cases (4):**
  - `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel allows the booking owner to cancel before event start, restores seats once, and preserves history`
  - `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel forbids cancelling another user booking (even by ADMIN), and rejects 401/404 without altering seats`
  - `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel rejects cancellation after event start and rejects double cancellation without restoring seats twice`
  - `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel restores seats exactly once under 5 concurrent cancellation requests on real SQLite`
- **Passed Tests (4):** `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel allows the booking owner to cancel before event start, restores seats once, and preserves history`; `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel forbids cancelling another user booking (even by ADMIN), and rejects 401/404 without altering seats`; `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel rejects cancellation after event start and rejects double cancellation without restoring seats twice`; `backend/tests/integration/bookings.cancel.test.ts` -> `POST /api/bookings/:id/cancel restores seats exactly once under 5 concurrent cancellation requests on real SQLite`
- **Failed Tests (0):** None
- **Unverified Tests (0):** None
- **Missing Coverage:** No

## Unmapped Executed Tests

None — every executed test case is explicitly mapped.
