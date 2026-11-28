import { useEffect, useState } from "react";
import { api, getToken, setToken, type User } from "./api";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";

/** Decides what to show: the login page, or the app once you're logged in. */
export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true); // true while we check a saved token

  // On first load: if a token was saved earlier, ask the API who it belongs to.
  useEffect(() => {
    if (!getToken()) {
      setChecking(false);
      return;
    }
    api
      .me()
      .then(setUser)
      .catch(() => setToken(null)) // expired or invalid token: forget it
      .finally(() => setChecking(false));
  }, []);

  function logout() {
    setToken(null);
    setUser(null);
  }

  if (checking) return <p className="center muted">Loading…</p>;
  if (!user) return <AuthPage onLoggedIn={setUser} />;
  return <Dashboard user={user} onLogout={logout} />;
}
