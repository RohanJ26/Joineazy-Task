# Joineazy — groups and assignments

Students form their own groups, invite or add classmates, and confirm that work was uploaded to OneDrive. A teacher shares each assignment with one group or with every student, then tracks who has confirmed.

The app does not store files. OneDrive holds the upload. This app records the confirmation.

## Stack

- Frontend: React, React Router, Tailwind CSS, Vite
- Backend: Node.js, Express
- Database: PostgreSQL 16
- Auth: JWT, roles `student` and `admin`
- Local database: Docker Compose

## Run it locally

Requirements: Node 20+, Docker Desktop.

```bash
docker compose up -d
cd backend
copy .env.example .env
npm install
npm run db:reset
npm run dev
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The API is http://localhost:4000 and the Vite dev server proxies `/api` to it.

`npm run db:reset` drops the schema and loads the demo below. Demo passwords are for local use only.

| Person | Email | Password | Student ID |
|---|---|---|---|
| Priya Shah, teacher | teacher@joineazy.dev | teacher123 | — |
| Asha Menon | asha@joineazy.dev | student123 | S1001 |
| Rohan Iyer | rohan@joineazy.dev | student123 | S1002 |
| Meera Kapoor | meera@joineazy.dev | student123 | S1003 |
| Dev Patel | dev@joineazy.dev | student123 | S1004 |

The login page can fill the teacher, Asha, and Dev accounts.

### What the seed shows

- Asha owns Alpha. She added Rohan. Meera accepted an invite, so Alpha has three members.
- Rohan owns Beta and has a pending invite out to Dev. Dev is not in a group yet.
- Lab report is shared with Alpha and already confirmed by Asha.
- Individual reflection is shared with every student. Only Rohan has confirmed it.
- Dev can see the reflection and the Beta invite. Dev cannot see the lab report.

## How a request moves

```text
Browser (React)
  -> JWT in Authorization: Bearer
  -> Express route (role + membership checks)
  -> PostgreSQL
```

Students register themselves. The teacher account is seeded. There is no teacher signup. The token lasts 7 days. Each request loads the user from the database, so a deleted account cannot keep calling the API.

A student sees an assignment when it is shared with every student, or when it is shared with a group they have joined. A pending invite does not grant access.

## Product rules

- A student may belong to many groups.
- The owner can add a registered student immediately, or invite them by email or student ID. An invite counts only after they accept.
- The owner can remove other members and delete the group. Another member can leave. The owner stays until the group is deleted.
- Sharing with one group stores one confirmation for that group. Any current member can confirm. Every member is then covered by that result.
- Sharing with all students stores one confirmation per student, including students who register later and students who are in no group.
- Confirming is two steps in the UI. The API accepts it only when the body is `{ "acknowledged": true }`. A second confirm returns 409.
- The share target is fixed after create. Title, description, due date, and the OneDrive link can still be edited.

## API

All bodies are JSON. Protected routes need `Authorization: Bearer <token>`. Errors look like `{ "error": "message" }`.

### Auth

| Method | Path | Who | Body |
|---|---|---|---|
| POST | `/api/auth/register` | public | `name`, `email`, `password`, `studentId` |
| POST | `/api/auth/login` | public | `email`, `password` |
| GET | `/api/auth/me` | signed in | — |

Register and login return `{ token, user }`.

### Groups and invites

| Method | Path | Who |
|---|---|---|
| POST | `/api/groups` | student. Body `{ name }`. Creator becomes owner and member |
| GET | `/api/groups` | student. Groups they belong to, with progress |
| GET | `/api/groups/:id` | member, or the teacher |
| POST | `/api/groups/:id/members` | owner. Body `{ email }` or `{ studentId }` |
| POST | `/api/groups/:id/invites` | owner. Same body as add |
| DELETE | `/api/groups/:id/members/:userId` | owner |
| POST | `/api/groups/:id/leave` | member who is not the owner |
| DELETE | `/api/groups/:id` | owner |
| GET | `/api/invites` | student. Their pending invites |
| POST | `/api/invites/:id/accept` | invitee |
| POST | `/api/invites/:id/decline` | invitee |
| DELETE | `/api/invites/:id` | owner, cancels a pending invite |

### Assignments

| Method | Path | Who |
|---|---|---|
| GET | `/api/assignments` | student sees their own scope. Teacher sees all, with progress counts |
| POST | `/api/assignments` | teacher |
| GET | `/api/assignments/:id` | student if it applies to them. Teacher always. Hidden assignments return 404 |
| PATCH | `/api/assignments/:id` | teacher. Does not change who it was shared with |
| DELETE | `/api/assignments/:id` | teacher |
| POST | `/api/assignments/:id/confirm` | student member, or the student themselves for an all-students assignment |

Create body:

```json
{
  "title": "Lab report",
  "description": "Upload the report, then confirm.",
  "dueAt": "2026-12-25T12:00:00.000Z",
  "oneDriveUrl": "https://onedrive.live.com/edit.aspx?id=lab-report",
  "audience": "group",
  "groupId": "uuid"
}
```

Use `"audience": "all_students"` and omit `groupId` to share with every student. The OneDrive link must be `https`.

### Dashboards

| Method | Path | Who |
|---|---|---|
| GET | `/api/student/home` | student. Personal assignments, groups, pending invites |
| GET | `/api/admin/home` | teacher. Counts and per-assignment progress |
| GET | `/api/admin/groups` | teacher. Every group, its members, and progress |
| GET | `/api/health` | public. Checks the database |

Group progress is confirmed group assignments divided by assignments shared with that group. Personal progress uses only assignments shared with every student. A group with nothing assigned shows “No assignments yet” rather than 0%.

## Database

```mermaid
erDiagram
  users ||--o{ groups : creates
  users ||--o{ group_members : joins
  groups ||--o{ group_members : has
  users ||--o{ group_invites : receives
  groups ||--o{ group_invites : sends
  groups ||--o{ assignments : "optional target"
  users ||--o{ assignments : publishes
  assignments ||--o{ submissions : tracks
  users ||--o{ submissions : "confirmed by"
```

- `users` — name, email, password hash, role, student ID. Student ID is required for students and empty for the teacher.
- `groups` — name and owner.
- `group_members` — one row per student per group.
- `group_invites` — pending, accepted, or declined. Only one pending invite per student per group.
- `assignments` — title, description, due date, OneDrive URL, and either a group id or audience `all_students`.
- `submissions` — one row per assignment per group, or one row per assignment per student. Stores who confirmed and when.

Deleting a group removes its members, invites, group assignments, and those confirmations. Removing a member does not undo a confirmation the group already made.

The SQL file is `backend/src/sql/001_schema.sql`.

## Design choices

- Add and invite are separate. Add is instant. Invite waits for accept, so a student is not dropped into a group they have not seen.
- “All students” is not “all groups.” A student in two groups would otherwise have to confirm the same personal assignment twice. Group work stays on the group. Personal work stays on the student.
- Audience `all_students` is computed from the live student list, so a student who registers tomorrow still receives it. A group assignment does not follow new groups.
- The two-step confirm is enforced by the UI and by `acknowledged: true` on the server. Membership and scope are checked again on the server.
- Passwords are hashed with bcrypt. Queries are parameterized.
- Docker runs Postgres locally. The frontend and API stay separate processes so the UI can be hosted on Vercel or Netlify and the API on a host that can reach Postgres.

## Deploy to Render

The root `render.yaml` defines a static frontend, Node API, and PostgreSQL database. To deploy:

1. Push the repository to GitHub and connect it to Render with **New > Blueprint**.
2. Confirm the API and PostgreSQL use the Free plans in Render's review. Enter `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in Render's secret prompts. Do not put these values in Git.
3. Render creates the schema on API startup and creates the admin account once after the first successful API deployment.
4. After the first deployment, remove the three `ADMIN_*` variables from the API service's Render environment. Keep `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_ORIGIN`.
5. Open the frontend's Render URL and sign in with the admin credentials you chose. Students can register through the app.

The demo `npm run db:reset` command drops the schema and loads predictable demo accounts. Use it only with a disposable local database, never on a deployed database. The production startup command applies the schema without dropping existing data.

Render's Free web services sleep while idle, and Free PostgreSQL databases expire 30 days after creation. Free tiers are for demos and testing, not durable production use. Render notes some usage overages can incur charges if a payment method is attached; review the limits and set a workspace spend limit before deploying.

`VITE_API_URL` is empty in local dev because Vite proxies `/api`. The Render Blueprint sets it to the API's public URL for production.

## Layout

```text
frontend/     React app
backend/      Express API, SQL schema, seed
docker-compose.yml
```
