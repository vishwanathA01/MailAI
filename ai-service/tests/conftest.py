import os

import pytest

os.environ["INTERNAL_SERVICE_SECRET"] = "test-secret"
os.environ["OPENAI_API_KEY"] = ""  # tests exercise the deterministic heuristic provider

from fastapi.testclient import TestClient  # noqa: E402

from app.config.settings import get_settings  # noqa: E402

get_settings.cache_clear()

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app, headers={"X-Internal-Secret": "test-secret"}) as c:
        yield c


@pytest.fixture
def sales_email():
    return {
        "id": "e1",
        "sender": "jane.doe@acmerobotics.com",
        "sender_name": "Jane Doe",
        "subject": "Pricing for 50 seats - need a quote",
        "body": "Hi team,\n\nWe're evaluating MailPilot for our sales org. Could you send a quote for 50 seats and book a demo next week? "
        "Our budget is around $20k and we want to decide by end of month.\n\nThanks,\nJane Doe\nVP Sales, Acme Robotics\n+1 415 555 0199",
    }
