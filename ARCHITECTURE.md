# Krikbuzz Live — System Architecture

## 1. Project Overview

Krikbuzz Live is a responsive, real-time cricket match centre designed for desktop, tablet and mobile devices.

It provides live ball updates, match information, user authentication, cricket predictions, leaderboard, fan chat and AI-powered match commentary and question answering.

## 2. Technology Stack

### Frontend
- React.js
- JavaScript
- CSS
- WebSocket Client
- Vercel Deployment

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Token (JWT)
- bcryptjs
- WebSocket (`ws`)
- Google Gemini AI

### Hosting
- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas

## 3. High-Level Architecture

```text
              Users
       Desktop / Tablet / Mobile
                  |
                  v
          React Frontend
              Vercel
                  |
          HTTP REST API
                  |
          WebSocket Connection
                  |
                  v
          Node.js + Express
              Render
                  |
       +----------+-----------+
       |          |           |
       v          v           v
   MongoDB     WebSocket    Gemini AI
    Atlas       Server       Service
       |
       v
  Matches, Balls,
  Users, Predictions,
  Chat and Results
```

## 4. Backend Architecture

The backend follows a modular structure:

- `models/` — MongoDB database schemas.
- `controllers/` — Application business logic.
- `routes/` — REST API endpoints.
- `middleware/` — Authentication and authorization.
- `config/` — Database and WebSocket configuration.
- `scripts/` — Live ball simulator.

## 5. Live Match Simulation

The ball simulator continuously generates cricket ball events for the demo match.

1. The simulator connects to MongoDB.
2. It generates ball-by-ball match events.
3. Every ball receives an increasing sequence number.
4. Ball information is stored in MongoDB.
5. WebSocket broadcasts updates to connected clients.
6. The simulator continues through innings and starts the next innings cycle.

The simulator runs automatically when the backend starts.

## 6. Real-Time WebSocket Communication

The WebSocket server provides live match updates.

- Clients connect using a match ID.
- New ball events are broadcast to connected clients.
- Each event contains a sequence number.
- Clients can reconnect using their last received sequence number.
- Missed events are replayed in sequence order.
- This helps clients recover updates after temporary disconnections.

## 7. Authentication and Authorization

The application uses JWT-based authentication.

- Passwords are hashed using bcryptjs.
- Users can sign up and log in.
- Protected APIs require a valid JWT.
- Role-based authorization distinguishes fan and admin users.
- Admin-only operations are protected by authorization middleware.

## 8. Predictions and Leaderboard

Authenticated users can submit cricket match predictions.

Prediction information is stored in MongoDB, and completed predictions can be settled using actual match events.

The leaderboard calculates user points and ranks participants based on prediction results.

## 9. AI Integration

Google Gemini AI is integrated for:

### Ball-by-Ball Commentary
The AI receives verified match information and generates contextual cricket commentary.

### Match Question Answering
Users can ask questions about the ongoing match. Match information is retrieved from stored ball and match records before generating an answer.

The application uses actual match data as context to reduce unsupported responses.

## 10. Deployment

### Frontend
https://krikbuzz-live-mu.vercel.app/

### Backend
https://krikbuzz-live-hyyx.onrender.com

### GitHub Repository
https://github.com/sanika-rahangdale/Krikbuzz-Live

The frontend communicates with the deployed backend using the configured API URL. MongoDB Atlas stores application data.

## 11. Reliability and Security

- Password hashing.
- JWT authentication.
- Role-based access control.
- MongoDB persistence.
- Increasing ball sequence numbers.
- WebSocket reconnect replay.
- Environment variables for sensitive configuration.
- CORS enabled for frontend-backend communication.

## 12. Future Improvements

- Redis-based WebSocket scaling.
- More advanced prediction scoring.
- Improved AI moderation and response validation.
- Progressive Web App support.
- Performance optimization for large numbers of concurrent users.