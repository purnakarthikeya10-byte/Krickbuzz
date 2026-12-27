# Krikbuzz Live

A premium real-time cricket match centre built with React, Express, SQLite, and native WebSockets.

## Features

- Cookie-backed JWT authentication and protected API routes
- Fan/admin roles and backend admin authorization
- Persistent match, innings, ball, prediction, chat, and user data
- Server-side demo simulator generating a delivery every three seconds
- Ordered WebSocket replay for reconnecting clients
- Prediction locking and leaderboard scoring
- Live chat rate limiting and content moderation
- Grounded Ask-the-Match responses and asynchronous AI commentary
- Responsive desktop/mobile sports interface

## Quick start

Requirements: Node.js 20+ and npm.

```powershell
npm install
npm run seed
npm run dev
```

Open `http://localhost:5173`. The API is at `http://localhost:3001`.

Demo admin:
- Email: `admin@krikbuzz.live`
- Password: `Admin123!`

Change this password in production.

For the production build:

```powershell
npm run build
npm start
```

Open `http://localhost:3001`.

## Environment

Copy `.env.example` to `.env` and configure:

- `PORT`: API/server port
- `JWT_SECRET`: strong random signing secret
- `DB_PATH`: SQLite database path
- `DEMO_SIMULATOR`: `true` or `false`
- `AI_API_KEY`, `AI_API_URL`, `AI_MODEL`: optional OpenAI-compatible provider credentials

Without AI credentials, the system uses deterministic, ball-grounded fallback commentary and match answers.

## API

- `GET /api/health`
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=<seq>`
- `POST /api/matches/:id/predictions`
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat`
- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/ask`
- `POST /api/matches/:id/simulate` (admin)
- `GET /api/admin/users` (admin)
- `POST /api/admin/simulator/:enabled` (admin)
- `WS /ws?matchId=<id>&since=<seq>`

Ball WebSocket events have the shape `{ "type": "ball", "seq": 1 }`.

## Tests

```powershell
npm test
npm run build
```

SQLite WAL data is stored under `data/krikbuzz.sqlite` by default.
