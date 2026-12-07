from __future__ import annotations

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def client() -> Iterator[TestClient]:
    app = create_app(Settings(database_url="sqlite://", cors_origins=[]))
    with TestClient(app) as test_client:
        yield test_client


def make_topology() -> dict:
    """Two PCs connected through a switch to a router."""
    return {
        "version": 1,
        "devices": [
            {
                "id": "r1",
                "name": "R1",
                "type": "router",
                "site": "Islamabad",
                "interfaces": [{"id": "r1-gi0", "name": "Gi0/0"}, {"id": "r1-gi1", "name": "Gi0/1"}],
            },
            {
                "id": "sw1",
                "name": "SW1",
                "type": "switch",
                "interfaces": [
                    {"id": "sw1-fa1", "name": "Fa0/1"},
                    {"id": "sw1-fa2", "name": "Fa0/2"},
                    {"id": "sw1-gi1", "name": "Gi0/1"},
                ],
            },
            {"id": "pc1", "name": "PC1", "type": "pc", "interfaces": [{"id": "pc1-eth0", "name": "eth0"}]},
            {"id": "pc2", "name": "PC2", "type": "pc", "interfaces": [{"id": "pc2-eth0", "name": "eth0"}]},
        ],
        "links": [
            {"id": "l1", "a": {"device_id": "r1", "interface_id": "r1-gi0"}, "b": {"device_id": "sw1", "interface_id": "sw1-gi1"}},
            {"id": "l2", "a": {"device_id": "sw1", "interface_id": "sw1-fa1"}, "b": {"device_id": "pc1", "interface_id": "pc1-eth0"}},
            {
                "id": "l3",
                "a": {"device_id": "sw1", "interface_id": "sw1-fa2"},
                "b": {"device_id": "pc2", "interface_id": "pc2-eth0"},
                "status": "down",
            },
        ],
        "layout": {"r1": {"x": 0, "y": 0}, "sw1": {"x": 0, "y": 150}, "pc1": {"x": -100, "y": 300}, "pc2": {"x": 100, "y": 300}},
    }
