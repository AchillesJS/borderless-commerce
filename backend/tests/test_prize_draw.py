from contextlib import ExitStack
from uuid import uuid4

from test_sessions import client, register, receive  # noqa: F401, F811


def test_draw_roles_opt_in_stale_scope_departure_and_cleanup(client):  # noqa: F811
    with ExitStack() as stack:
        seller, created = register(stack, client)
        sid = created["snapshot"]["session_id"]
        viewer, one = register(stack, client, "viewer", sid)
        passive, _ = register(stack, client, "viewer", sid)
        viewer.send_json({"type": "draw.start"})
        assert receive(viewer, "error")["code"] == "draw_role"
        seller.send_json({"type": "draw.start"})
        draw = receive(seller, "draw.update")["draw"]
        assert draw["participant_ids"] == []
        viewer.send_json({"type": "draw.join", "draw_id": str(uuid4())})
        assert receive(viewer, "error")["code"] == "draw_state"
        for _ in range(2):
            viewer.send_json({"type": "draw.join", "draw_id": draw["id"]})
            assert receive(seller, "draw.update")["draw"]["participant_ids"] == [one["peer_id"]]
        viewer.send_json({"type": "draw.close", "draw_id": draw["id"]})
        assert receive(viewer, "error")["code"] == "draw_role"
        seller.send_json({"type": "draw.close", "draw_id": draw["id"]})
        result = receive(seller, "draw.update")["draw"]
        assert result["winner_id"] == one["peer_id"] and result["simulated"]
        viewer.send_json({"type": "draw.join", "draw_id": draw["id"]})
        assert receive(viewer, "error")["code"] == "draw_state"
        seller.send_json({"type": "draw.start"})
        next_draw = receive(seller, "draw.update")["draw"]
        viewer.send_json({"type": "draw.join", "draw_id": next_draw["id"]})
        receive(seller, "draw.update")
        viewer.send_json({"type": "leave"})
        assert receive(seller, "draw.update")["draw"]["participant_ids"] == []
        seller.send_json({"type": "draw.close", "draw_id": next_draw["id"]})
        assert receive(seller, "draw.update")["draw"]["winner_id"] is None
        session = next(iter(client.app.state.sessions.sessions.values()))
        seller.send_json({"type": "end"})
        while receive(passive, "snapshot")["snapshot"]["state"] != "ended":
            pass
        assert session.draw is None
    assert not client.app.state.sessions.sessions


def test_draw_random_pool_cross_session_and_late_result(client, monkeypatch):  # noqa: F811
    seen = []

    def choose(pool):
        seen.extend(pool)
        return pool[-1]

    monkeypatch.setattr("app.modules.live.sessions.secrets.choice", choose)
    with ExitStack() as stack:
        seller, created = register(stack, client)
        sid = created["snapshot"]["session_id"]
        viewers = [register(stack, client, "viewer", sid) for _ in range(2)]
        other, _ = register(stack, client)
        seller.send_json({"type": "draw.start"})
        draw = receive(seller, "draw.update")["draw"]
        other.send_json({"type": "draw.close", "draw_id": draw["id"]})
        assert receive(other, "error")["code"] == "draw_state"
        for socket, _ in viewers:
            socket.send_json({"type": "draw.join", "draw_id": draw["id"]})
            receive(seller, "draw.update")
        seller.send_json({"type": "draw.close", "draw_id": draw["id"]})
        result = receive(seller, "draw.update")["draw"]
        assert {str(i) for i in seen} == {v[1]["peer_id"] for v in viewers}
        assert result["winner_id"] == viewers[-1][1]["peer_id"]
        late, _ = register(stack, client, "viewer", sid)
        assert receive(late, "draw.update")["draw"] == result
