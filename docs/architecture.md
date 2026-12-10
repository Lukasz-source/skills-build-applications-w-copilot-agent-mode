# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep routing and presentation in React components; use the shared API client for relative `/api` requests and render loading, empty, error, and data states accessibly.
- Logic tier decision: Keep Express responsible for HTTP behavior and route validation; keep business operations in the service layer, with domain errors mapped to deliberate 4xx responses instead of server errors.
- Data tier decision: Enforce required fields with Mongoose schemas, use ObjectIds for user/team references, and preserve existing application records while making seed operations idempotent.
- Activity tracking approach: Validate submitted `userId`, `teamId`, `type`, and `minutes`; reject malformed or missing references with a 4xx response, then create an activity with computed positive points and an `occurredAt` timestamp.
- Team management approach: Require a team name and mascot, default `members` to an empty array, create teams with submitted members, and expose the submitted name, mascot, and member IDs from list and create responses.
- Leaderboard approach: Aggregate activity points by team, sort teams by total points descending, and add a 1-based rank so teams with equal or lower totals remain in deterministic standings.
- Workout suggestions approach: Find the seeded or existing user by exact email, derive the user's goal or recent activity focus, filter or rank matching workouts, and include a reason tied to that goal or recent activity. Return a 4xx for unknown emails.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Meaning: Verifies Mongoose required fields, defaults, references, representative seed data, and idempotent seeding. Failures indicate missing model validation or broken seed relationships.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Meaning: Verifies activity/team validation and responses, leaderboard ranking, and email-based workout suggestions. Failures indicate incomplete routes, service logic, 4xx handling, aggregation, or workout matching.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Meaning: Verifies each route fetches its API capability and renders data, pending, empty, and failure states accessibly. Failures indicate missing API integration or presentation-state handling.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Meaning: Catches TypeScript and backend compilation errors. Run after data and API implementation and require a clean exit before proceeding.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Meaning: Catches frontend TypeScript and Vite production-build errors. Run after presentation implementation and require a clean exit.
