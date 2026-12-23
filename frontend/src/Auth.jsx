
import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Auth({ onLogin }) {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = isSignup ? "signup" : "login";

      const response = await fetch(
        `${API_URL}/api/auth/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(
            isSignup
              ? { name, email, password }
              : { email, password }
          )
        }
      );

      const data = await response.json();

      if (!response.ok || !data.token) {
        throw new Error(data.message || "Authentication failed");
      }

      localStorage.setItem("krikbuzzToken", data.token);
      localStorage.setItem("krikbuzzUser", JSON.stringify(data.user));
      onLogin(data.user, data.token);

    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>KRIKBUZZ</h1>
        <p>{isSignup ? "Create your fan account" : "Welcome back, fan!"}</p>

        {isSignup && (
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        )}

        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading
            ? "Please wait..."
            : isSignup
              ? "CREATE ACCOUNT"
              : "LOGIN"}
        </button>

        <p className="auth-switch">
          {isSignup ? "Already have an account?" : "New to Krikbuzz?"}
          <span onClick={() => {
            setIsSignup(!isSignup);
            setError("");
          }}>
            {isSignup ? " Login" : " Sign up"}
          </span>
        </p>
      </form>
    </div>
  );
}

export default Auth;
