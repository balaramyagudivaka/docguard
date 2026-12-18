import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, type Role, type TeamDetail, type User } from "../api";
import ActivityPanel from "../components/ActivityPanel";
import AskPanel from "../components/AskPanel";
import DocumentsPanel from "../components/DocumentsPanel";

type Props = { teamId: number; currentUser: User; onBack: () => void };

const ROLES: Role[] = ["owner", "member", "viewer"];

/**
 * One team: its members, and (for owners) controls to add people and change roles.
 *
 * Hiding the controls from non-owners is only for a nicer experience. The real
 * protection is the API, which answers 403 to anyone who isn't an owner.
 */
export default function TeamPage({ teamId, currentUser, onBack }: Props) {
  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [adding, setAdding] = useState(false);

  // When a citation is clicked, tell the documents panel to open that document.
  // The nonce makes clicking the same citation twice still count as a new request.
  const [openRequest, setOpenRequest] = useState<{ documentId: number; nonce: number } | null>(null);
  const openDocument = (documentId: number) =>
    setOpenRequest({ documentId, nonce: Date.now() });

  // Load (or reload) the team from the API.
  const load = useCallback(() => {
    api.getTeam(teamId).then(setTeam).catch((err) => setError(errorMessage(err)));
  }, [teamId]);

  useEffect(load, [load]);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setAdding(true);
    try {
      await api.addMember(teamId, email, role);
      setEmail("");
      load(); // refresh the member list
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleRoleChange(userId: number, newRole: Role) {
    setError(null);
    try {
      await api.changeRole(teamId, userId, newRole);
    } catch (err) {
      setError(errorMessage(err)); // e.g. "A team must keep at least one owner"
    }
    load(); // refresh either way, so the dropdown shows the real saved role
  }

  if (!team) {
    return (
      <div className="card">
        <button className="link" onClick={onBack}>← All teams</button>
        <p className={error ? "error" : "muted"}>{error ?? "Loading…"}</p>
      </div>
    );
  }

  const isOwner = team.my_role === "owner";

  return (
    <div className="stack">
      <div>
        <button className="link" onClick={onBack}>← All teams</button>
        <h1 className="team-title">
          {team.name} <span className={`badge ${team.my_role}`}>you: {team.my_role}</span>
        </h1>
      </div>

      {error && <p className="error">{error}</p>}

      <AskPanel teamId={teamId} onOpenDocument={openDocument} />

      <DocumentsPanel
        teamId={teamId}
        myRole={team.my_role}
        currentUserId={currentUser.id}
        openRequest={openRequest}
      />

      <div className="card">
        <h2>Members ({team.members.length})</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {team.members.map((member) => (
              <tr key={member.user_id}>
                <td>
                  {member.email}
                  {member.user_id === currentUser.id && <span className="muted"> (you)</span>}
                </td>
                <td>
                  {isOwner ? (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.user_id, e.target.value as Role)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  ) : (
                    <span className={`badge ${member.role}`}>{member.role}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isOwner && <ActivityPanel teamId={teamId} onOpenDocument={openDocument} />}

      {isOwner && (
        <form className="card inline-form" onSubmit={handleAdd}>
          <h3>Add a member</h3>
          <p className="hint">They need a DocGuard account first.</p>
          <div className="inline">
            <input
              type="email"
              placeholder="colleague@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <button type="submit" disabled={adding}>
              {adding ? "Adding…" : "Add"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
