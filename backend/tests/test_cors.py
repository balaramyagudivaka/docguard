"""The React app (on localhost:5173) may call the API; other websites may not."""


def preflight(client, origin):
    # Before a real request, browsers send this "may I?" check, called a preflight.
    return client.options("/auth/login", headers={
        "Origin": origin,
        "Access-Control-Request-Method": "POST",
    })


def test_frontend_origin_is_allowed(client):
    response = preflight(client, "http://localhost:5173")
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_other_websites_are_not_allowed(client):
    response = preflight(client, "https://evil.example.com")
    assert "access-control-allow-origin" not in response.headers
