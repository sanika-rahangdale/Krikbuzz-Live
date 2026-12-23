# 🏏 Krikbuzz Live

**A real-time cricket platform with live scores, AI-powered commentary, match predictions and live fan discussions.**

## 🚀 Project Overview

Krikbuzz Live is a full-stack cricket web application designed to provide an interactive live cricket experience. It combines real-time score updates, AI-generated match commentary, fan predictions and live chat.

## ✨ Features

- **Live Scoreboard:** Real-time match scores and ball-by-ball updates.
- **WebSocket Integration:** Live updates with reconnect and missed-ball replay support.
- **AI Commentary:** AI-generated commentary based on verified match data.
- **Ask AI:** Ask questions about the ongoing match.
- **Match Predictions:** Fans can predict runs and wickets.
- **Prediction Leaderboard:** Track prediction points and rankings.
- **Live Fan Chat:** Real-time discussions between cricket fans.
- **Chat Moderation:** AI-powered message moderation.
- **Authentication:** User registration, login and role-based access.
- **Responsive UI:** Designed for desktop and mobile screens.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React + Vite | Frontend |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Database |
| Mongoose | Database modelling |
| WebSocket (ws) | Real-time communication |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Google Gemini AI | AI commentary and moderation |

## 📁 Project Structure

```text
Krikbuzz-Live/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── .env
│   ├── .gitignore
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── Auth.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .gitignore
│   └── package.json
│
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/sanika-rahangdale/Krikbuzz-Live.git
cd Krikbuzz-Live
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend:

```bash
npm run dev
```

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local Vite URL shown in the terminal.

## 🔌 API Overview

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Backend health check |
