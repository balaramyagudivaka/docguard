import { useState } from "react";
import type { User } from "../api";
import TeamsList from "../components/TeamsList";
import TeamPage from "./TeamPage";

type Props = { user: User; onLogout: () => void };

/** The main screen after logging in: your teams, or one team's page. */
export default function Dashboard({ user, onLogout }: Props) {
  // Which team is open. null = show the list of teams.
  const [openTeamId, setOpenTeamId] = useState<number | null>(null);

  return (
    <>
      <header className="topbar">
        <button className="link brand" onClick={() => setOpenTeamId(null)}>
          🛡️ DocGuard
        </button>
        <span className="muted">{user.email}</span>
        <button className="secondary" onClick={onLogout}>
          Log out
        </button>
      </header>

      <main className="page">
        {openTeamId === null ? (
          <TeamsList onOpen={setOpenTeamId} />
        ) : (
          <TeamPage teamId={openTeamId} currentUser={user} onBack={() => setOpenTeamId(null)} />
        )}
      </main>
    </>
  );
}
