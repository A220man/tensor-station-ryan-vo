import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


@pytest.mark.asyncio
async def test_queue_inference(client):
    # First create a workflow
    wf_payload = {"name": "Inference WF", "nodes": [], "edges": []}
    wf_resp = await client.post("/api/v1/workflows", json=wf_payload)
    wf_id = wf_resp.json()["id"]

    # Create a model
    model_payload = {
        "name": "Test Model",
        "type": "checkpoint",
        "path": "/models/test.safetensors",
        "size_bytes": 1000000000,
        "format": "safetensors"
    }
    model_resp = await client.post("/api/v1/models", json=model_payload)
    model_id = model_resp.json()["id"]

    # Queue inference
    payload = {
        "workflow_id": wf_id,
        "model_id": model_id,
        "prompt": "a beautiful landscape",
        "width": 512,
        "height": 512,
        "steps": 10,
        "cfg_scale": 7.0,
        "sampler": "euler",
        "scheduler": "normal"
    }
    response = await client.post("/api/v1/inference", json=payload)
    assert response.status_code == 202
    data = response.json()
    assert data["status"] == "queued"
    assert "execution_id" in data
    return data["execution_id"]


@pytest.mark.asyncio
async def test_queue_inference_without_model(client):
    # First create a workflow
    wf_payload = {"name": "Inference WF No Model", "nodes": [], "edges": []}
    wf_resp = await client.post("/api/v1/workflows", json=wf_payload)
    wf_id = wf_resp.json()["id"]

    # Queue inference without model_id (should work, model_id is optional)
    payload = {
        "workflow_id": wf_id,
        "prompt": "a beautiful landscape",
        "width": 512,
        "height": 512,
        "steps": 10,
        "cfg_scale": 7.0,
        "sampler": "euler",
        "scheduler": "normal"
    }
    response = await client.post("/api/v1/inference", json=payload)
    assert response.status_code == 202
    data = response.json()
    assert data["status"] == "queued"
    assert "execution_id" in data


@pytest.mark.asyncio
async def test_queue_inference_invalid_model(client):
    # First create a workflow
    wf_payload = {"name": "Inference WF Invalid Model", "nodes": [], "edges": []}
    wf_resp = await client.post("/api/v1/workflows", json=wf_payload)
    wf_id = wf_resp.json()["id"]

    # Queue inference with invalid model_id (should fail)
    payload = {
        "workflow_id": wf_id,
        "model_id": "invalid-model-id",
        "prompt": "a beautiful landscape",
        "width": 512,
        "height": 512,
        "steps": 10,
        "cfg_scale": 7.0,
        "sampler": "euler",
        "scheduler": "normal"
    }
    response = await client.post("/api/v1/inference", json=payload)
    assert response.status_code == 404
    data = response.json()
    assert "not found" in data["detail"].lower()


@pytest.mark.asyncio
async def test_get_execution_status(client):
    # Create workflow and model
    wf_payload = {"name": "Status WF", "nodes": [], "edges": []}
    wf_resp = await client.post("/api/v1/workflows", json=wf_payload)
    wf_id = wf_resp.json()["id"]

    model_payload = {
        "name": "Status Model",
        "type": "checkpoint",
        "path": "/models/status.safetensors",
        "size_bytes": 1000000000,
        "format": "safetensors"
    }
    model_resp = await client.post("/api/v1/models", json=model_payload)
    model_id = model_resp.json()["id"]

    # Queue inference
    inf_payload = {"workflow_id": wf_id, "model_id": model_id, "prompt": "test", "steps": 5}
    inf_resp = await client.post("/api/v1/inference", json=inf_payload)
    exec_id = inf_resp.json()["execution_id"]

    # Poll status
    response = await client.get(f"/api/v1/inference/{exec_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["execution_id"] == exec_id
    assert data["status"] in ("queued", "running", "completed")


@pytest.mark.asyncio
async def test_list_executions(client):
    response = await client.get("/api/v1/inference")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)


@pytest.mark.asyncio
async def test_cancel_inference(client):
    wf_payload = {"name": "Cancel WF", "nodes": [], "edges": []}
    wf_resp = await client.post("/api/v1/workflows", json=wf_payload)
    wf_id = wf_resp.json()["id"]

    model_payload = {
        "name": "Cancel Model",
        "type": "checkpoint",
        "path": "/models/cancel.safetensors",
        "size_bytes": 1000000000,
        "format": "safetensors"
    }
    model_resp = await client.post("/api/v1/models", json=model_payload)
    model_id = model_resp.json()["id"]

    inf_payload = {"workflow_id": wf_id, "model_id": model_id, "prompt": "cancel test", "steps": 20}
    inf_resp = await client.post("/api/v1/inference", json=inf_payload)
    exec_id = inf_resp.json()["execution_id"]

    response = await client.post(f"/api/v1/inference/{exec_id}/cancel")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "cancelled"


@pytest.mark.asyncio
async def test_queue_inference_invalid_workflow(client):
    # Create a model (but no workflow)
    model_payload = {
        "name": "Invalid WF Model",
        "type": "checkpoint",
        "path": "/models/invalid_wf.safetensors",
        "size_bytes": 1000000000,
        "format": "safetensors"
    }
    model_resp = await client.post("/api/v1/models", json=model_payload)
    model_id = model_resp.json()["id"]

    # Queue inference with invalid workflow_id (should fail)
    payload = {
        "workflow_id": "invalid-workflow-id",
        "model_id": model_id,
        "prompt": "a beautiful landscape",
        "width": 512,
        "height": 512,
        "steps": 10,
        "cfg_scale": 7.0,
        "sampler": "euler",
        "scheduler": "normal"
    }
    response = await client.post("/api/v1/inference", json=payload)
    assert response.status_code == 404
    data = response.json()
    assert "not found" in data["detail"].lower()


@pytest.mark.asyncio
async def test_queue_inference_missing_workflow_id(client):
    # Create a model
    model_payload = {
        "name": "Missing WF Model",
        "type": "checkpoint",
        "path": "/models/missing_wf.safetensors",
        "size_bytes": 1000000000,
        "format": "safetensors"
    }
    model_resp = await client.post("/api/v1/models", json=model_payload)
    model_id = model_resp.json()["id"]

    # Queue inference without workflow_id (should fail with 422)
    payload = {
        "model_id": model_id,
        "prompt": "a beautiful landscape",
        "width": 512,
        "height": 512,
        "steps": 10,
        "cfg_scale": 7.0,
        "sampler": "euler",
        "scheduler": "normal"
    }
    response = await client.post("/api/v1/inference", json=payload)
    assert response.status_code == 422
    data = response.json()
    detail = data["detail"]
    if isinstance(detail, list):
        detail = " ".join(str(e.get("msg", "")) for e in detail)
    assert "required" in detail.lower() or "workflow_id" in detail.lower()


@pytest.mark.asyncio
async def test_queue_inference_empty_model_id(client):
    # First create a workflow
    wf_payload = {"name": "Empty Model ID WF", "nodes": [], "edges": []}
    wf_resp = await client.post("/api/v1/workflows", json=wf_payload)
    wf_id = wf_resp.json()["id"]

    # Queue inference with empty string model_id (should work, treated as no model)
    payload = {
        "workflow_id": wf_id,
        "model_id": "",  # empty string - should be treated as None/no model
        "prompt": "a beautiful landscape",
        "width": 512,
        "height": 512,
        "steps": 2,
        "cfg_scale": 7.0,
        "sampler": "euler",
        "scheduler": "normal"
    }
    response = await client.post("/api/v1/inference", json=payload)
    assert response.status_code == 202, f"Expected 202, got {response.status_code}: {response.json()}"
    data = response.json()
    assert data["status"] == "queued"
    assert "execution_id" in data
