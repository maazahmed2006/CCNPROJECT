from __future__ import annotations

from datetime import datetime

from fastapi.testclient import TestClient

from tests.conftest import make_topology

API = "/api/v1"


def create(client: TestClient, **body) -> dict:
    response = client.post(f"{API}/projects", json={"name": "Lab", **body})
    assert response.status_code == 201, response.text
    return response.json()


def test_health(client: TestClient) -> None:
    response = client.get(f"{API}/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["version"]


def test_device_types(client: TestClient) -> None:
    response = client.get(f"{API}/device-types")
    assert response.status_code == 200
    types = {t["type"]: t for t in response.json()}
    assert set(types) == {"router", "switch", "pc", "server"}
    assert types["router"]["interface_names"][0] == "Gi0/0"


def test_create_project_starts_with_empty_topology(client: TestClient) -> None:
    project = create(client, description="  first lab  ")
    assert project["name"] == "Lab"
    assert project["description"] == "first lab"
    assert project["topology"] == {"version": 2, "devices": [], "links": [], "layout": {}}
    created = datetime.fromisoformat(project["created_at"])
    assert created.utcoffset() is not None, "timestamps must carry a timezone"


def test_create_project_with_topology(client: TestClient) -> None:
    project = create(client, topology=make_topology())
    assert len(project["topology"]["devices"]) == 4


def test_create_project_rejects_blank_name(client: TestClient) -> None:
    response = client.post(f"{API}/projects", json={"name": "   "})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "request_validation_failed"


def test_list_projects_returns_summaries(client: TestClient) -> None:
    create(client, topology=make_topology())
    create(client, name="Empty")
    response = client.get(f"{API}/projects")
    assert response.status_code == 200
    summaries = {p["name"]: p for p in response.json()}
    assert summaries["Lab"]["device_count"] == 4
    assert summaries["Lab"]["link_count"] == 3
    assert summaries["Empty"]["device_count"] == 0
    assert "topology" not in summaries["Lab"]


def test_get_update_delete_project(client: TestClient) -> None:
    project_id = create(client)["id"]

    response = client.patch(f"{API}/projects/{project_id}", json={"name": "Renamed"})
    assert response.status_code == 200
    assert response.json()["name"] == "Renamed"

    assert client.get(f"{API}/projects/{project_id}").json()["name"] == "Renamed"

    assert client.delete(f"{API}/projects/{project_id}").status_code == 204
    response = client.get(f"{API}/projects/{project_id}")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "project_not_found"


def test_missing_project_returns_404(client: TestClient) -> None:
    for method, path in [
        ("get", "/projects/999"),
        ("patch", "/projects/999"),
        ("delete", "/projects/999"),
        ("get", "/projects/999/topology"),
    ]:
        kwargs = {"json": {"name": "x"}} if method == "patch" else {}
        response = getattr(client, method)(f"{API}{path}", **kwargs)
        assert response.status_code == 404, path


def test_topology_save_and_reload_round_trip(client: TestClient) -> None:
    project_id = create(client)["id"]
    topology = make_topology()

    response = client.put(f"{API}/projects/{project_id}/topology", json=topology)
    assert response.status_code == 200, response.text

    reloaded = client.get(f"{API}/projects/{project_id}/topology").json()
    assert [(d["id"], d["name"], d["site"], d["status"]) for d in reloaded["devices"]] == [
        (d["id"], d["name"], d.get("site"), "online") for d in topology["devices"]
    ]
    assert [i["id"] for i in reloaded["devices"][1]["interfaces"]] == ["sw1-fa1", "sw1-fa2", "sw1-gi1"]
    assert [link["status"] for link in reloaded["links"]] == ["up", "up", "down"]
    assert reloaded["layout"]["pc2"] == {"x": 100, "y": 300}


def test_invalid_topology_is_rejected_and_not_saved(client: TestClient) -> None:
    project_id = create(client, topology=make_topology())["id"]
    bad = make_topology()
    bad["links"].append(
        {"id": "l9", "a": {"device_id": "r1", "interface_id": "r1-gi1"}, "b": {"device_id": "pc1", "interface_id": "pc1-eth0"}}
    )

    response = client.put(f"{API}/projects/{project_id}/topology", json=bad)
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "topology_invalid"
    assert error["details"][0]["code"] == "interface_already_linked"
    assert error["details"][0]["entity_id"] == "l9"

    saved = client.get(f"{API}/projects/{project_id}/topology").json()
    assert len(saved["links"]) == 3


def test_schema_error_uses_standard_error_shape(client: TestClient) -> None:
    project_id = create(client)["id"]
    response = client.put(f"{API}/projects/{project_id}/topology", json={"devices": [{"id": "x"}]})
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "request_validation_failed"
    assert error["details"] and error["details"][0]["location"][0] == "body"


def test_update_topology_bumps_updated_at(client: TestClient) -> None:
    project = create(client)
    client.put(f"{API}/projects/{project['id']}/topology", json=make_topology())
    after = client.get(f"{API}/projects/{project['id']}").json()
    assert datetime.fromisoformat(after["updated_at"]) >= datetime.fromisoformat(project["updated_at"])
