import { useCallback, useEffect, useState } from "react";
import { api, errorMessage, type AuditEntry } from "../api";

type Props = { teamId: number; onOpenDocument: (documentId: number) => void };

/**
 * Owner-only audit log: who asked what, when, and which documents the answer used.
 *
 * TeamPage only shows this to owners, but that's just for a tidy screen. The API
 * itself answers 403 to members and viewers.
 */
export default function ActivityPanel({ teamId, onOpenDocument }: Props) {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.getAudit(teamId).then(setEntries).catch((err) => setError(errorMessage(err)));
  }, [teamId]);

  useEffect(load, [load]);

  return (
    <div className="card">
      <div className="doc-header">
        <h2>Activity</h2>
        <button className="link" onClick={load}>Refresh</button>
      </div>
      <p className="hint">Questions asked in this team. Only owners can see this.</p>

      {error && <p className="error">{error}</p>}
      {entries === null && !error && <p className="muted">Loading…</p>}
      {entries?.length === 0 && <p className="muted">No questions yet.</p>}

      {entries && entries.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Question</th>
              <th>Sources used</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="nowrap muted">{new Date(e.created_at).toLocaleString()}</td>
                <td>{e.user_email}</td>
                <td>{e.question}</td>
                <td>
                  {e.sources.length === 0 ? (
                    <span className="muted">none</span>
                  ) : (
                    e.sources.map((s) => (
                      <button key={s.document_id} className="link source-link"
                              onClick={() => onOpenDocument(s.document_id)}>
                        {s.filename}
                      </button>
                    ))
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
