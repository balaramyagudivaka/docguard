import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, type Doc, type DocDetail, type Role, type Visibility } from "../api";

type Props = {
  teamId: number;
  myRole: Role;
  currentUserId: number;
  /** Bumped by the parent to ask this panel to open a document (e.g. from a citation). */
  openRequest: { documentId: number; nonce: number } | null;
};

/**
 * The team's documents: the list you may see, an upload form, and a viewer.
 *
 * The list comes straight from GET /teams/{id}/documents, which already applies the
 * visibility rule in SQL. This page never receives restricted documents you can't
 * see, so there is nothing to hide here.
 */
export default function DocumentsPanel({ teamId, myRole, currentUserId, openRequest }: Props) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [visibility, setVisibility] = useState<Visibility>("team");
  const [uploading, setUploading] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0); // changing it clears the file input

  const [open, setOpen] = useState<DocDetail | null>(null);
  const [shareEmail, setShareEmail] = useState("");
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api.listDocuments(teamId).then(setDocs).catch((err) => setError(errorMessage(err)));
  }, [teamId]);

  useEffect(load, [load]);

  const openDocument = useCallback(async (documentId: number) => {
    setError(null);
    setShareMessage(null);
    try {
      setOpen(await api.getDocument(documentId));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  // A citation was clicked in the Ask panel: open that document here.
  useEffect(() => {
    if (openRequest) openDocument(openRequest.documentId);
  }, [openRequest, openDocument]);

  async function handleUpload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      await api.uploadDocument(teamId, file, visibility);
      setFile(null);
      setFileInputKey((k) => k + 1);
      load();
    } catch (err) {
      setError(errorMessage(err)); // e.g. "Only .txt and .md files are supported"
    } finally {
      setUploading(false);
    }
  }

  async function handleShare(event: FormEvent) {
    event.preventDefault();
    if (!open) return;
    setShareMessage(null);
    try {
      await api.grantAccess(open.id, shareEmail);
      setShareMessage(`Shared with ${shareEmail}.`);
      setShareEmail("");
    } catch (err) {
      setShareMessage(errorMessage(err));
    }
  }

  const canUpload = myRole !== "viewer";
  const canShare = open !== null && open.visibility === "restricted" &&
    (myRole === "owner" || open.uploaded_by === currentUserId);

  return (
    <div className="stack">
      <div className="card">
        <h2>Documents {docs && `(${docs.length})`}</h2>
        {error && <p className="error">{error}</p>}
        {docs === null && !error && <p className="muted">Loading…</p>}
        {docs?.length === 0 && <p className="muted">No documents you can see yet.</p>}

        <ul className="list">
          {docs?.map((doc) => (
            <li key={doc.id}>
              <button className="row" onClick={() => openDocument(doc.id)}>
                <span>📄 {doc.filename}</span>
                <span className={`badge ${doc.visibility}`}>
                  {doc.visibility === "restricted" ? "🔒 restricted" : "team"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {open && (
        <div className="card">
          <div className="doc-header">
            <h3>📄 {open.filename}</h3>
            <button className="link" onClick={() => setOpen(null)}>Close</button>
          </div>
          <pre className="doc-text">{open.content}</pre>

          {canShare && (
            <form className="inline-form" onSubmit={handleShare}>
              <p className="hint">Restricted: give a team member access.</p>
              <div className="inline">
                <input
                  type="email"
                  placeholder="teammate@example.com"
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  required
                />
                <button type="submit">Share</button>
              </div>
              {shareMessage && <p className="muted">{shareMessage}</p>}
            </form>
          )}
        </div>
      )}

      {canUpload && (
        <form className="card inline-form" onSubmit={handleUpload}>
          <h3>Upload a document</h3>
          <p className="hint">.txt or .md, up to 1 MB. Restricted documents are visible only to you, team owners and people you share them with.</p>
          <div className="inline">
            <input
              key={fileInputKey}
              type="file"
              accept=".txt,.md"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
            />
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>
              <option value="team">Whole team</option>
              <option value="restricted">Restricted</option>
            </select>
            <button type="submit" disabled={uploading || !file}>
              {uploading ? "Uploading…" : "Upload"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
