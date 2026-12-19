"""Tests for demo mode: answers built from the retrieved sentences, no AI model."""

from app.ask import build_prompt
from app.llm import ExtractiveLLM
from app.schemas import SearchResult


def source(doc_id, filename, text):
    return SearchResult(document_id=doc_id, filename=filename, chunk_index=0, text=text, score=0.9)


SOURCES = [
    source(1, "handbook.txt", "Employees get 20 days of paid vacation per year. "
                              "Remote work is allowed on Mondays and Fridays."),
    source(2, "expenses.txt", "Expense reports must be submitted within 30 days."),
]


def answer(question, sources=SOURCES):
    return ExtractiveLLM().complete("system prompt", build_prompt(question, sources))


def test_picks_the_matching_sentence_with_its_citation():
    result = answer("How many vacation days do employees get?")
    assert result.startswith(ExtractiveLLM.PREFIX)
    assert "Employees get 20 days of paid vacation per year. [1]" in result


def test_weakly_related_sentence_is_left_out():
    # "Expense reports ... 30 days" shares only "days" with the question, so it is dropped.
    result = answer("How many vacation days do employees get?")
    assert "Expense reports" not in result


def test_cites_the_right_source_number():
    result = answer("When are expense reports due?")
    assert "Expense reports must be submitted within 30 days. [2]" in result


def test_at_most_two_sentences():
    result = answer("employees vacation remote work expense reports")
    assert result.count("[") <= 2


def test_no_matching_sentence_returns_empty():
    assert answer("What is the launch code?") == ""


def test_only_quotes_the_sources_it_was_given():
    # The permission filter decides which sources reach this point; demo mode can't add any.
    result = answer("When are expense reports and vacation due?", sources=[SOURCES[1]])
    assert "vacation" not in result.split("\n\n", 1)[1].lower()
    assert "Expense reports" in result


def test_demo_mode_works_through_the_ask_endpoint(client, make_user):
    from app.llm import get_llm
    from app.main import app

    app.dependency_overrides[get_llm] = lambda: ExtractiveLLM()
    owner = make_user("owner@example.com")
    team_id = client.post("/teams", json={"name": "Lab"}, headers=owner).json()["id"]
    client.post(f"/teams/{team_id}/documents",
                files={"file": ("handbook.txt", b"Employees get 20 days of paid vacation per year.", "text/plain")},
                data={"visibility": "team"}, headers=owner)

    body = client.post(f"/teams/{team_id}/ask", json={"question": "How many vacation days?"},
                       headers=owner).json()
    assert "20 days" in body["answer"]
    assert body["citations"][0]["filename"] == "handbook.txt"


def test_demo_mode_with_no_match_says_not_found(client, make_user):
    from app.ask import NOT_FOUND_ANSWER
    from app.llm import get_llm
    from app.main import app

    app.dependency_overrides[get_llm] = lambda: ExtractiveLLM()
    owner = make_user("owner@example.com")
    team_id = client.post("/teams", json={"name": "Lab"}, headers=owner).json()["id"]
    client.post(f"/teams/{team_id}/documents",
                files={"file": ("handbook.txt", b"Employees get 20 days of paid vacation per year.", "text/plain")},
                data={"visibility": "team"}, headers=owner)

    body = client.post(f"/teams/{team_id}/ask", json={"question": "What is the launch code?"},
                       headers=owner).json()
    assert body == {"answer": NOT_FOUND_ANSWER, "citations": []}
