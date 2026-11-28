import type { User } from "../api";

type Props = { user: User; onLogout: () => void };

/** The main screen after logging in. Teams, documents and questions come in the next lessons. */
export default function Dashboard({ user, onLogout }: Props) {
  return (
    <>
      <header className="topbar">
        <strong>🛡️ DocGuard</strong>
        <span className="muted">{user.email}</span>
        <button className="secondary" onClick={onLogout}>
          Log out
        </button>
      </header>

      <main className="page">
        <div className="card">
          <h2>Welcome!</h2>
          <p>You're logged in as <strong>{user.email}</strong>.</p>
          <p className="muted">Your teams will appear here in the next lesson.</p>
        </div>
      </main>
    </>
  );
}
