# StagePass - Event Ticket Booking System

StagePass is a full-stack event discovery and ticket booking application built for the Incubyte Software Craftsmanship Apprentice assessment. It supports registration and login, role-based event management, ticket booking and cancellation, concurrent seat protection, and responsive event discovery.

The application uses a modular Express/Prisma backend and a React single-page application. Business rules are enforced by the backend; the frontend provides a clear, accessible interface for users and administrators.

## Key Features

### Users

- Register with a standard `USER` role
- Log in and restore sessions through an HttpOnly JWT cookie
- Browse upcoming events sorted by start time
- Search by name, venue, category, date, or paise price range
- View event details and available seats
- Book one or more tickets
- View personal booking history, including cancelled bookings
- Cancel eligible bookings before the event begins

### Administrators

- Create events
- Update event details
- Add seats
- Delete events that have no booking history
- Manage event descriptions and image URLs

### Booking Safety

- Ticket quantities must be whole numbers of at least one
- Bookings cannot be made after an event starts
- Available seats cannot become negative
- Booking totals are calculated in integer paise
- Original booking prices are preserved when event prices change
- Cancellation restores seats exactly once
- Concurrent operations use real SQLite database transactions

## Technology Stack

### Backend

- Node.js
- TypeScript
- Express
- SQLite
- Prisma
- Zod
- bcrypt
- JSON Web Tokens
- Cookie-parser
- CORS
- Vitest
- Supertest

### Frontend

- React
- TypeScript
- React Router
- Tailwind CSS
- Vite
- React Testing Library
- Vitest
- jsdom

## Architecture

The backend follows a modular monolithic structure:

```text
HTTP Request
  -> Router
  -> Controller
  -> Service
  -> Repository
  -> Prisma / SQLite
```

Authentication middleware reads the signed JWT from the `access_token` HttpOnly cookie. Role middleware separates standard users from administrators. State-changing requests are also checked against the configured trusted frontend origin.

```text
backend/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  src/
    config/
    controllers/
    middleware/
    repositories/
    routes/
    services/
    utils/
    validators/
    app.ts
    server.ts

frontend/
  src/
    components/
    context/
    pages/
    services/
    styles/
    tests/
    types/
    App.tsx
    main.tsx
```

## Database Model

Prisma manages the SQLite database.

- `User`: authenticated identity, unique email, password hash, role, and bookings
- `Event`: event code, description, image, schedule, paise price, and seat counts
- `Booking`: owner, event, quantity, price snapshot, booking time, and status

Important constraints and business rules include:

- User emails are unique
- Event codes are unique
- Ticket prices are stored as integer paise
- Booking totals are also stored as integer paise
- Booking history remains after a booking is cancelled
- Events with booking history cannot be deleted
- Booking relations use restricted deletes

## Local Setup

### Prerequisites

- Node.js 18 or newer
- npm
- Git
- PowerShell or another terminal

No root-level workspace package is required. Backend and frontend dependencies are installed separately.

### 1. Clone the Repository

```powershell
git clone https://github.com/MrNasrulla15/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### 2. Configure Environment Variables

Copy the backend example environment file and replace placeholder values for local use:

```powershell
Copy-Item backend\.env.example backend\.env
```

The backend requires:

| Variable | Purpose |
| --- | --- |
| `PORT` | Express server port, normally `4000` |
| `NODE_ENV` | `development` or `production` |
| `DATABASE_URL` | SQLite URL relative to `backend/prisma/` |
| `JWT_SECRET` | Strong secret used to sign JWT cookies |
| `JWT_EXPIRES_IN` | JWT lifetime, for example `1d` |
| `FRONTEND_URL` | Trusted frontend origin for CORS and Origin/Referer checks |
| `SEED_ADMIN_NAME` | Name assigned by the seed script |
| `SEED_ADMIN_EMAIL` | Admin account email |
| `SEED_ADMIN_PASSWORD` | Local seed password with at least eight characters |

Never commit real `.env` files or secrets. `.gitignore` excludes environment files and SQLite database files.

Create the frontend environment file if needed:

```powershell
Copy-Item frontend\.env.example frontend\.env
```

It currently defines:

```text
VITE_API_URL=http://localhost:4000
```

### 3. Install Backend Dependencies

```powershell
cd backend
npm install
```

### 4. Generate the Prisma Client and Apply Migrations

From `backend/`:

```powershell
npm run prisma:generate
npm run prisma:migrate
```

For a fresh local database, migration deployment can be run explicitly:

```powershell
npx prisma migrate deploy
```

Migration files are stored under `backend/prisma/migrations/`.

### 5. Seed the Development Database

Set the seed variables in `backend/.env`, then run:

```powershell
npm run prisma:seed
```

The seed script:

- Creates or updates the controlled admin account
- Never exposes public admin registration
- Adds five example upcoming events if they do not already exist

Use local credentials only. Do not reuse seed credentials in deployment.

### 6. Start the Backend

```powershell
npm run dev
```

The API is available at `http://localhost:4000`.

For compiled backend execution:

```powershell
npm run build
npm start
```

### 7. Install and Start the Frontend

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

The application is available at `http://localhost:5173`.

## API Overview

All event and booking operations require authentication unless explicitly noted by the route implementation.

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a standard `USER` |
| `POST` | `/api/auth/login` | Public | Validate credentials and set the JWT cookie |
| `POST` | `/api/auth/logout` | Authenticated | Clear the authentication cookie |
| `GET` | `/api/auth/me` | Authenticated | Restore the current session |

### Events

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events` | `ADMIN` | Create an event |
| `GET` | `/api/events` | Authenticated | List upcoming events |
| `GET` | `/api/events/search` | Authenticated | Search and filter events |
| `GET` | `/api/events/:id` | Authenticated | Get event details |
| `PUT` | `/api/events/:id` | `ADMIN` | Update an event |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Add seats |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete an event with no booking history |

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically book tickets |
| `GET` | `/api/bookings/me` | Authenticated | View the current user's booking history |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel once and restore seats |

Example booking request:

```json
{
  "tickets": 2
}
```

## Security Behavior

- Passwords are hashed with bcrypt
- Public registration cannot assign `ADMIN`
- JWTs are stored in an HttpOnly, `SameSite=Lax` cookie
- CORS is limited to `FRONTEND_URL`
- State-changing requests validate trusted Origin/Referer headers
- User identity for bookings comes from the verified session, not request bodies
- API errors use generic messages without database or stack details
- Prisma, Zod, authorization middleware, and foreign-key constraints enforce boundaries
- Optional HTTP image fields and category values are validated

For production, configure HTTPS and use a strong random `JWT_SECRET`. Also ensure `NODE_ENV=production` so secure-cookie behavior follows the application's environment configuration.

## Testing

### Backend

Run type checking and integration tests from `backend/`:

```powershell
npm run typecheck
npm run build
npm test
npm run test:inventory
```

The test inventory is generated at `test-inventory.md`. It should be run from `backend/` with:

```powershell
npm run test:inventory
```

Backend tests use Supertest and Vitest with a real SQLite test database. Test setup cleans database records and avoids mocking Prisma transactions for integration and concurrency scenarios.

### Frontend

Run frontend checks from `frontend/`:

```powershell
npm run typecheck
npm run build
npm test
```

Frontend tests use React Testing Library and Vitest for authentication, event discovery, booking workflows, duplicate submission protection, and admin actions.

## Test Report

The following results represent the repository's latest recorded verification.

| Area | Result |
| --- | --- |
| Backend requirement inventory | 17 of 17 covered and passing |
| Backend integration tests | 56 passed, 0 failed |
| Frontend test suites | 4 passed |
| Frontend test cases | 18 passed, 0 failed |
| Frontend production build | Passed |
| Backend typecheck/build | Passed |

The authoritative generated backend matrix is [test-inventory.md](./test-inventory.md).

These automated results do not replace manual browser verification. During the manual review, the application was checked through registration, login, discovery, booking, cancellation, and administrator event management flows.

## Application Screenshots

The following captures are the main visual evidence from the completed application:

| Flow | Screenshot |
| --- | --- |
| Authentication | [Login](./screenshots/01-login.png) |
| Event discovery | [Desktop dashboard](./screenshots/02-event-discovery.png) |
| Responsive layout | [Mobile discovery](./screenshots/03-event-discovery-mobile.png) |
| Booking | [Event details and confirmation](./screenshots/04-event-details-booking.png) |
| User history | [My Bookings](./screenshots/05-my-bookings.png) |
| Administration | [Admin event management](./screenshots/06-admin-management.png) |

### Login

![StagePass login page](./screenshots/01-login.png)

### Event Discovery

![StagePass event discovery dashboard](./screenshots/02-event-discovery.png)

### Mobile Event Discovery

![StagePass mobile event discovery layout](./screenshots/03-event-discovery-mobile.png)

### Event Details and Booking Confirmation

![StagePass event details and confirmation state](./screenshots/04-event-details-booking.png)

### My Bookings

![StagePass booking history and cancellation](./screenshots/05-my-bookings.png)

### Administrator Event Management

![StagePass admin event management](./screenshots/06-admin-management.png)

## Development Process

The implementation followed a test-first approach for meaningful backend behavior and important frontend workflows:

1. Write or add a focused failing test
2. Run the test and confirm the RED failure
3. Implement the smallest behavior that makes it pass
4. Commit the GREEN implementation separately
5. Refactor only where it improved clarity or removed duplication
6. Run targeted and relevant regression checks

Configuration, dependency setup, documentation, styling, and screenshot capture were treated as non-behavioral setup work where RED/GREEN commits were not necessary.

## Known Limitations

- SQLite is a file-based database and was validated using real integration and concurrency tests with a busy timeout. This project does not include a production PostgreSQL deployment.
- SQLite concurrency is handled and tested, but high-volume multi-server production deployments would require a more scalable database architecture.
- The application is a local/full-stack project and has not been deployed to a public hosting service.
- Dependency audit advisories were reviewed. Major upgrades that could introduce breaking changes were not applied without a separate approval.
- ChatGPT, Gemini and Codex conversation exports should be added if original exports become available. The repository should not claim exports that do not exist.

## My AI Usage

I used AI tools as development aids, while retaining human ownership of requirements, design decisions, code review, testing, and manual verification.

### Google Gemini

Google Gemini was used for technical research, architecture discussion, requirement interpretation, and the initial development of assessment-oriented master prompts. It helped explore implementation patterns, edge cases, security considerations, TDD structure, and submission requirements.

### ChatGPT

ChatGPT was used as a separate review and judging aid for the prompt-development process. Master prompts drafted with Gemini were reviewed through ChatGPT to identify gaps, ambiguities, missed mitigations, and opportunities to make instructions more precise and efficient. This was a repeated research and prompt-evaluation loop: Gemini contributed research and prompt drafting, while ChatGPT was used to challenge the drafts and improve them before they were used for development.

The goal was not to generate an unchecked implementation prompt, but to improve prompt quality through independent AI review. The resulting prompts were still assessed against the repository and the actual Incubyte PDF, not accepted solely because an AI tool considered them valid.

### Antigravity

Antigravity served as the primary IDE coding agent during implementation and the initial audit. It helped create and refactor application code, write tests, inspect failures, document findings, and maintain the RED/GREEN/REFACTOR workflow. Major implementation decisions and Git operations were reviewed and explicitly approved during the development process.

Development was interrupted by an Antigravity quota limit. Antigravity's work then continued through an alternate Copilot SDK coding workflow. This interruption is recorded factually and does not imply that existing implementation or test history was fabricated.

### Codex and Copilot SDK

After Antigravity's usage quota was exhausted, I supplied Codex with the available Antigravity history and a handoff prepared through additional Gemini research and ChatGPT prompt review. Codex continued the remaining repository audit and remediation, provided the final README and delivery workflow, and ran the verification commands reported here. I reviewed and approved each implementation, commit and submission decision.

In this repository, "Codex" refers to the Copilot SDK coding workflow used during the handoff. It continued the repository audit and remediation, including:

- Repository and Git discovery
- Verification of historical findings against current source
- F2/F3/F4/F6/F8 remediation
- Duplicate-booking and submit-lock review
- README preparation
- Test verification and screenshot refresh

Each implemented fix was developed only after the relevant test and approval stage. I ran the tests and manually verified application behaviour rather than relying exclusively on AI-generated claims.

### Human Oversight

I directed the work, selected implementation approaches, reviewed diffs, requested TDD phases separately, approved commits and pushes, ran local verification, and manually checked the application. AI output was treated as assistance to review, test, and validate, not as independent proof that the project was complete.

### AI Co-author History

AI-assisted commits include an AI co-author trailer wherever that assistance was recorded by the development workflow. Commit `bd2d025` (`feat(auth): implement basic user registration with SQLite persistence`) did involve Antigravity-assisted implementation, but it lacks the co-author trailer. The commit is preserved unchanged, and no history rewrite or retroactive trailer amendment has been performed.

### Reflection on AI Impact

AI improved my development workflow by helping me organize the assessment requirements, challenge technical assumptions, prepare focused test ideas, inspect large areas of the codebase, and identify repeatable gaps faster. It was most useful as a structured second reviewer: Gemini helped develop and broaden the master prompts, while ChatGPT judged those drafts and helped close gaps before implementation.

It did not replace engineering judgment. I still had to verify the repository, inspect the actual implementation, approve individual phases, run tests, review diffs, correct AI mistakes, and decide when a finding was real or unnecessary. For example, premature or speculative fixes were avoided, and each approved functional fix was tested through the RED/GREEN workflow rather than assumed to work because it looked reasonable.

GitHub Copilot/Copilot SDK also increased iteration speed for repository discovery and implementation continuity, but every committed change remained subject to human review. The most important practice was to separate AI suggestions from evidence: the implementation, test output, browser state, Git history, and assessment PDF were the sources of truth.

## AI Conversation History

The repository's `prompts/` directory contains both available Antigravity representations:

- `prompts/antigravity_session_01.md` is a retained Markdown transcript copy that was redacted for sensitive values and local paths.
- `prompts/antigravity_session_01.jsonl` is a valid 1,480-line redacted derivative generated from the native Antigravity `transcript_full.jsonl` export. It is not claimed to be an untouched, byte-for-byte native export.

The redaction process removed credentials and local paths and preserved the remaining conversational content. Neither Antigravity file was converted back into a reconstructed or summarized session.

Original ChatGPT and Google Gemini conversation exports are not currently available in `prompts/`. A separate Codex conversation export is also unavailable. These sessions are therefore not claimed to be complete or included; no missing conversation has been reconstructed or presented as an original export.

## Repository Hygiene

Before submission:

- Keep secrets and `.env` files out of Git
- Keep SQLite databases out of Git
- Verify no credentials appear in screenshots or README content
- Commit all source, tests, migrations, screenshot, inventory, and prompt deliverables
- Verify the remote repository is public or prepare the Git bundle submission
- Run backend and frontend tests once more
- Confirm every README screenshot path exists

## Submission

The assessment can be submitted through:

1. A public GitHub repository link, or
2. A Git bundle created with:

```powershell
git bundle create event-ticket-booking-system.bundle --all
git bundle verify event-ticket-booking-system.bundle
```
