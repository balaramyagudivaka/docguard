"""Tests for the audit log: every question is recorded, and only owners can read it."""

import pytest


@pytest.fixture
def team(client, make_user):
    """Alice owns the team; Bob and Erin are members; Carol is a viewer; Dave is an outsider."""
    users = {n: make_user(f"{n}@example.com") for n in ("alice", "bob", "carol", "dave", "erin")}
    team_id = client.post("/teams", json={"name": "Lab"}, headers=users["alice"]).json()["id"]
    for name, role in (("bob", "member"), ("carol", "viewer"), ("erin", "member")):
        client.post(f"/teams/{team_id}/members", json={"email": f"{name}@example.com", "role": role},
                    headers=users["alice"])
    return {"id": team_id, **users}


def upload(client, team, who, text, name="notes.txt"):
    response = client.post(f"/teams/{team['id']}/documents",
                           files={"file": (name, text.encode(), "text/plain")},
                           data={"visibility": "team"}, headers=team[who])
    assert response.status_code == 201
    return response.json()["id"]


def ask(client, team, who, question):
    return client.post(f"/teams/{team['id']}/ask", json={"question": question}, headers=team[who])


def audit(client, team, who):
    return client.get(f"/teams/{team['id']}/audit", headers=team[who])


def test_question_is_recorded_with_cited_document(client, team):
    doc_id = upload(client, team, "bob", "The rocket launch put a satellite into orbit.", name="space.txt")
    ask(client, team, "erin", "What did the rocket launch do?")

    entries = audit(client, team, "alice").json()
    assert len(entries) == 1
    assert entries[0]["user_email"] == "erin@example.com"
    assert entries[0]["question"] == "What did the rocket launch do?"
    assert entries[0]["sources"] == [{"document_id": doc_id, "filename": "space.txt"}]


def test_not_found_question_is_recorded_without_sources(client, team):
    ask(client, team, "erin", "What is the budget?")

    entries = audit(client, team, "alice").json()
    assert entries[0]["question"] == "What is the budget?"
    assert entries[0]["sources"] == []


def test_newest_questions_come_first(client, team):
    ask(client, team, "erin", "first question")
    ask(client, team, "bob", "second question")

    questions = [e["question"] for e in audit(client, team, "alice").json()]
    assert questions == ["second question", "first question"]


def test_member_cannot_read_audit_log(client, team):
    assert audit(client, team, "bob").status_code == 403


def test_viewer_cannot_read_audit_log(client, team):
    assert audit(client, team, "carol").status_code == 403


def test_outsider_gets_404(client, team):
    assert audit(client, team, "dave").status_code == 404


def test_failed_outsider_question_is_not_recorded(client, team):
    ask(client, team, "dave", "Can I sneak a look?")  # rejected with 404 before any answer
    assert audit(client, team, "alice").json() == []


def test_audit_log_is_per_team(client, team):
    ask(client, team, "erin", "a question in Lab")
    other = client.post("/teams", json={"name": "Other"}, headers=team["alice"]).json()["id"]

    response = client.get(f"/teams/{other}/audit", headers=team["alice"])
    assert response.json() == []
