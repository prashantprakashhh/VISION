import json

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

import routers.personas as personas_router
from core.auth import require_student_or_above
from core.database import Base, get_db
from main import app
from models.models import Persona, PersonaType, Role, User


@pytest.fixture
async def client(tmp_path, monkeypatch):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'test.db'}")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with factory() as db:
        db.add_all([
            User(id="u1", email="a@x.io", name="A", role=Role.STUDENT),
            User(id="u2", email="b@x.io", name="B", role=Role.STUDENT),
        ])
        for pid, owner in (("p1", "u1"), ("p2", "u1"), ("p3", "u2")):
            db.add(Persona(id=pid, user_id=owner, name=f"Tutor {pid}", type=PersonaType.CUSTOM, description="d",
                           system_prompt="You are a tutor.", traits='["patient"]', teaching_style="Socratic questioning"))
        await db.commit()

    async def override_db():
        async with factory() as session:
            yield session

    current = {"user": User(id="u1", email="a@x.io", name="A", role=Role.STUDENT)}
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_student_or_above] = lambda: current["user"]
    monkeypatch.setattr(personas_router, "get_session_factory", lambda: factory)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        http.current = current
        yield http
    app.dependency_overrides.clear()
    await engine.dispose()


def _events(text: str) -> list[dict]:
    return [json.loads(line) for line in text.splitlines() if line.strip()]


async def test_chat_streams_persists_and_scopes_sessions(client, monkeypatch):
    seen = {}

    async def fake_stream(*, system_instruction, history, user_message):
        seen["system"], seen["history"] = system_instruction, history
        for part in ("Think about ", "**energy**."):
            yield part

    monkeypatch.setattr(personas_router, "stream_persona_reply", fake_stream)

    started = await client.post("/api/persona/p1/session", json={"topic": "Work and energy"})
    assert started.status_code == 201
    session_id = started.json()["id"]

    res = await client.post("/api/persona/p1/chat", json={"session_id": session_id, "message": "Why is KE ½mv²?", "learner_context": "Target: CBSE Class 9"})
    events = _events(res.text)
    assert [e["type"] for e in events] == ["delta", "delta", "done"]
    assert [m["role"] for m in events[-1]["session"]["messages"]] == ["assistant", "user", "assistant"]
    assert events[-1]["session"]["messages"][-1]["content"] == "Think about **energy**."
    assert "Work and energy" in seen["system"] and "CBSE Class 9" in seen["system"]

    # A session can't be addressed through a different persona, even one the user owns.
    assert (await client.post("/api/persona/p2/chat", json={"session_id": session_id, "message": "hi"})).status_code == 404
    assert (await client.get(f"/api/persona/p2/session/{session_id}")).status_code == 404

    summaries = (await client.get("/api/persona/p1/sessions")).json()
    assert summaries[0]["title"] == "Work and energy" and summaries[0]["message_count"] == 1
    assert (await client.get("/api/persona/p2/sessions")).json() == []

    listed = {p["id"]: p for p in (await client.get("/api/persona/list")).json()}
    assert listed["p1"]["session_count"] == 1 and listed["p2"]["session_count"] == 0

    client.current["user"] = User(id="u2", email="b@x.io", name="B", role=Role.STUDENT)
    assert (await client.get(f"/api/persona/p1/session/{session_id}")).status_code == 404


async def test_failed_generation_persists_nothing(client, monkeypatch):
    async def broken_stream(**_):
        yield "partial"
        raise RuntimeError("model down")

    monkeypatch.setattr(personas_router, "stream_persona_reply", broken_stream)
    session_id = (await client.post("/api/persona/p1/session", json={})).json()["id"]
    events = _events((await client.post("/api/persona/p1/chat", json={"session_id": session_id, "message": "hello"})).text)
    assert events[-1]["type"] == "error"
    stored = (await client.get(f"/api/persona/p1/session/{session_id}")).json()
    assert [m["role"] for m in stored["messages"]] == ["assistant"]


async def test_transcript_is_bounded(client, monkeypatch):
    async def echo(**_):
        yield "ok"

    monkeypatch.setattr(personas_router, "stream_persona_reply", echo)
    monkeypatch.setattr(personas_router, "MAX_STORED_MESSAGES", 4)
    session_id = (await client.post("/api/persona/p1/session", json={})).json()["id"]
    for i in range(3):
        await client.post("/api/persona/p1/chat", json={"session_id": session_id, "message": f"q{i}"})
    messages = (await client.get(f"/api/persona/p1/session/{session_id}")).json()["messages"]
    assert [m["content"] for m in messages] == ["q1", "ok", "q2", "ok"]
