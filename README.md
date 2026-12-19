# 🛡️ DocGuard

![ci](https://github.com/balaramyagudivaka/docguard/actions/workflows/ci.yml/badge.svg)

**Ask questions about your team's documents, without ever seeing documents you aren't allowed to.**

**🔗 Live demo: [docguard-two.vercel.app](https://docguard-two.vercel.app)**

> The live demo runs in **demo mode**: no AI model is connected, so answers quote the most relevant sentences from the documents you're allowed to see, with citations. Run it locally with [Ollama](https://ollama.com) for full AI-written answers. The free backend sleeps when idle, so the first request can take about a minute.

## The problem

AI assistants that answer questions from company documents (retrieval-augmented generation, or RAG) can accidentally leak information: if the search step pulls in a document the user shouldn't see, the AI may quote it in its answer. DocGuard enforces document permissions **inside the retrieval step itself**, so restricted content never reaches the model.

## Features

- Sign-up and login with Argon2-hashed passwords and JWT tokens
- Teams with roles: owner, member, viewer (owners manage members and roles)
- Upload documents and choose who can see each one: the whole team, or restricted and shared with specific people
- Ask questions and get answers with clickable citations, from **allowed documents only**: the permission filter runs inside the SQL query, before anything reaches the model
- Owner-only audit log of who asked what and which documents the answer used
- "Canary" tests that prove restricted facts never leak into search results or answers
- 95 automated tests, run on every push with GitHub Actions

## Tech stack

| Layer | Tools |
|---|---|
| Backend API | Python, FastAPI |
| Database | PostgreSQL + pgvector |
| AI | sentence-transformers embeddings, an LLM for answers |
| Frontend | React, TypeScript, Vite |
| Quality | pytest, GitHub Actions |
| Deployment | Vercel (frontend), Render (API), Neon (Postgres + pgvector) |

## Run locally

```bash
docker compose up -d                 # start the database
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload        # open http://localhost:8000/docs
pytest                               # run the tests
```

Frontend (in a second terminal):

```bash
cd frontend
npm install
npm run dev                          # open http://localhost:5173
```

Answers come from a local LLM through Ollama (`ollama pull qwen3.5:4b`). Set `LLM_PROVIDER=demo` to run without one.

---

Built by [Bala Ramya Gudivaka](https://www.linkedin.com/in/bala-ramya-gudivaka-54731424b/)
