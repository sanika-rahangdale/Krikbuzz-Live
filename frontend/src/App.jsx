

import { useCallback, useEffect, useState } from "react";
import "./App.css";

const MATCH_ID = "demo";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const WS_URL = API_URL.replace(/^http/, "ws");

function KrikbuzzLogo() {
  return (
    <div className="brand">
      <svg className="brand-icon" viewBox="0 0 100 110" role="img" aria-label="Krikbuzz logo">
        <path d="M50 5 L91 24 L85 75 L50 103 L15 75 L9 24 Z" fill="#08172f" stroke="#facc15" strokeWidth="4" />
        <g stroke="#facc15" strokeWidth="5" strokeLinecap="round">
          <path d="M30 14 L68 57" />
          <path d="M70 14 L32 57" />
        </g>
        <circle cx="50" cy="40" r="16" fill="#dc2626" stroke="#facc15" strokeWidth="3" />
        <path d="M43 28 Q58 40 44 52" fill="none" stroke="white" strokeWidth="2" />
        <path d="M19 67 L81 67 L50 91 Z" fill="#facc15" />
        <text x="50" y="80" fontSize="10" fontWeight="900" textAnchor="middle" fill="#08172f">KB</text>
      </svg>

      <div className="brand-name">
        <span>KRIK<span>BUZZ</span></span>
        <small>LIVE CRICKET</small>
      </div>
    </div>
  );
}

function TeamPanel({ code, name, country }) {
  return (
    <div className={`team-panel ${country}`}>
      <div className="team-emblem">{code}</div>
      <h2>{name}</h2>
    </div>
  );
}

function App() {
  // Authentication
  const [token, setToken] = useState(
    () => localStorage.getItem("krikbuzz_token") || ""
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("krikbuzz_user") || "null");
    } catch {
      localStorage.removeItem("krikbuzz_user");
      return null;
    }
  });

  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: ""
  });
  const [authMessage, setAuthMessage] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Match and scoreboard
  const [match, setMatch] = useState(null);
  const [scoreboard, setScoreboard] = useState({
    runs: 0,
    wickets: 0,
    overs: "0.0",
    runRate: 0,
    totalBalls: 0
  });

  const [connection, setConnection] = useState("CONNECTING");
  const [error, setError] = useState("");

  // Predictions
  const [predictedRuns, setPredictedRuns] = useState("24");
  const [predictedWickets, setPredictedWickets] = useState("1");
  const [predictionMessage, setPredictionMessage] = useState("");
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [myPredictions, setMyPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  // Live chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatMessage, setChatMessage] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // AI assistant
  const [aiCommentary, setAiCommentary] = useState("");
  const [aiCommentaryLoading, setAiCommentaryLoading] = useState(false);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiAskLoading, setAiAskLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState("");

  // Logout
  const logout = useCallback(() => {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");

    setToken("");
    setUser(null);
    setMyPredictions([]);
    setLeaderboard([]);
    setChatMessages([]);
    setChatInput("");
    setChatMessage("");
    setPredictionMessage("");
    setAuthMessage("");
  }, []);

  // Load prediction history and leaderboard
  const loadPredictionData = useCallback(async () => {
    if (!token) return;

    try {
      const headers = {
        Authorization: `Bearer ${token}`
      };

      const [myResponse, leaderboardResponse] = await Promise.all([
        fetch(`${API_URL}/api/predictions/my`, { headers }),
        fetch(`${API_URL}/api/predictions/leaderboard`, { headers })
      ]);

      if (
        myResponse.status === 401 ||
        leaderboardResponse.status === 401
      ) {
        logout();
        return;
      }

      if (!myResponse.ok || !leaderboardResponse.ok) {
        throw new Error("Unable to load prediction data");
      }

      const myData = await myResponse.json();
      const leaderboardData = await leaderboardResponse.json();

      setMyPredictions(myData.predictions || []);
      setLeaderboard(leaderboardData.leaderboard || []);
    } catch (err) {
      console.error("Prediction data error:", err.message);
    }
  }, [token, logout]);

  // Live match and WebSocket
  useEffect(() => {
    let socket;
    let active = true;

    const connectLiveMatch = async () => {
      try {
        const response = await fetch(`${API_URL}/api/matches/${MATCH_ID}`);

        if (!response.ok) {
          throw new Error("Unable to fetch match data");
        }

        const data = await response.json();

        if (!data.success || !data.match || !data.scoreboard) {
          throw new Error("Match data not available");
        }

        if (!active) return;

        setMatch(data.match);
        setScoreboard(data.scoreboard);

        const lastSeq = data.scoreboard.totalBalls || 0;

        socket = new WebSocket(
          `${WS_URL}/ws?matchId=${MATCH_ID}&since=${lastSeq}`
        );

        socket.onopen = () => {
          if (active) setConnection("CONNECTING");
        };

        socket.onmessage = (event) => {
          if (!active) return;

          try {
            const message = JSON.parse(event.data);

            if (message.type === "scoreboard") {
              setScoreboard(message.data);
            }

            if (message.type === "connected") {
              setConnection("LIVE");
            }

            if (message.type === "chat" && message.data) {
              setChatMessages((current) => {
                if (
                  current.some(
                    (item) => item._id === message.data._id
                  )
                ) {
                  return current;
                }

                return [...current, message.data].slice(-50);
              });
            }
          } catch (err) {
            console.error("WebSocket message error:", err);
          }
        };

        socket.onerror = () => {
          if (active) setConnection("DISCONNECTED");
        };

        socket.onclose = () => {
          if (active) setConnection("DISCONNECTED");
        };
      } catch (err) {
        console.error("Live match error:", err.message);

        if (active) {
          setError(err.message);
          setConnection("DISCONNECTED");
        }
      }
    };

    connectLiveMatch();

    return () => {
      active = false;
      if (socket) socket.close();
    };
  }, []);

  // Load predictions after login
  useEffect(() => {
    if (!token) {
      setMyPredictions([]);
      setLeaderboard([]);
      return;
    }

    loadPredictionData();
  }, [token, loadPredictionData]);

  // Load chat history after login
  useEffect(() => {
    if (!token) {
      setChatMessages([]);
      return;
    }

    let active = true;

    const loadChatMessages = async () => {
      try {
        const response = await fetch(`${API_URL}/api/chat/${MATCH_ID}`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const data = await response.json();

        if (response.status === 401) {
          logout();
          return;
        }

        if (!response.ok) {
          throw new Error(data.message || "Unable to load chat messages.");
        }

        if (active) {
          const history = data.messages || [];

          setChatMessages((current) => {
            const combined = [...history, ...current];

            const unique = Array.from(
              new Map(
                combined.map((item) => [item._id, item])
              ).values()
            );

            return unique.slice(-50);
          });
        }
      } catch (err) {
        if (active) setChatMessage(err.message);
      }
    };

    loadChatMessages();

    return () => {
      active = false;
    };
  }, [token, logout]);

  // Authentication form changes
  const handleAuthChange = (event) => {
    setAuthForm({
      ...authForm,
      [event.target.name]: event.target.value
    });
  };

  // Login and signup
  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthMessage("");
    setAuthLoading(true);

    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/signup";

      const body =
        authMode === "login"
          ? {
              email: authForm.email,
              password: authForm.password
            }
          : authForm;

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed");
      }

      if (!data.token || !data.user) {
        throw new Error("Authentication response is missing token or user.");
      }

      localStorage.setItem("krikbuzz_token", data.token);
      localStorage.setItem("krikbuzz_user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setAuthForm({
        name: "",
        email: "",
        password: ""
      });

      setAuthMessage(
        authMode === "signup"
          ? "Account created successfully!"
          : "Successfully logged in!"
      );
    } catch (err) {
      setAuthMessage(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // Submit prediction
  const submitPrediction = async (event) => {
    event.preventDefault();
    setPredictionMessage("");

    if (
      predictedRuns === "" ||
      predictedWickets === "" ||
      Number(predictedRuns) < 0 ||
      Number(predictedRuns) > 36 ||
      Number(predictedWickets) < 0 ||
      Number(predictedWickets) > 10
    ) {
      setPredictionMessage("Please enter valid runs and wickets.");
      return;
    }

    setPredictionLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/predictions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          matchId: MATCH_ID,
          predictedRuns: Number(predictedRuns),
          predictedWickets: Number(predictedWickets)
        })
      });

      const data = await response.json();

      if (response.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not submit prediction");
      }

      setPredictionMessage("Prediction submitted successfully!");
      await loadPredictionData();
    } catch (err) {
      setPredictionMessage(err.message);
    } finally {
      setPredictionLoading(false);
    }
  };

  // Send chat message
  const sendChatMessage = async (event) => {
    event.preventDefault();

    const cleanMessage = chatInput.trim();

    if (!cleanMessage || !token || chatLoading) return;

    setChatLoading(true);
    setChatMessage("");

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          matchId: MATCH_ID,
          message: cleanMessage
        })
      });

      const data = await response.json();

      if (response.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to send message.");
      }

      if (data.data) {
        setChatMessages((current) => {
          if (current.some((item) => item._id === data.data._id)) {
            return current;
          }

          return [...current, data.data].slice(-50);
        });
      }

      setChatInput("");
      setChatMessage("Message sent successfully!");
    } catch (err) {
      setChatMessage(err.message);
    } finally {
      setChatLoading(false);
    }
  };

  // Generate AI commentary
  const loadAICommentary = async () => {
    if (!token || aiCommentaryLoading) return;

    setAiCommentaryLoading(true);
    setAiMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/ai/commentary/${MATCH_ID}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate commentary.");
      }

      setAiCommentary(data.commentary || "Commentary unavailable.");
    } catch (err) {
      setAiMessage(err.message);
    } finally {
      setAiCommentaryLoading(false);
    }
  };

  // Ask AI about the match
  const askMatchAI = async (event) => {
    event.preventDefault();

    const question = aiQuestion.trim();

    if (!question || !token || aiAskLoading) return;

    setAiAskLoading(true);
    setAiMessage("");
    setAiAnswer("");

    try {
      const response = await fetch(`${API_URL}/api/ai/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          matchId: MATCH_ID,
          question
        })
      });

      const data = await response.json();

      if (response.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error(data.message || "AI could not answer right now.");
      }

      const verifiedDetails =
        data.verifiedScore && data.overs
          ? `Verified score: ${data.verifiedScore} (${data.overs} overs)`
          : "";

      setAiAnswer(
        [data.answer || "Answer unavailable.", verifiedDetails]
          .filter(Boolean)
          .join("\n")
      );

      setAiQuestion("");
    } catch (err) {
      setAiMessage(err.message);
    } finally {
      setAiAskLoading(false);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <KrikbuzzLogo />

        <div className="header-right">
          <span className="live">
            <span className="live-dot"></span>
            {connection === "LIVE" ? "LIVE" : connection}
          </span>

          {user && (
            <div className="user-box">
              <span>{user.name || user.email}</span>
              <button className="logout-btn" onClick={logout}>
                Logout
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Live Scoreboard */}
      <main className="score-card">
        <div className="stadium-light left-light"></div>
        <div className="stadium-light right-light"></div>

        <div className="match-label">
          <span></span>
          LIVE MATCH
          <span></span>
        </div>

        <section className="match-display">
          <TeamPanel
            code="IND"
            name={match?.teamA || "INDIA"}
            country="india"
          />

          <div className="match-center">
            <div className="versus">VS</div>

            <div className="main-score">
              <h1>{scoreboard.runs}/{scoreboard.wickets}</h1>
              <p>Overs: <strong>{scoreboard.overs}</strong></p>
            </div>
          </div>

          <TeamPanel
            code="AUS"
            name={match?.teamB || "AUSTRALIA"}
            country="australia"
          />
        </section>

        <div className="stats">
          <div className="stat">
            <div className="stat-icon">▥</div>
            <h3>RUN RATE</h3>
            <p>{Number(scoreboard.runRate).toFixed(2)}</p>
          </div>

          <div className="stat">
            <div className="stat-icon">▤</div>
            <h3>WICKETS</h3>
            <p>{scoreboard.wickets}</p>
          </div>

          <div className="stat">
            <div className="stat-icon">◷</div>
            <h3>OVERS</h3>
            <p>{scoreboard.overs}</p>
          </div>
        </div>

        {error && <p className="error-message">{error}</p>}
      </main>

      {/* Prediction section */}
      <section className="feature-section">
        <div className="section-heading">
          <span className="section-kicker">PLAY WITH THE MATCH</span>
          <h2>Over Prediction</h2>
          <p>Predict the runs and wickets for the next over.</p>
        </div>

        {!token ? (
          <div className="auth-card">
            <h3>
              {authMode === "login" ? "Fan Login" : "Create Fan Account"}
            </h3>

            <p className="muted-text">
              Log in to submit predictions and compete on the leaderboard.
            </p>

            <form onSubmit={handleAuth} className="feature-form">
              {authMode === "signup" && (
                <label>
                  Name
                  <input
                    name="name"
                    value={authForm.name}
                    onChange={handleAuthChange}
                    placeholder="Your name"
                    required
                  />
                </label>
              )}

              <label>
                Email
                <input
                  type="email"
                  name="email"
                  value={authForm.email}
                  onChange={handleAuthChange}
                  placeholder="you@example.com"
                  required
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  name="password"
                  value={authForm.password}
                  onChange={handleAuthChange}
                  placeholder="Enter password"
                  minLength="6"
                  required
                />
              </label>

              <button type="submit" disabled={authLoading}>
                {authLoading
                  ? "Please wait..."
                  : authMode === "login"
                    ? "Login"
                    : "Create Account"}
              </button>
            </form>

            {authMessage && <p className="form-message">{authMessage}</p>}

            <button
              className="switch-auth"
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "signup" : "login");
                setAuthMessage("");
              }}
            >
              {authMode === "login"
                ? "New fan? Create an account"
                : "Already registered? Login"}
            </button>
          </div>
        ) : (
          <div className="prediction-grid">
            <div className="prediction-card">
              <div className="card-topline">
                <span className="mini-live-dot"></span>
                PREDICT NEXT OVER
              </div>

              <h3>Make your prediction</h3>

              <p className="muted-text">
                Signed in as {user?.name || user?.email}
              </p>

              <form onSubmit={submitPrediction} className="feature-form">
                <label>
                  Predicted Runs (0–36)
                  <input
                    type="number"
                    min="0"
                    max="36"
                    value={predictedRuns}
                    onChange={(e) => setPredictedRuns(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Predicted Wickets (0–10)
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={predictedWickets}
                    onChange={(e) => setPredictedWickets(e.target.value)}
                    required
                  />
                </label>

                <button type="submit" disabled={predictionLoading}>
                  {predictionLoading ? "Submitting..." : "Submit Prediction"}
                </button>
              </form>

              {predictionMessage && (
                <p className="form-message">{predictionMessage}</p>
              )}

              <p className="points-note">
                Exact runs + wickets: 25 points. One correct: 10 points.
              </p>
            </div>

            <div className="prediction-card">
              <div className="card-topline">YOUR PREDICTIONS</div>
              <h3>Prediction History</h3>

              {myPredictions.length === 0 ? (
                <p className="muted-text">No predictions submitted yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Over</th>
                        <th>Your Pick</th>
                        <th>Actual</th>
                        <th>Points</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {myPredictions.map((item) => (
                        <tr key={item._id}>
                          <td>{item.over}</td>
                          <td>{item.predictedRuns} / {item.predictedWickets}</td>
                          <td>
                            {item.status === "settled"
                              ? `${item.actualRuns} / ${item.actualWickets}`
                              : "—"}
                          </td>
                          <td>{item.points}</td>
                          <td>
                            <span className={`status-pill ${item.status}`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Leaderboard */}
      {token && (
        <section className="feature-section leaderboard-section">
          <div className="section-heading">
            <span className="section-kicker">COMPETE WITH FANS</span>
            <h2>Leaderboard</h2>
            <p>Top fans ranked by prediction points.</p>
          </div>

          <div className="leaderboard-card">
            {leaderboard.length === 0 ? (
              <p className="muted-text">
                Leaderboard is waiting for settled predictions.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Fan</th>
                      <th>Points</th>
                      <th>Predictions</th>
                      <th>Exact</th>
                    </tr>
                  </thead>

                  <tbody>
                    {leaderboard.map((item, index) => (
                      <tr key={item.user?._id || item._id || index}>
                        <td>#{item.rank || index + 1}</td>
                        <td>{item.user?.name || item.name || "Fan"}</td>
                        <td className="points-value">
                          {item.totalPoints ?? item.points ?? 0}
                        </td>
                        <td>{item.totalPredictions ?? 0}</td>
                        <td>{item.exactPredictions ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Live Match Chat */}
      <section className="feature-section chat-section">
        <div className="section-heading">
          <span className="section-kicker">TALK WITH FANS</span>
          <h2>Live Match Chat</h2>
          <p>Discuss every moment with other cricket fans in real time.</p>
        </div>

        {!token ? (
          <div className="chat-card">
            <p className="muted-text">
              Log in to join the live match conversation.
            </p>
          </div>
        ) : (
          <div className="chat-card">
            <div className="chat-card-topline">
              <span className="mini-live-dot"></span>
              LIVE FAN DISCUSSION
            </div>

            <div
              className="chat-messages"
              aria-live="polite"
              aria-relevant="additions"
            >
              {chatMessages.length === 0 ? (
                <p className="muted-text chat-empty">
                  No messages yet. Be the first to start the conversation!
                </p>
              ) : (
                chatMessages.map((item, index) => {
                  const messageUserId =
                    typeof item.user === "string"
                      ? item.user
                      : item.user?._id;

                  const isOwnMessage =
                    String(messageUserId || "") === String(user?._id || "");

                  return (
                    <div
                      className={`chat-message-row ${
                        isOwnMessage
                          ? "own-message-row"
                          : "other-message-row"
                      }`}
                      key={item._id || `${item.createdAt}-${index}`}
                    >
                      <div className="chat-message">
                        <div className="chat-message-meta">
                          <strong>
                            {isOwnMessage
                              ? "You"
                              : item.name || item.user?.name || "Fan"}
                          </strong>

                          <time>
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit"
                                })
                              : ""}
                          </time>
                        </div>

                        <p>{item.message}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form className="chat-form" onSubmit={sendChatMessage}>
              <input
                type="text"
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                placeholder="Share your thoughts..."
                maxLength="300"
                aria-label="Chat message"
                required
              />

              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
              >
                {chatLoading ? "Sending..." : "Send"}
              </button>
            </form>

            {chatMessage && (
              <p className="form-message" role="status">
                {chatMessage}
              </p>
            )}

            <p className="points-note">
              Maximum 5 messages per 10 seconds. Messages are checked by AI moderation.
            </p>
          </div>
        )}
      </section>

      {/* AI Match Assistant */}
      <section className="feature-section ai-section">
        <div className="section-heading">
          <span className="section-kicker">POWERED BY GEMINI</span>
          <h2>AI Match Assistant</h2>
          <p>Get live commentary and ask questions about the current match.</p>
        </div>

        {!token ? (
          <div className="ai-card">
            <p className="muted-text">
              Log in to use AI commentary and Ask Match.
            </p>
          </div>
        ) : (
          <div className="ai-grid">
            <div className="ai-card">
              <div className="card-topline">
                <span className="mini-live-dot"></span>
                LIVE AI COMMENTARY
              </div>

              <h3>Match commentary</h3>

              <p className="muted-text">
                Commentary uses the latest verified score from the match database.
              </p>

              <button
                type="button"
                onClick={loadAICommentary}
                disabled={aiCommentaryLoading}
              >
                {aiCommentaryLoading
                  ? "Generating..."
                  : "Generate Commentary"}
              </button>

              {aiCommentary && (
                <p className="ai-response" aria-live="polite">
                  {aiCommentary}
                </p>
              )}
            </div>

            <div className="ai-card">
              <div className="card-topline">ASK KRIKBUZZ AI</div>

              <h3>Ask about this match</h3>

              <form className="feature-form" onSubmit={askMatchAI}>
                <label>
                  Your question
                  <input
                    type="text"
                    value={aiQuestion}
                    onChange={(event) => setAiQuestion(event.target.value)}
                    placeholder="What is India's current score?"
                    maxLength="300"
                    required
                  />
                </label>

                <button
                  type="submit"
                  disabled={aiAskLoading || !aiQuestion.trim()}
                >
                  {aiAskLoading ? "Thinking..." : "Ask AI"}
                </button>
              </form>

              {aiAnswer && (
                <p className="ai-response" aria-live="polite">
                  {aiAnswer}
                </p>
              )}
            </div>
          </div>
        )}

        {aiMessage && (
          <p className="form-message" role="status">
            {aiMessage}
          </p>
        )}
      </section>

      <footer className="footer">KRIKBUZZ LIVE CRICKET</footer>
    </div>
  );
}

export default App;
