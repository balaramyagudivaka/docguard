import { useState, type FormEvent, type ReactNode } from "react";
import { api, errorMessage, type AskResult } from "../api";

type Props = { teamId: number; onOpenDocument: (documentId: number) => void };

/**
 * Ask a question and show the answer with its citations.
 *
 * The answer text contains markers like [1] and [2]. We turn each one into a small
 * clickable link that opens the cited document. Only markers that match a returned
 * citation become links; anything else stays as plain text.
 */
export default function AskPanel({ teamId, onOpenDocument }: Props) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  async function handleAsk(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setAsking(true);
    try {
      setResult(await api.ask(teamId, question));
    } catch (err) {
      setError(errorMessage(err)); // e.g. 503 "Is Ollama running?"
    } finally {
      setAsking(false);
    }
  }

  function renderAnswer(r: AskResult): ReactNode[] {
    const byNumber = new Map(r.citations.map((c) => [c.number, c]));
    // split() with a capture group keeps the [n] markers in the array.
    return r.answer.split(/(\[\d+\])/g).map((part, i) => {
      const match = part.match(/^\[(\d+)\]$/);
      const citation = match ? byNumber.get(Number(match[1])) : undefined;
      if (!citation) return <span key={i}>{part}</span>;
      return (
        <button
          key={i}
          className="cite"
          title={citation.filename}
          onClick={() => onOpenDocument(citation.document_id)}
        >
          {citation.number}
        </button>
      );
    });
  }

  return (
    <div className="card">
      <h2>Ask a question</h2>
      <p className="hint">Answers use only the documents you're allowed to see.</p>
      <form className="inline" onSubmit={handleAsk}>
        <input
          placeholder="e.g. What is our refund policy?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={1000}
          required
        />
        <button type="submit" disabled={asking}>
          {asking ? "Thinking…" : "Ask"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {result && (
        <div className="answer">
          <p>{renderAnswer(result)}</p>
          {result.citations.length > 0 && (
            <>
              <h3>Sources</h3>
              <ol className="sources">
                {result.citations.map((c) => (
                  <li key={c.number} value={c.number}>
                    <button className="link" onClick={() => onOpenDocument(c.document_id)}>
                      {c.filename}
                    </button>
                    <span className="muted"> (part {c.chunk_index + 1})</span>
                    <blockquote>{c.text.length > 240 ? c.text.slice(0, 240) + "…" : c.text}</blockquote>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
}
