# Joineazy — courses, groups and assignment acknowledgments

A role-based full-stack app for coursework. Students register, enroll in courses, form their own groups, invite or add classmates, and acknowledge that work was uploaded to OneDrive. Professors run their courses, post assignments for every group or hand-picked groups, and watch submissions come in.

The app does not store files. OneDrive holds the upload; this app records the acknowledgment.

| | |
|---|---|
| **Live app** | https://joineazy-web.vercel.app |
| **Live API** | https://joineazy-api-phi.vercel.app (`GET /api/health` → `{"ok":true}`) |
| **Stack** | React 18, React Router, Tailwind CSS 4, Vite · Node 20, Express, Zod · PostgreSQL 16 |

Round 1 documentation is archived in [`docs/round1-README.md`](docs/round1-README.md).

## Contents

- [What the app does](#what-the-app-does)
- [Screenshots](#screenshots)
- [UI/UX design choices](#uiux-design-choices)
- [Architecture](#architecture)
- [Component structure](#component-structure)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Demo accounts and demo data](#demo-accounts-and-demo-data)
- [Product rules](#product-rules)
- [API reference](#api-reference)
- [Database schema and relationships](#database-schema-and-relationships)
- [Security](#security)
- [Testing](#testing)
- [Deployment](#deployment)
- [Design and deployment decisions](#design-and-deployment-decisions)
- [Repository layout](#repository-layout)

## What the app does

**Students**

- Register and sign in; land on a dashboard of enrolled courses with personal progress, pending invitations and the next deadlines.
- Open a course to see its assignments, their own group in that course and the group's progress.
- Create a group for a course (one group per student per course). The creator is the leader. The leader adds enrolled classmates immediately or invites them by email or student ID; invitees accept or decline from their dashboard.
- Open an assignment for the full brief, due date, submission type and the OneDrive link (opens in a new tab).
- Acknowledge a submission through a two-step confirmation. Individual assignments are acknowledged per student. Group assignments are acknowledged by the group leader only, and the result is reflected for every member.
- Filter their assignment list by status (`Submitted`, `Pending`, `Overdue`).

**Professors (role `admin`)**

- Sign in to an analytics dashboard: courses and students, groups, overall submission rate, overdue count, courses taught, assignments that need attention, and the latest acknowledgments.
- Create, edit and delete courses; manage each course's roster by adding or removing students (by email or student ID).
- Create, edit and delete assignments inside a course: title, description, due date/time, OneDrive link, submission type (`Individual` or `Group`) and, for group work, who receives it — **All groups** in the course or **Specific groups** picked from a list.
- See every group in a course with its leader, members and progress.
- Open an assignment to monitor submissions: per-student or per-group rows with status badges, summary counts (submitted / pending / overdue / total), a progress bar, and a status filter to isolate who is submitted, pending or overdue.
- Edit an assignment's details after posting; once any acknowledgment exists, the submission type and group targeting are locked to protect recorded results.

## Screenshots

All screenshots were captured from the running app and live in [`docs/screenshots/`](docs/screenshots).

### Login and registration

<img src="docs/screenshots/01-login.png" width="820" alt="Login page with brand panel on the left and the sign-in form on the right">

### Student flow

<img src="docs/screenshots/02-student-dashboard.png" width="820" alt="Student dashboard with progress summary, enrolled course cards, invitations and upcoming assignments">

<img src="docs/screenshots/03-student-course.png" width="820" alt="Student course page listing assignments and the student's group">

<img src="docs/screenshots/04-student-assignments.png" width="820" alt="Student assignments list filterable by status">

<img src="docs/screenshots/05-student-assignment-pending.png" width="820" alt="Assignment page with brief, OneDrive link and the acknowledgment prompt">

<img src="docs/screenshots/06-student-assignment-confirm.png" width="820" alt="Two-step acknowledgment dialog asking the student to confirm the upload">

<img src="docs/screenshots/07-student-assignment-confirmed.png" width="820" alt="Assignment page after acknowledgment with a submitted badge and confirmation">

<img src="docs/screenshots/08-student-assignment-group.png" width="820" alt="Group assignment showing group members and that the leader acknowledges for the group">

<img src="docs/screenshots/09-student-group-leader.png" width="820" alt="Group page for the leader with members, pending invites and group assignments">

<img src="docs/screenshots/17-mobile-student-dashboard.png" width="390" alt="Student dashboard on a phone-sized viewport">

### Professor flow

<img src="docs/screenshots/10-professor-dashboard.png" width="820" alt="Professor dashboard with summary stats, courses taught, assignments needing attention and recent acknowledgments">

<img src="docs/screenshots/11-professor-course.png" width="820" alt="Professor course page with roster, groups and assignments">

<img src="docs/screenshots/12-professor-assignment-detail.png" width="820" alt="Professor assignment detail with progress, status counts, filter and per-student submission rows">

<img src="docs/screenshots/13-professor-assignment-form.png" width="820" alt="Assignment form with course, details, submission type and group targeting options">

<img src="docs/screenshots/14-professor-assignments.png" width="820" alt="Professor assignments list across courses with progress">

<img src="docs/screenshots/15-professor-roster.png" width="820" alt="Course roster showing each student's group and individual progress">

<img src="docs/screenshots/16-professor-group.png" width="820" alt="Professor view of a group with its members and group assignments">

## UI/UX design choices

**Visual identity — calm canvas, one confident brand colour.** The product is a daily-use academic tool, so the background is a cool off-white (`#f3f5fa`, token `canvas`) with white cards (`surface`) and dark ink text (`#0e1320`) rather than a stark white-on-black or a heavy dashboard chrome. Cobalt indigo (`#3d4ef2`, token `brand`) is the only brand colour; it carries navigation, primary buttons and progress. Status meaning is kept separate from the brand colour: amber soft for `Pending`/due soon, green soft for `Submitted`, red soft for `Overdue`. That way a green badge always means "done" and an indigo button always means "primary action", whatever screen the student or professor is on. Every colour is a CSS custom property defined once in `frontend/src/index.css` and used through Tailwind utilities like `bg-canvas`, `text-ink`, `text-muted`, `bg-brand-soft`.

**Typography — two families with distinct jobs.** `Bricolage Grotesque` is used only for display headings; it gives the product a friendly, recognizable voice without leaking into body copy. `Inter` is used for everything else at 14px or above with relaxed line-height, because dense tabular content (roster rows, status counts) has to stay readable. Headings use tight tracking and `text-balance` so titles never leave orphans.

**Information architecture — answer "what do I do next?" first.**

- *Student dashboard:* greeting with a personal progress indicator, then pending invitations (the only time-sensitive item that is not an assignment), the enrolled course cards in a responsive grid, and an "Up next" list of unfinished assignments ordered by due date. Every course card links to that course's assignment page, which is the flow the brief asks for: dashboard → course → assignments.
- *Professor dashboard:* four summary statistics (courses with student count, groups, submissions submitted/total with percent, overdue count), the courses taught as cards, a "Needs attention" list sorted by overdue first, then lowest completion, then nearest due date, and a short "Recent acknowledgments" feed. The ordering is deliberate: the dashboard should point to the assignment that most needs action instead of listing everything equally.

**Assignment page — status is never ambiguous.** The header always carries the course code, a type badge (`Individual` / `Group`), a status badge, the due date and the submission state. The brief card holds the description and the OneDrive button. The side column explains what the app expects next:

- Individual work shows a single acknowledgment action with two steps in place: the student presses **Yes, I've submitted**, then a highlighted "Just to confirm" panel states that the step is final and asks for **Confirm acknowledgment** (or Cancel). The server accepts only `{ "acknowledged": true }`.
- Group work shows the group card — member avatars, leader crown, member count — and tells non-leaders who will acknowledge on their behalf. Only the leader gets the button, and the server enforces the same rule, so the UI and the API agree.
- After confirming, a checkmark draws in, a toast confirms the scope ("Reflected for every member of Alpha"), and SWR revalidates so every view showing that assignment updates. A second confirm is rejected with `409`.

**Progress visualization.** One shared set of primitives is used everywhere so the same meaning looks the same: `ProgressBar` and `ProgressRing` for completion, `StatusBadge` for `Submitted` / `Pending` / `Overdue`, `TypeBadge` for `Individual` / `Group`, `StatCard` for dashboard figures. Progress is computed on the server from real counts (an individual assignment counts across enrolled students; a group assignment counts across the groups it was given to), so a full bar always means every target acknowledged.

**Feedback and motion — present, not noisy.** Loading states are skeletons that match the shape of the content rather than spinners in the middle of the page. Mutations disable their button and show a spinner, errors appear in an inline alert, and successful actions raise a short toast. Animations are limited to one entrance sequence (`rise`), the confirmation pop and checkmark draw, and the skeleton shimmer. `prefers-reduced-motion: reduce` disables all of them.

**Accessibility.**

- Forms use real `<label>` elements via the `Field` component, `aria-invalid` on inputs and `aria-describedby` pointing at the error text. Validation messages are written next to the field and repeated on the server through Zod with the same wording.
- Dialogs (`ConfirmDialog`, `Modal`) are announced with `role="dialog"` and `aria-modal`, labelled by their title, move focus into the dialog when opened, keep Tab and Shift+Tab inside it, close with Escape or a backdrop click, and return focus to the control that opened them. Destructive actions (delete course, remove member, delete group, delete assignment, cancel invite) always go through a confirm dialog that names the item and explains what else is removed.
- The icon-only buttons — show/hide password, open/close mobile navigation — have `aria-label`s; decorative icons are `aria-hidden`.
- Focus is always visible (`:focus-visible` outline in brand colour). Colour is never the only status signal: each status badge pairs its tone with a label and an icon.
- Layout is mobile-first. Below `md` the sidebar becomes a top bar with a slide-in drawer; the assignment page collapses from two columns to one; course cards go from three columns to two to one.

**Authentication experience.** Sign-in and registration share a split layout: the brand panel with a real product preview on the left (large screens only), the form on the right. The password field has a visibility toggle, the register form checks the password confirmation on the client before sending it, and the login page offers one-click demo account fill buttons for a professor and a student so an evaluator can get in without typing credentials. On success the client uses the API's `redirectTo` (`/admin` for professors, `/` for students) so role-based redirection is decided in one place — the server.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser — React SPA (Vite, React Router, SWR)"]
    UI["Pages and shared components"]
    API["api.js — fetch wrapper<br/>JWT in Authorization: Bearer"]
    UI --> API
  end

  API -->|"/api/* over HTTPS"| App["Express app (src/app.js)<br/>helmet · CORS allowlist · JSON limit<br/>routes"]
  App --> Access["Validation and access rules<br/>Zod schemas · lib/access.js · lib/assignments.js"]
  Access --> DB[("PostgreSQL<br/>pg pool · versioned SQL migrations")]
```

- **Frontend** is a static single-page app. It keeps no domain data of its own: every screen reads through SWR from the API and revalidates after mutations. The only client state is the JWT (in `localStorage` under `joineazy.token`) and the current user resolved from `GET /api/auth/me`.
- **Backend** is an Express app exported from `backend/src/app.js`. Local development runs it with `node src/index.js`; Vercel runs the same app as a serverless function through `backend/api/index.js`. Routes are split by resource (`auth`, `courses`, `groups`, `assignments`, `dashboard`); shared rules live in `lib/` (`access.js` for who can see and change what, `assignments.js` for the visibility and progress queries, `invites.js`, `students.js`, `rateLimit.js`).
- **Database** is PostgreSQL accessed with `pg` and parameterized SQL. Schema changes are plain SQL files in `backend/src/sql/`, applied in filename order by `src/migrate.js` and recorded in `schema_migrations` so each migration runs once, inside a transaction.

A typical request:

```text
Browser (React)  ──Authorization: Bearer <JWT>──▶  Express route
                                                     │ requireAuth / requireRole
                                                     │ Zod validation
                                                     │ ownership + membership checks
                                                     ▼
                                                  PostgreSQL ──▶ JSON response
```

The JWT is HS256, carries `sub` and `role`, and expires after 7 days. Every authenticated request still reloads the user from the database, so a deleted account or changed role takes effect immediately rather than at token expiry.

## Component structure

```text
frontend/src/main.jsx
└── AuthProvider (auth.jsx) · ToastProvider (components/ui.jsx)
    └── App.jsx — React Router routes, guarded by RequireAuth(role)
        ├── /login, /register           pages/Auth.jsx  (LoginPage, RegisterPage)
        │
        ├── student shell — components/Shell.jsx
        │   ├── /                        pages/student/Dashboard.jsx
        │   ├── /assignments             pages/student/Assignments.jsx
        │   ├── /courses/:id             pages/student/CoursePage.jsx
        │   ├── /assignments/:id         pages/student/AssignmentPage.jsx
        │   └── /groups/:id              pages/GroupPage.jsx
        │
        └── professor shell — components/Shell.jsx
            ├── /admin                          pages/professor/Dashboard.jsx
            ├── /admin/assignments              pages/professor/Assignments.jsx
            ├── /admin/assignments/new          pages/professor/AssignmentForm.jsx
            ├── /admin/assignments/:id          pages/professor/AssignmentDetail.jsx
            ├── /admin/assignments/:id/edit     pages/professor/AssignmentForm.jsx
            ├── /admin/courses/new              pages/professor/CourseForm.jsx
            ├── /admin/courses/:id              pages/professor/CoursePage.jsx
            ├── /admin/courses/:id/edit         pages/professor/CourseForm.jsx
            └── /admin/groups/:id               pages/GroupPage.jsx
```

- `components/ui.jsx` is the small in-house design system: `Button`, `Badge`, `StatusBadge`, `TypeBadge`, `Card`, `ProgressBar`, `ProgressRing`, `Input`, `Textarea`, `Select`, `Field`, `Alert`, `EmptyState`, `Avatar`, `AvatarStack`, `Skeleton`, `PageLoader`, `SuccessCheck`, `BackLink`, `PageHeader`, `StatCard`, `Modal`, `ConfirmDialog`, `ToastProvider` / `useToast`, `Spinner`, `cn`.
- `components/Shell.jsx` renders the role-aware navigation (sidebar on desktop, top bar plus drawer on mobile), the brand mark and sign-out.
- `components/AssignmentRow.jsx` is the shared assignment row used in lists on student and professor screens (title, course, type, status, due date, progress).
- `pages/GroupPage.jsx` is shared by both roles. Members see the group's members, pending invites (leaders) and group assignments; the leader also gets add/invite/remove/cancel/rename/delete controls; a professor gets a read-only view of the same page.
- `api.js` centralises `fetch` (base URL from `VITE_API_URL`, JSON headers, bearer token, `ApiError` with status, a 401 handler that signs the user out) and exports the SWR `fetcher`. `auth.jsx` holds the session (`useAuth`), `format.js` holds date/due formatting.

## Run it locally

Requirements: Node 20 or newer and Docker Desktop.

```bash
# 1. Start PostgreSQL 16 on port 5433
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run db:reset            # drops the schema, runs migrations, loads demo data
npm run dev                 # http://localhost:4000

# 3. Frontend (second terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173. The Vite dev server proxies `/api` to `http://localhost:4000`, so `VITE_API_URL` stays empty locally.

To keep your own professor login, set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` before running `npm run db:reset`: the demo courses, groups, assignments and acknowledgments are then seeded under that account (student accounts stay the same). Leave `ADMIN_EMAIL` unset to get the demo professor `teacher@joineazy.dev` / `teacher123`.

`docker-compose.yml` runs `postgres:16-alpine` with user, password and database all set to `joineazy` on host port **5433**, matching `DATABASE_URL` in `backend/.env.example`.

### Backend scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the API with file watching (`node --watch src/index.js`) |
| `npm start` | Start the API once |
| `npm run start:prod` | Apply pending migrations, then start the API — used by hosts such as Render |
| `npm run db:migrate` | Apply pending SQL migrations only (`node src/setup.js`) |
| `npm run db:reset` | **Drop the schema**, run all migrations, load demo data — the professor comes from `ADMIN_*` when `ADMIN_EMAIL` is set |
| `npm run db:create-admin` | Create or update a professor account from `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` |
| `npm test` | Run the API integration tests against `DATABASE_URL` |

> `npm run db:reset` drops everything in the `public` schema. It is meant for a disposable local database. Never point it at a deployed database — on a server use `npm run db:migrate` (or `start:prod`), which only applies migrations that have not run yet.

### Frontend scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 with the `/api` proxy |
| `npm run build` | Production build to `frontend/dist` |
| `npm run preview` | Serve the production build locally |

## Environment variables

### Backend (`backend/.env`, see `backend/.env.example`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. Local: `postgres://joineazy:joineazy@localhost:5433/joineazy`. `localhost`, `127.0.0.1` and `::1` connect without SSL (as the Docker Postgres expects); every other host uses SSL |
| `JWT_SECRET` | yes | Signing secret for JWTs, at least 16 characters (`openssl rand -base64 32`) |
| `PORT` | no | API port, default `4000` |
| `CLIENT_ORIGIN` | production | Comma-separated list of browser origins allowed by CORS, e.g. `https://joineazy-web.vercel.app`. In non-production, `http(s)://localhost:<port>` and `127.0.0.1` are allowed automatically |
| `ALLOW_VERCEL_PREVIEWS` | no | Set to `true` to also allow `https://*.vercel.app` preview origins |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | for `db:create-admin`, `db:reset` | Professor account. `db:create-admin` creates or updates it; `db:reset` seeds all demo data under it when `ADMIN_EMAIL` is set (name defaults to one derived from the email). Password at least 8 characters |

### Frontend

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Origin of the API for production builds (e.g. `https://joineazy-api-phi.vercel.app`). Leave empty in local dev so Vite's `/api` proxy is used. Build-time value |

## Demo accounts and demo data

`npm run db:reset` loads the following. Passwords are for local and demo use only.

| Role | Name | Email | Password | Student ID |
|---|---|---|---|---|
| Professor | Priya Shah | `teacher@joineazy.dev` | `teacher123` | — |
| Student | Asha Menon | `asha@joineazy.dev` | `student123` | S1001 |
| Student | Rohan Iyer | `rohan@joineazy.dev` | `student123` | S1002 |
| Student | Meera Kapoor | `meera@joineazy.dev` | `student123` | S1003 |
| Student | Dev Patel | `dev@joineazy.dev` | `student123` | S1004 |
| Student | Kabir Nair | `kabir@joineazy.dev` | `student123` | S1005 |
| Student | Sara Fernandes | `sara@joineazy.dev` | `student123` | S1006 |
| Student | Nikhil Verma | `nikhil@joineazy.dev` | `student123` | S1007 |
| Student | Ishita Rao | `ishita@joineazy.dev` | `student123` | S1008 |

The login page has **Try a demo account** buttons that fill the professor and Asha credentials.

When `ADMIN_EMAIL` is set in `backend/.env`, `npm run db:reset` seeds every course, group, assignment and acknowledgment described below under that professor account instead of Priya Shah; the demo buttons still fill the demo credentials above.

**Courses (all taught by Priya):**

| Code | Course | Enrolled students |
|---|---|---|
| CS201 | Data Structures & Algorithms | Asha, Rohan, Meera, Dev, Kabir, Sara |
| CS305 | Database Systems | Asha, Meera, Dev, Sara |
| CS310 | Web Engineering | Asha, Rohan, Nikhil, Ishita |

**Groups:**

- CS201 — **Alpha** (leader Asha; Asha, Rohan, Meera) and **Beta** (leader Dev; Dev, Kabir, Sara)
- CS305 — **Null Pointers** (leader Meera; Meera, Asha, Dev)
- CS310 — **View Source** (leader Rohan; Rohan, Nikhil) and **Byte Club** (leader Ishita; Ishita)

**Invites:** Ishita has a pending invite out to Asha for Byte Club; Rohan's earlier invite to Nikhil was accepted.

**Assignments:** eight across the three courses, mixing individual and group work and a mix of past-due and upcoming deadlines — including a CS201 group lab that Alpha has acknowledged (so it shows 1 of 2 groups complete) and a past-due individual quiz.

**Acknowledgments:** eleven seeded confirmations — individual ones such as Rohan and Meera on Problem set 1, and group ones such as Alpha (confirmed by Asha) on Lab report 1 and Null Pointers (confirmed by Meera) on ER modelling.

### Suggested walkthrough

1. Sign in as the professor → dashboard analytics → open **CS201** → roster, groups, assignments → create a group assignment targeted at *Specific groups* → open it to see per-group status and the status filter.
2. Sign in as **Asha** → dashboard shows three enrolled courses and the Byte Club invitation → open a CS201 group assignment → acknowledge as leader of Alpha → sign in as **Meera** and see the same acknowledgment reflected for every member.
3. Sign in as **Rohan** → on CS201 group work he sees that Alpha's leader acknowledges for the group; in CS310 he leads View Source, so he can acknowledge group work there.
4. Register a new student → the dashboard is empty until the professor adds them to a course from its roster.

## Product rules

**Courses and enrollment**

- Only a professor can create, edit and delete a course; a professor only sees and manages courses they teach. Codes are unique (case-insensitive, normalised to upper case).
- Students only see courses they are enrolled in. A course the viewer may not see returns `404`, so course IDs cannot be probed.
- The professor adds students to a course by email or student ID. Removing a student from a course also removes them from their group in that course (the leader role passes to the next member by join time; if nobody is left the group is deleted) and cancels their pending invites for groups in that course.

**Groups**

- A student may belong to **one group per course**. Creating or joining a second group in the same course is rejected with `409`.
- The creator is the leader. The leader can add an enrolled classmate immediately (only for that course), invite them (pending until accepted, declined, or cancelled), remove non-leader members, rename the group and delete it. A member can leave, except the leader, who must delete the group (or be replaced when removed from the course by the professor).
- Adding a student who has a pending invite to the same group marks that invite accepted.
- Accepting an invite adds the student to the group and declines their other pending invites in the same course. A pending invite grants no access: it does not make the invitee a member and does not reveal group assignments.
- Group names are unique within a course (case-insensitive).

**Assignments**

- Every assignment belongs to a course and has a submission type: `individual` or `group`.
- Individual assignments are visible to every student enrolled in the course; each student acknowledges their own copy.
- Group assignments are given either to **all groups** in the course (`groupTargeting: "all"`) or to **selected groups** (`groupTargeting: "selected"`, group ids in `groupIds`). Only groups that the assignment was given to see it. A student with no group in that course does not see group assignments, and sees no acknowledgment action on them.
- A student can acknowledge only if enrolled in the course. Individual: one row per assignment per student. Group: one row per assignment per group, created **only by the group leader**, and reflected for every member because visibility and status are resolved through the student's group.
- Acknowledging requires the body `{ "acknowledged": true }`. A second acknowledgment returns `409`.
- Title, description, due date and OneDrive link can always be edited by the professor who owns the course. Once at least one acknowledgment exists, the submission type cannot change, and for group work the targeting (all vs. selected, and the chosen groups) cannot change — both return `409`. The course itself never changes after creation.
- Deleting an assignment removes its acknowledgments and targeting rows. Deleting a group removes its members, invites, its group acknowledgments and targeting rows.
- Status is derived, never stored: `submitted` when an acknowledgment exists, otherwise `overdue` when the due date has passed, otherwise `pending`.
- Progress for an individual assignment is acknowledged students ÷ enrolled students. For a group assignment it is acknowledged groups ÷ targeted groups (all groups in the course, or the selected groups).

## API reference

All request and response bodies are JSON. Protected routes need `Authorization: Bearer <token>`. Validation errors, permission errors and conflicts use the same shape: `{ "error": "message" }`.

Common status codes: `400` invalid input, `401` missing or invalid token, `403` wrong role or not allowed, `404` not found or not visible to you, `409` conflict (duplicate, already acknowledged, locked), `429` rate limited.

### Auth

| Method | Path | Who | Body / notes |
|---|---|---|---|
| POST | `/api/auth/register` | public | `name`, `email`, `password` (min 8), `studentId`. Always creates a student. `201 { token, user, redirectTo }`; `409` on duplicate email or student ID |
| POST | `/api/auth/login` | public | `email`, `password`. `200 { token, user, redirectTo }`; `401` on bad credentials. Rate limited: 15 attempts per 10 minutes per IP + email |
| GET | `/api/auth/me` | signed in | `{ user, redirectTo }` |

`redirectTo` is `/admin` for professors and `/` for students. `user` is `{ id, name, email, role, studentId }`.

### Courses

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/courses` | signed in | Professor: courses they teach. Student: courses they are enrolled in. `{ courses }` |
| POST | `/api/courses` | professor | `code` (2–12 letters, numbers, spaces, hyphens), `title` (3–120), `description?`, `term?`. `201 { id }`; `409` duplicate code |
| GET | `/api/courses/:id` | owning professor, enrolled student | `{ course }` with professor name/email, `studentCount`, `groupCount`, `assignmentCount`, `progress`, `isProfessor`, and for a student their group summary. `404` if not visible |
| PATCH | `/api/courses/:id` | owning professor | Same body as create. `{ ok: true }` |
| DELETE | `/api/courses/:id` | owning professor | Cascades to enrollments, groups and assignments. `{ ok: true }` |
| GET | `/api/courses/:id/assignments` | owning professor, enrolled student | Professor: all with progress. Student: visible only. Optional `?status=submitted\|pending\|overdue`. `{ assignments }` |
| GET | `/api/courses/:id/roster` | owning professor | `{ roster }` — each enrolled student with group (`id`, `name`, `isLeader`, `memberCount`) and individual progress (`submitted`, `total`, `percent`) |
| POST | `/api/courses/:id/students` | owning professor | `{ email }` or `{ studentId }`. `201 { student }`; `409` already enrolled |
| DELETE | `/api/courses/:id/students/:studentId` | owning professor | Removes the enrollment and course group membership, promotes or deletes the group, cancels pending invites in the course. `{ ok: true }` |

### Groups and invites

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/courses/:id/groups` | owning professor, enrolled student | Professor: `{ groups }` with members and progress. Student: `{ group }` (or `null`) and `groupCount` |
| POST | `/api/courses/:id/groups` | enrolled student | `{ name }`. Creator becomes leader and first member. `201 { group }`; `409` already in a group in this course, or duplicate name |
| GET | `/api/groups/:id` | member, or the course's professor | `{ group }` with members, `pendingInvites` (leader/professor only), group assignments targeted at this group, `progress`, `isLeader`, `isMember`, `isProfessor`, `canManage` |
| PATCH | `/api/groups/:id` | leader | `{ name }`. `{ ok: true }` |
| DELETE | `/api/groups/:id` | leader | `{ ok: true }` |
| POST | `/api/groups/:id/members` | leader | `{ email }` or `{ studentId }`. Must be enrolled in the course and not in another group in it. Adds immediately. `201 { member }` |
| POST | `/api/groups/:id/invites` | leader | `{ email }` or `{ studentId }`. `201 { invite }`; `409` already in a group in this course or already invited |
| DELETE | `/api/groups/:id/invites/:inviteId` | leader | Cancels a pending invite. `{ ok: true }` |
| DELETE | `/api/groups/:id/members/:userId` | leader | Cannot remove the leader (`400`). `{ ok: true }` |
| POST | `/api/groups/:id/leave` | member, not the leader | Leader gets `400` (delete the group instead). `{ ok: true }` |
| GET | `/api/invites` | student | Pending invites for the signed-in student. `{ invites }` |
| POST | `/api/invites/:id/accept` | invitee | Must be enrolled and not already in another group in the course. Declines other pending invites in that course. `{ ok: true, groupId }` |
| POST | `/api/invites/:id/decline` | invitee | `{ ok: true }` |
| DELETE | `/api/invites/:id` | the leader who sent it | Cancels a pending invite. `{ ok: true }` |

### Assignments

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/assignments` | signed in | Optional `?courseId=` (must be visible to the caller) and, for students, `?status=submitted\|pending\|overdue`. Professor sees all their assignments with progress; students see only what applies to them. `{ assignments }` |
| POST | `/api/assignments` | professor | See body below. `201 { id }` |
| GET | `/api/assignments/:id` | owning professor, or a student it applies to | Professor: assignment, `progress`, `counts`, `targets` (students or groups with status), `hasSubmissions`, `isPastDue`; optional `?status=submitted\|pending\|overdue\|all` filters `targets`. Student: the assignment plus their group (with per-member `acknowledged`). Not visible → `404` |
| PATCH | `/api/assignments/:id` | owning professor | Same fields as create except `courseId`. `409` if the submission type or group targeting would change after an acknowledgment. `{ ok: true }` |
| DELETE | `/api/assignments/:id` | owning professor | `{ ok: true }` |
| POST | `/api/assignments/:id/acknowledge` | enrolled student | Body must be `{ "acknowledged": true }`. `201` with `scope: "individual"` or `scope: "group"`. `403` non-leader or group not targeted; `409` no group, or already acknowledged |

Create body:

```json
{
  "courseId": "uuid",
  "title": "Lab report 2 — Stacks & queues",
  "description": "Upload the report to the shared OneDrive folder, then acknowledge.",
  "dueAt": "2027-01-08T12:00:00.000Z",
  "oneDriveUrl": "https://onedrive.live.com/edit.aspx?id=cs201-lab2",
  "submissionType": "group",
  "groupTargeting": "selected",
  "groupIds": ["uuid-of-alpha", "uuid-of-beta"]
}
```

- `dueAt` must be an ISO 8601 date-time with an offset or `Z`.
- `oneDriveUrl` must be a valid `https://` URL.
- `submissionType` is `individual` or `group`.
- `groupTargeting` applies only to group work and defaults to `all`. With `selected`, `groupIds` must contain at least one group, and every group must belong to the course. Individual assignments ignore targeting.

Acknowledge responses:

```json
{
  "acknowledged": true,
  "scope": "group",
  "submittedAt": "2026-12-26T09:15:00.000Z",
  "submittedByName": "Asha Menon",
  "group": { "id": "uuid", "name": "Alpha" }
}
```

### Dashboards and health

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/dashboard/student` | student | `greetingName`, `summary` (`courses`, `total`, `submitted`, `pending`, `overdue`, `dueSoon`, `percent`), `courses`, `upNext` (up to 4 unfinished assignments), `invites` |
| GET | `/api/dashboard/professor` | professor | `greetingName`, `summary` (`courses`, `students`, `groups`, `assignments`, `submitted`, `total`, `percent`, `overdue`), `courses`, `attention` (up to 4 incomplete assignments, overdue first, then lowest completion, then nearest due date), `recent` (last 6 acknowledgments) |
| GET | `/api/health` | public | `{ "ok": true }` after a `SELECT 1`; `500` if the database is unreachable |

### Validation rules worth knowing

- Names 2–80, emails valid and lower-cased, passwords 8–72, student IDs 2–20 letters/numbers/hyphens (stored upper-case). Registration is 30 requests per 10 minutes per IP; login is 15 per 10 minutes per IP + email. Over the limit returns `429`.
- Assignment title 3–140, description up to 5000, JSON bodies limited to 100 kB.
- A malformed UUID in a path is treated as not found (`404`), so IDs cannot be probed; malformed JSON returns `400`.

## Database schema and relationships

```mermaid
erDiagram
  users ||--o{ courses : teaches
  users ||--o{ course_enrollments : enrolls_in
  courses ||--o{ course_enrollments : has
  courses ||--o{ groups : contains
  users ||--o{ groups : leads
  groups ||--o{ group_members : has
  users ||--o{ group_members : joins
  groups ||--o{ group_invites : sends
  users ||--o{ group_invites : receives
  courses ||--o{ assignments : contains
  users ||--o{ assignments : publishes
  assignments ||--o{ assignment_groups : targets
  groups ||--o{ assignment_groups : receives
  assignments ||--o{ submissions : tracks
  groups ||--o{ submissions : acknowledges
  users ||--o{ submissions : acknowledges
```

| Table | Purpose | Key columns and rules |
|---|---|---|
| `users` | Students and professors | `id` uuid PK, `name`, `email` unique, `password_hash` (bcrypt), `role` enum `student` / `admin`, `student_id` unique nullable. Check constraint: students must have a `student_id`, admins must not |
| `courses` | A course taught by one professor | `id`, `code` unique, `title`, `description`, `term`, `professor_id` → `users` (cascade), timestamps |
| `course_enrollments` | Which students are in a course | PK (`course_id`, `student_id`), both FK with cascade, `enrolled_at` |
| `groups` | A project group inside one course | `id`, `name`, `course_id` → `courses` (cascade), `creator_id` → `users` (the leader), timestamps. Unique index on (`course_id`, `lower(name)`) |
| `group_members` | Group membership | PK (`group_id`, `user_id`), `joined_at`. An app-level invariant enforced on every path: one group per student per course |
| `group_invites` | Pending and answered invitations | `id`, `group_id`, `inviter_id`, `invitee_id`, `status` enum `pending` / `accepted` / `declined`, `created_at`, `responded_at`. Partial unique index allows one **pending** invite per group + invitee |
| `assignments` | Coursework posted by a professor | `id`, `title`, `description`, `due_at`, `onedrive_url`, `submission_type` enum `individual` / `group`, `group_targeting` `all` / `selected`, `course_id` → `courses` (cascade), `created_by` → `users`, timestamps |
| `assignment_groups` | The hand-picked groups for a `selected` group assignment | PK (`assignment_id`, `group_id`), both FK with cascade, `created_at` |
| `submissions` | One acknowledgment | `id`, `assignment_id` → `assignments` (cascade), `group_id` nullable, `user_id` nullable, `confirmed_by` → `users`, `confirmed_at`. Check constraint: exactly one of `group_id` / `user_id`. Partial unique indexes guarantee one acknowledgment per (assignment, group) and one per (assignment, user) |
| `schema_migrations` | Applied migration files | `name` PK, `applied_at` — maintained by `src/migrate.js` |

**Migrations** (in `backend/src/sql/`, applied in order):

1. `001_schema.sql` — Round 1 base: users, groups, invites, assignments (audience-based), submissions.
2. `002_round2.sql` — adds `courses`, `course_enrollments`, the `submission_type` enum and column on assignments, a course on groups, and migrates any Round 1 rows into a course before dropping the old audience/group columns. Existing data is preserved.
3. `003_round3_group_targets.sql` — adds `group_targeting` with a check constraint and the `assignment_groups` table, so a specific-groups assignment stays explicit even if its pick list were ever emptied.

Deleting a course cascades to its enrollments, groups and assignments (and through them members, invites, acknowledgments and targeting rows). Deleting a group removes its members, invites, its group acknowledgments and targeting rows; a member removed by the leader does not undo an acknowledgment the group already made.

## Security

- Passwords are hashed with bcrypt (10 rounds) and never returned by any endpoint.
- Every query is parameterised SQL through `pg`.
- Request bodies are validated with Zod schemas that mirror the client-side rules; unknown fields are ignored and nowhere is request data spread into SQL.
- Authorisation is checked server-side on every protected route for the specific resource and operation: role (`requireRole`), course ownership (`assertProfessorOwns`), course visibility (`loadCourseForViewer`), group leadership (`assertGroupLeader`), course enrollment (`assertEnrolled`), assignment visibility and group targeting. The UI hides actions the user cannot perform, but the API does not rely on that.
- Helmet sets safe response headers; CORS only allows the configured `CLIENT_ORIGIN` list (plus localhost in non-production, and `*.vercel.app` only when `ALLOW_VERCEL_PREVIEWS=true`). JSON bodies are capped at 100 kB.
- Sign-in and registration are rate limited in memory. JWTs are HS256 with a 7-day expiry, signed with `JWT_SECRET` (the server refuses to start signing tokens if the secret is missing or shorter than 16 characters). Each request reloads the user from the database.
- Passwords are never logged; OneDrive links must be `https://` and open with `rel="noopener noreferrer"`.

## Testing

```bash
cd backend
npm run db:reset   # tests run against the seeded demo data
npm test           # node --test tests/api.test.js tests/seed-professor.test.js tests/db-connection.test.js
npm run db:reset   # tests mutate data (they acknowledge assignments), so reset afterwards
```

The tests spin up the real Express app on an ephemeral port against the database in `DATABASE_URL` — no mocks. They cover:

- the health check;
- login validation and role-based `redirectTo`;
- missing tokens and wrong-role access on protected routes;
- a student who is not enrolled cannot read a course;
- group acknowledgment is leader-only, reflected for every member, and cannot be repeated;
- individual acknowledgment is final;
- professor course, roster and assignment management including ownership checks and group targeting;
- the submission type lock after the first acknowledgment;
- invites enforcing course enrollment and the one-group-per-course rule.

## Deployment

The live demo runs as two Vercel projects backed by a hosted PostgreSQL database (Neon):

| Project | Root | Build | Notes |
|---|---|---|---|
| `joineazy-web` | `frontend/` | `npm run build` → `dist/` | `frontend/vercel.json` rewrites every path to `/index.html` for React Router. `VITE_API_URL` = the API origin |
| `joineazy-api-phi` | `backend/` | `backend/api/index.js` is the serverless entry | Re-exports the Express app from `src/app.js`; `backend/vercel.json` routes every path to it. Needs `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` = the frontend URL (and optionally `ALLOW_VERCEL_PREVIEWS=true`) |

Before the first deploy, apply the schema and create the professor account against the production database:

```bash
npm run db:migrate
ADMIN_NAME="Priya Shah" ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="a-long-password" npm run db:create-admin
```

`db:migrate` is idempotent (tracked in `schema_migrations`) and never drops data. Students register themselves through the app; there is no professor sign-up.

**Render alternative.** The repository also keeps `render.yaml`, a Render Blueprint that defines a static frontend, a Node API (`npm run start:prod`, health check `/api/health`) and a PostgreSQL database, with `ADMIN_*` secret prompts and a `db:create-admin` deploy hook. Render's free web services sleep while idle and free PostgreSQL databases expire after 30 days, so the Vercel + Neon setup is what the live demo uses.

## Design and deployment decisions

- **Separate frontend and API deployments.** The frontend is a static SPA that can sit on any CDN; the API is the only piece that needs the database. Splitting them keeps builds independent and matches the brief's requirement for separate `frontend/` and `backend/` folders with a real deployed frontend calling a real API.
- **One group per course, not one per student.** Groups are scoped to a course because classmates differ per course; the uniqueness rule (and the invite flow that enforces it) prevents a student from accidentally being in two groups for the same piece of coursework.
- **Add vs. invite.** The leader can add an enrolled classmate immediately or send an invite that waits for acceptance. Two paths because both are useful: a group forming in class wants instant adds, while an invitation should not drop someone into a group they have not seen.
- **Acknowledgments, not uploads.** Files stay in OneDrive. The app records a confirmation, so "submitted" is really "the student (or the group leader) confirmed the upload". The two-step UI plus `{ acknowledged: true }` on the server makes accidental clicks unlikely while keeping the API a single honest operation.
- **The leader acknowledges for the group.** One row per group, confirmed by the leader, read through the student's group membership. Every member then sees the same status without duplicated rows drifting apart, and removing or adding members does not rewrite history.
- **Individual vs. group is a property of the assignment.** Round 2 moved visibility from "one group / all students" to courses, with `submission_type` deciding how acknowledgment is tracked. "All groups" applies to every group in the course at the time of reading; "selected groups" is stored explicitly in `assignment_groups` so that an emptied pick list can never silently widen an assignment to the whole course.
- **Derived status instead of stored state.** `pending` / `overdue` / `submitted` are computed from `confirmed_at` and `due_at`, so nothing needs a nightly job and a status can never go stale.
- **Honest conflict responses.** Duplicate acknowledgments, duplicate course codes, duplicate group names, a second group in the same course, and changing type/targeting after submissions all return `409` with a message the UI shows directly, backed by database unique indexes and partial indexes.
- **Migration files, not `CREATE TABLE IF NOT EXISTS` at boot.** Schema changes are ordered, versioned SQL applied once and recorded in `schema_migrations`, so the same commands work on a blank local database, a Round 1 database being upgraded, and the deployed database.
- **JWT in `localStorage` with a 7-day expiry** keeps local development and cross-origin Vercel deployments simple (no cookie domain issues between two hosts). The trade-off is that the token is readable by JavaScript; that is mitigated with a short list of trusted origins, React's escaping of rendered content, no `dangerouslySetInnerHTML`, Helmet headers and a server that reloads the user on every request. A same-origin deployment could move to HttpOnly cookies without changing the route logic.
- **Vercel + Neon for the demo.** Serverless Express plus a hosted Postgres needs no always-on container, so the deployed demo stays available without a sleeping free tier. The Render Blueprint remains as an alternative for a single-platform deployment.

## Repository layout

```text
.
├── README.md                      this file
├── docker-compose.yml             local PostgreSQL 16 on port 5433
├── render.yaml                    Render Blueprint (alternative deployment)
├── docs/
│   ├── round1-README.md           Round 1 documentation (archived)
│   └── screenshots/               screenshots used in this README
├── backend/
│   ├── api/index.js               Vercel serverless entry (wraps src/app.js)
│   ├── vercel.json                sends every path to api/index.js
│   ├── .env.example               backend environment template
│   ├── package.json               scripts: dev, start, start:prod, db:migrate, db:reset, db:create-admin, test
│   ├── src/
│   │   ├── app.js                 Express app: helmet, CORS allowlist, JSON, routes, error handler
│   │   ├── index.js               Node server entry
│   │   ├── db.js                  pg pool and query helpers
│   │   ├── migrate.js             migration runner (schema_migrations, one transaction per file)
│   │   ├── setup.js               db:migrate entry
│   │   ├── seed.js                db:reset entry (drop schema, migrate, demo data)
│   │   ├── create-admin.js        db:create-admin entry
│   │   ├── middleware/auth.js     signToken, requireAuth, requireRole
│   │   ├── routes/                auth.js, courses.js, groups.js, assignments.js, dashboard.js
│   │   ├── lib/                   access.js, assignments.js, courses.js, http.js, invites.js, rateLimit.js, students.js
│   │   └── sql/                   001_schema.sql, 002_round2.sql, 003_round3_group_targets.sql
│   └── tests/api.test.js          API integration tests (node:test, real database)
└── frontend/
    ├── index.html                 fonts, title, root element
    ├── vercel.json                SPA rewrite to index.html
    ├── vite.config.js             Vite + Tailwind 4 plugin, /api proxy to localhost:4000
    ├── package.json               scripts: dev, build, preview
    └── src/
        ├── main.jsx               entry, providers
        ├── App.jsx                routes and RequireAuth role guards
        ├── api.js                 fetch wrapper, ApiError, SWR fetcher
        ├── auth.jsx               AuthProvider and useAuth
        ├── format.js              date and due-date formatting
        ├── index.css              Tailwind 4 import, design tokens, animations
        ├── components/            Shell.jsx, ui.jsx, AssignmentRow.jsx
        └── pages/                 Auth.jsx, GroupPage.jsx, student/*, professor/*
```
