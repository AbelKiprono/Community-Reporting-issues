"""
Test suite for the Nyeri AI service.

Run: pytest test_ai_service.py -v
"""

import pytest
from urgency_safety import classify_urgency_safety_override


# ─── Safety Override Tests ───
class TestSafetyOverride:
    """The safety override is the most critical code path —
    it must catch life-threatening reports even when the ML model misses them."""

    def test_live_wire_triggers_emergency(self):
        text = "There is a live wire hanging over the road"
        urgency, overridden = classify_urgency_safety_override(text, "routine maintenance")
        assert urgency == "immediate danger or emergency"
        assert overridden is True

    def test_child_in_danger_triggers_emergency(self):
        text = "A child nearly drowned in the open manhole"
        urgency, overridden = classify_urgency_safety_override(text, "urgent but not life-threatening")
        assert urgency == "immediate danger or emergency"
        assert overridden is True

    def test_stabbing_triggers_emergency(self):
        text = "Someone was stabbed during a mugging"
        urgency, overridden = classify_urgency_safety_override(text, "routine maintenance")
        assert urgency == "immediate danger or emergency"
        assert overridden is True

    def test_fire_triggers_emergency(self):
        text = "There's a fire spreading in the market"
        urgency, overridden = classify_urgency_safety_override(text, "routine maintenance")
        assert urgency == "immediate danger or emergency"
        assert overridden is True

    def test_routine_text_does_not_override(self):
        text = "Small pothole forming on my street"
        urgency, overridden = classify_urgency_safety_override(text, "routine maintenance")
        assert urgency == "routine maintenance"
        assert overridden is False

    def test_urgent_phrase_bumps_routine_to_urgent(self):
        text = "This has been broken for three weeks now, cars are getting damaged"
        urgency, overridden = classify_urgency_safety_override(text, "routine maintenance")
        assert urgency == "urgent but not life-threatening"
        assert overridden is True

    def test_firefly_does_not_trigger_emergency(self):
        """False positive check: 'firefly' contains 'fire' but is not an emergency."""
        text = "There is a firefly problem in the park"
        urgency, overridden = classify_urgency_safety_override(text, "routine maintenance")
        assert urgency == "routine maintenance"
        assert overridden is False

    def test_empty_text_returns_ml_prediction(self):
        urgency, overridden = classify_urgency_safety_override("", "routine maintenance")
        assert urgency == "routine maintenance"
        assert overridden is False

    def test_already_emergency_stays_emergency(self):
        text = "A live wire is hanging here"
        urgency, overridden = classify_urgency_safety_override(text, "immediate danger or emergency")
        # Both agree it's an emergency
        assert urgency == "immediate danger or emergency"


# ─── Classifier Inference Tests ───
class TestClassifiers:
    """Tests the actual trained models via the FastAPI endpoints."""

    @pytest.fixture(autouse=True)
    def _setup_client(self):
        from fastapi.testclient import TestClient
        from main import app
        self.client = TestClient(app)

    def test_health_endpoint(self):
        r = self.client.get("/health")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "ok"
        assert data["models_loaded"] is True

    def test_predict_text_returns_valid_category(self):
        r = self.client.post("/predict/text", json={
            "text": "Dangerous pothole on Kimathi Way, cars are swerving"
        })
        assert r.status_code == 200
        data = r.json()
        assert data["category"] == "Road damage / Pothole"
        assert 0 <= data["category_confidence"] <= 1
        assert "urgency" in data
        assert "safety_override_applied" in data

    def test_predict_text_emergency_override_applied(self):
        r = self.client.post("/predict/text", json={
            "text": "A live wire is hanging over the road, someone could die"
        })
        assert r.status_code == 200
        data = r.json()
        assert data["urgency"] == "immediate danger or emergency"
        assert data["safety_override_applied"] is True

    def test_predict_text_empty_input_handled(self):
        r = self.client.post("/predict/text", json={"text": ""})
        assert r.status_code == 200
        data = r.json()
        assert "error" in data

    def test_predict_text_returns_all_scores(self):
        r = self.client.post("/predict/text", json={
            "text": "Garbage piling up at the market"
        })
        assert r.status_code == 200
        data = r.json()
        assert "category_scores" in data
        assert len(data["category_scores"]) == 6  # 6 categories
        assert sum(data["category_scores"].values()) == pytest.approx(1.0, abs=0.01)
        