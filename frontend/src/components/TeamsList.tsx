import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, type Team } from "../api";

type Props = { onOpen: (teamId: number) => void };

/** Lists the teams you belong to, with a form to create a new one. */
export default function TeamsList({ onOpen }: Props) {
  const [teams, setTeams] = useState<Team[] | null>(null); // null = still loading
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  // Load the teams once, when this component first appears.
  useEffect(() => {
    api.listTeams().then(setTeams).catch((err) => setError(errorMessage(err)));
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const team = await api.createTeam(newName);
      setTeams((current) => [...(current ?? []), team]); // add it to the list without reloading
      setNewName("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="stack">
      <div className="card">
        <h2>Your teams</h2>

        {teams === null && !error && <p className="muted">Loading…</p>}
        {teams?.length === 0 && <p className="muted">You're not in any teams yet. Create one below.</p>}

        <ul className="list">
          {teams?.map((team) => (
            <li key={team.id}>
              <button className="row" onClick={() => onOpen(team.id)}>
                <span>{team.name}</span>
                <span className={`badge ${team.my_role}`}>{team.my_role}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <form className="card inline-form" onSubmit={handleCreate}>
        <h3>Create a team</h3>
        <div className="inline">
          <input
            placeholder="Team name, e.g. Research Lab"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={100}
            required
          />
          <button type="submit" disabled={creating}>
            {creating ? "Creating…" : "Create"}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}
