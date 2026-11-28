import { useState, type FormEvent } from "react";
import { api, ApiError, type User } from "../api";

type Props = { onLoggedIn: (user: User) => void };

/** One form that switches between "Log in" and "Sign up". */
export default function AuthPage({ onLoggedIn }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault(); // stop the browser from reloading the page
    setError(null);
    setBusy(true);
    try {
      if (mode === "signup") await api.register(email, password);
      await api.login(email, password);
      onLoggedIn(await api.me());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server. Is the API running?");
    } finally {
      setBusy(false);
    }
  }

  const isSignup = mode === "signup";

  return (
    <main className="auth">
      <h1>🛡️ DocGuard</h1>
      <p className="muted">Ask questions about your team's documents, safely.</p>

      <form onSubmit={handleSubmit} className="card">
        <h2>{isSignup ? "Create an account" : "Log in"}</h2>

        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>

        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={isSignup ? 8 : undefined}
            required
          />
        </label>
        {isSignup && <p className="hint">At least 8 characters.</p>}

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={busy}>
          {busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
        </button>

        <p className="switch">
          {isSignup ? "Already have an account?" : "New to DocGuard?"}{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              setMode(isSignup ? "login" : "signup");
              setError(null);
            }}
          >
            {isSignup ? "Log in" : "Create an account"}
          </button>
        </p>
      </form>
    </main>
  );
}
