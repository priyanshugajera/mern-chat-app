# PulseChat — MERN real-time chat application

PulseChat is a full-stack, responsive one-to-one chat application built with MongoDB, Express, React, Node.js and Socket.IO. It includes a polished dark/light interface, JWT authentication, password hashing, live messaging, typing indicators, online presence and read receipts.

## Features

- Register and sign in with JWT authentication.
- Passwords hashed with bcrypt before storage.
- Search existing members by name or email and start direct conversations.
- Real-time message delivery using Socket.IO, with REST fallback for sending messages.
- Typing indicators, online/offline presence and last-seen timestamps.
- Read receipts for messages, conversation history and latest-message previews.
- Responsive desktop and mobile layout, contact details panel and conversation search.
- API rate limiting on authentication routes, Helmet security headers and request validation.

> This starter is designed for local development and learning. Before public production use, add HTTPS, stronger deployment secrets, email verification/password recovery, moderation/reporting, file-upload scanning, automated tests, and a production logging/monitoring strategy.

## 1. Requirements

Install these first:

1. **Node.js 26 LTS recommended** (Node.js 22.12+ also supports this Vite setup; npm is included).
2. **MongoDB Community Server** — this runs the actual database locally.
3. **MongoDB Compass** — this is the visual database client used to inspect the database. Compass alone is not the database server.
4. A code editor such as VS Code.

Check Node and npm:

```bash
node -v
npm -v
```

## 2. MongoDB + Compass connection (local database)

### Step A — Start the MongoDB server

Install MongoDB Community Server for your operating system and start the MongoDB service. On Windows, the installer commonly configures MongoDB as a Windows service. Confirm that the service is running before opening Compass.

### Step B — Connect with Compass

1. Open **MongoDB Compass**.
2. Choose **Add new connection** (or **New Connection**).
3. Paste this connection string:

```text
mongodb://127.0.0.1:27017
```

4. Click **Connect**.
5. Once the connection is open, the app will use/create the database named `pulsechat` when the first account is registered and data is saved.

### Step C — Set the application's database URI

In the project folder, copy `server/.env.example` to `server/.env` and set:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/pulsechat
JWT_SECRET=put_a_long_random_secret_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

The URI above connects to the same local MongoDB server you opened in Compass. The database name is `pulsechat`.

**Important:** Compass is only the GUI. If the app reports `ECONNREFUSED 127.0.0.1:27017`, start/install MongoDB Community Server and confirm its service is running. Opening Compass does not start the database server by itself.

### Optional — MongoDB Atlas

For a cloud database, create an Atlas cluster, create a database user, allow your development IP in Network Access, and copy the driver's connection string. Put that string in `MONGODB_URI` (replace the password placeholder and URL-encode special characters). Use either the local URI or the Atlas URI, not both.

## 3. Install project packages

Open a terminal in the root `mern-chat-app` directory (the folder containing the root `package.json`). Run:

```bash
npm run install:all
```

This installs the root helper package plus all backend and frontend packages. `node_modules` is intentionally not included in this ZIP; npm downloads the exact dependency ranges declared in the three `package.json` files.

If the combined command is interrupted, install each folder separately:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

## 4. Configure the frontend

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

These defaults are correct for the local setup described here.

## 5. Run the application

Make sure MongoDB Community Server is running, then from the root folder:

```bash
npm run dev
```

The frontend runs at:

```text
http://localhost:5173
```

The backend API runs at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

Create two accounts in separate browsers (or one normal window and one incognito window) to test live one-to-one messaging, typing status and read receipts.

### Run frontend and backend in separate terminals (alternative)

Terminal 1:

```bash
npm run dev --prefix server
```

Terminal 2:

```bash
npm run dev --prefix client
```

## 6. View application data in Compass

After registering a user and sending a message:

1. Refresh the Compass connection if necessary.
2. Expand the `pulsechat` database.
3. The app creates these collections as data is first written:
   - `users` — account profile, hashed password, presence and last-seen data.
   - `conversations` — participants and latest-message reference.
   - `messages` — message text, sender, timestamps and read-by user IDs.
4. Select a collection and use the **Documents** tab to inspect records.

Never edit password fields manually. Stored passwords are bcrypt hashes, not plain text.

## 7. Project structure

```text
mern-chat-app/
├── client/
│   ├── src/
│   │   ├── components/       # Avatar, message, conversation and search UI
│   │   ├── context/          # Authentication context
│   │   ├── lib/              # Axios API client
│   │   ├── pages/            # Authentication and chat screens
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/           # MongoDB connection
│   │   ├── controllers/      # Auth, users, conversations and messages
│   │   ├── middleware/       # JWT protection and error handling
│   │   ├── models/           # Mongoose schemas
│   │   ├── routes/           # REST endpoints
│   │   ├── socket/           # Authenticated Socket.IO events
│   │   ├── utils/            # JWT helper
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
├── package.json
└── README.md
```

## 8. Main API endpoints

All chat and user endpoints (except register/login and health) require:

```http
Authorization: Bearer <JWT_TOKEN>
```

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API health check |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/users/search?q=name` | Search other users |
| PATCH | `/api/users/profile` | Update name/about |
| GET | `/api/chat/conversations` | List current user's conversations |
| POST | `/api/chat/conversations/:userId` | Create/open a direct conversation |
| GET | `/api/chat/messages/:conversationId` | Load conversation messages |
| POST | `/api/chat/messages/:conversationId` | Send a message (REST fallback) |
| PATCH | `/api/chat/messages/:conversationId/read` | Mark incoming messages read |

### Socket.IO events

| Direction | Event | Purpose |
|---|---|---|
| Client → Server | `conversation:join` | Join an authorized conversation room |
| Client → Server | `conversation:leave` | Leave a conversation room |
| Client → Server | `message:send` | Persist and broadcast a message |
| Server → Client | `message:new` | Receive a new message |
| Client → Server | `typing:start` / `typing:stop` | Send typing state |
| Server → Client | `typing:update` | Receive typing state |
| Server → Client | `presence:update` | Online/offline changes |
| Client → Server | `conversation:read` | Mark incoming messages read |
| Server → Client | `message:read` | Read receipt update |

## 9. Common troubleshooting

**MongoDB connection refused**
- Start MongoDB Community Server; confirm it is listening on port `27017`.
- Check `MONGODB_URI` in `server/.env`.
- Test `mongodb://127.0.0.1:27017` in Compass.

**Frontend cannot reach backend**
- Confirm the backend is running on port `5000`.
- Confirm `VITE_API_URL` and `VITE_SOCKET_URL` in `client/.env`.
- Confirm `CLIENT_URL=http://localhost:5173` in `server/.env`.
- Restart the Vite dev server after changing a `.env` file.

**Socket shows Connecting…**
- Confirm the backend is running and the JWT session is valid.
- Check browser developer tools for connection errors.
- Ensure the frontend socket URL points to the backend origin, not its `/api` path.

**Port already in use**
- Change `PORT` in `server/.env` and update `VITE_API_URL`/`VITE_SOCKET_URL` in `client/.env` to the matching backend port.

## 10. Production notes

For deployment, host the React build and Node API on services that support persistent WebSocket connections. Set production environment variables, add the deployed frontend origin to `CLIENT_URL`, use a managed MongoDB database, enforce HTTPS, and keep `JWT_SECRET` private. Do not commit either `.env` file.


## 11. Deploy to GitHub + Render (single service)

This repository is configured for a **single Render Web Service**: Express serves the Vite production build and the same service handles REST API + Socket.IO. This avoids separate frontend/backend CORS and socket-origin configuration.

### Before deploying

1. Push the project to the GitHub repository. Do not commit `.env` files or `node_modules`.
2. Create a MongoDB Atlas cluster and a database user. In Atlas Network Access, permit connections from Render (for a learning/demo deployment, `0.0.0.0/0` is commonly used; use stronger network controls where available). Copy the Atlas driver URI and replace the password placeholder.
3. In Render, choose **New → Blueprint** and select this repository, or choose **New → Web Service** and use the settings below.

### Render Web Service settings

- Runtime: Node
- Build command: `npm ci && npm ci --prefix server && npm ci --prefix client && npm run build --prefix client`
- Start command: `npm start --prefix server`
- Health check path: `/api/health`

Set these environment variables in Render:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Your MongoDB Atlas connection string ending in `/pulsechat` (with `?retryWrites=true...` preserved) |
| `JWT_SECRET` | A long, unique random secret (or use Render's Generate Value) |
| `JWT_EXPIRES_IN` | `7d` |
| `CLIENT_URL` | Your exact Render service URL, e.g. `https://your-service.onrender.com` |

Do not set `VITE_API_URL` or `VITE_SOCKET_URL` in Render for this single-origin deployment. The frontend automatically uses `/api` and `window.location.origin` in production.

After deployment, open `https://your-service.onrender.com/api/health`, then open the root URL to register and test. Socket.IO runs on the same origin. Every push to the connected GitHub branch can trigger an automatic deployment.

**Render free-plan note:** free web services can spin down after inactivity, so the first request after idle may be slow. Use a paid instance for always-on production traffic.

### Local development is unchanged

Keep `server/.env` and `client/.env` as described above. Locally the React app remains at `http://localhost:5173` and API/Socket.IO remain at `http://localhost:5000`.
