# PeerSpace - Study group finder
A study group finder application as the final project for the Advanced Web Programming course @ SeoulTech.

## Features

- **Accounts**: register, sign in and sign out, with cookie-based sessions.
- **Group catalog**: browse public and private groups, filter by visibility and search by title or tags.
  A private group shows only its title, description and tags until you are a member.
- **My Groups**: the groups you belong to or have asked to join, filterable by status.
- **Groups**: create public or private groups with a member limit (1–50). Admins can edit a group, only the owner can delete it.
- **Membership**: join a public group with one click. A private group needs a join request that an admin approves or declines.
  Members can leave (the owner can't), admins can remove members, and a full group takes no new members.
- **Study sessions**: admins add, edit and delete sessions with a title, date and time, and an optional meeting link. Only members see them.
- **Comments**: members post comments. Authors can delete their own, admins can delete any.
  Every signed-in user can read a public group's comments; a private group's only its members.
- **Live updates**: comments, members, join requests and group details update in open tabs without a reload.
  You get a toast when your request is approved or declined, when you are removed, or when a group you are in is deleted.

## Architecture

Fullstack application (Frontend + Backend + Database)

- **Frontend**: React + Vite / TypeScript, styled with Tailwind CSS
- **Backend**: Node.js + Express API / TypeScript
- **Database**: SQLite
- **Realtime**: Socket.IO, for live updates to signed-in users
- **Validation**: Zod schemas in `src/shared`, used by both the client and the server

A CI pipeline (GitHub Actions, `.github/workflows/ci.yml`) runs
lint, the format check, the type check and the build
on every pull request to master and on every push to master.

Authentication is a custom implementation with express-session and bcrypt, written to learn how it works.
A production app would use a proven auth library or provider, and a persistent session store instead of
express-session's in-memory default.

### Requirements

- Node 25 or newer (CI uses Node 26)

## Course requirements

- **Safe SQL** Every query uses parameters (`?` placeholders). No user input is ever concatenated into SQL.
- **Status Codes** Correct codes for each outcome: 200, 201, 204, 400, 401, 403 or 404, 409, 413 (request body over 100 kB) and 500.
- **Registration** Server-side validation of every field; a duplicate email or username returns 409.
- **Password storage** Passwords hashed with bcrypt (cost 10 or more). Never stored or logged in plaintext.
- **Sessions** express-session with an httpOnly, sameSite cookie; the session is regenerated on login and registration
  and destroyed on logout. Same error message for unknown email and wrong password.
- **Authentication** A requireAuth middleware protects every private route (401 when not signed in).
  Socket.IO connections without a signed-in session are refused.
- **Authorization** Every route that reads or changes a group's details, members, sessions or comments checks the
  signed-in user's membership and role in that group. User and owner ids always come from the session, never from
  the browser. Something the user may not see returns 404; an action they
  may not take returns 403.
- **Frontend** Every API call goes through `fetch()` (`src/client/src/backendRaw.ts`), and the server's error messages
  are shown as they are. React renders all user data as text; nothing uses `innerHTML` or `dangerouslySetInnerHTML`.
  Live updates come over Socket.IO, after which the page reloads the data with `fetch()`.
- **Secrets and repo** SESSION_SECRET (32+ characters) in .env; .env, node_modules and the database file are listed
  in .gitignore. Code in a GitHub repository.

## Project structure

```text
src/
  client/    React app (Vite root): pages, components, API calls, live updates
  server/    Express API: routes, repositories (SQL), Socket.IO, database setup
  shared/    Zod schemas and types used by both client and server
```

## Development

### First-time setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in `SESSION_SECRET` (at least 32
   characters). You can generate one with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   The server refuses to start if the secret is missing or too short.
   `.env` is gitignored, never commit it.

| Variable | Default | Purpose |
|---|---|---|
| `SESSION_SECRET` | none, required | Signs the session cookie. At least 32 characters. |
| `PORT` | `3000` | Port of the Express server |
| `DB_PATH` | `./data/app.db` | Location of the SQLite database file |

The SQLite database file is created automatically at `DB_PATH` on first start.

### Running with live reload

```bash
npm run dev
```

This starts two processes side by side:

| Process | URL | What it does |
|---|---|---|
| Vite dev server (`web`) | http://localhost:5173 | Serves the React client with hot reload. **Open this one while developing.** |
| Express API (`api`) | http://localhost:3000 | Runs the backend with `tsx watch`, which restarts on changes in `src/server` and `src/shared`. |

Vite proxies every `/api` and `/socket.io` request to Express, so the browser only talks to
port 5173 and session cookies stay same-origin.

Sessions live in the server's memory (express-session's default store), so every server restart signs
everyone out. In `npm run dev` that includes each restart after you edit server code.

> Port 3000 also serves a copy of the client, but that is the last production
> build from `dist/client`. It does not reload when you edit files. If your
> changes do not show up, you are probably looking at port 3000.

### Production mode

```bash
npm start
```

Builds the client once (`vite build`) and serves it together with the API from
a single port (http://localhost:3000). There is no file watching in this mode,
so restart it after every change. This is the mode the course expects
(`npm install` and `npm start`).

### Other scripts

| Command | Purpose |
|---|---|
| `npm run typecheck` | Type-check client and server with `tsc` |
| `npm run build` | Build the client into `dist/client` |
| `npm run lint` | Lint with ESLint (`npm run lint:fix` applies auto-fixes) |
| `npm run format` | Format with Prettier (`npm run format:check` only checks) |

## Credits and reuse

- `src/client/src/backendRaw.ts`: the typed `get` / `post` / `put` / `patch` / `del`
  helpers, the query string builder and the error class are adapted from
  `BackendRaw.ts`, a fetch wrapper from an earlier personal project by
  @Rap22tor. What changed for this project: the Auth0 bearer token and the
  `BACKEND_URL` prefix were dropped (we use same-origin session cookies), errors
  carry the server's own message, and only JSON is handled.

## AI Usage

In accordance with the rules set out by the professor for this project, AI was used responsibly in the development
of this project. AI was used to validate architecture decisions, discuss ideas, generate boilerplate and build out features.
All code in the final submission was either hand-written or validated by the team members themselves.

Tools used:
- Claude Code
- Gemini
