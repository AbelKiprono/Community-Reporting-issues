from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import os
from io import BytesIO
from PIL import Image
from urgency_safety import classify_urgency_safety_override
from image_classifier import classify_image, cosine_similarity

app = FastAPI(title="Nyeri Community Reporter AI", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Load models once at startup ──────────────────────────────────────
MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")

try:
    category_model = joblib.load(os.path.join(MODEL_DIR, "category_classifier.joblib"))
    urgency_model = joblib.load(os.path.join(MODEL_DIR, "urgency_classifier.joblib"))
    print(" Models loaded successfully")
except Exception as e:
    print(f" Failed to load models: {e}")
    category_model = None
    urgency_model = None


class TextPayload(BaseModel):
    text: str


def _compute_confidence(model, text: str):
    """Return (class, confidence, all_scores) for a LinearSVC pipeline."""
    import numpy as np
    pred = model.predict([text])[0]
    scores = model.decision_function([text])[0]
    # Softmax-style normalization for readability
    exp_scores = np.exp(scores - np.max(scores))
    probs = exp_scores / exp_scores.sum()
    classes = model.classes_
    confidence = float(max(probs))
    all_scores = {cls: round(float(p), 4) for cls, p in zip(classes, probs)}
    return pred, confidence, all_scores


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "ai-service",
        "version": "1.0.0",
        "models_loaded": category_model is not None and urgency_model is not None,
    }


@app.post("/predict/text")
def predict_text(payload: TextPayload):
    if category_model is None or urgency_model is None:
        return {"error": "Models not loaded"}

    text = payload.text.strip()
    if not text:
        return {"error": "Empty text"}

    # ─── ML prediction ───
    category, cat_conf, cat_scores = _compute_confidence(category_model, text)
    urgency_ml, urg_conf, urg_scores = _compute_confidence(urgency_model, text)

    # ─── Safety override ───
    urgency_final, was_overridden = classify_urgency_safety_override(text, urgency_ml)

    return {
        "category": category,
        "category_confidence": round(cat_conf, 4),
        "category_scores": cat_scores,
        "urgency": urgency_final,
        "urgency_ml_prediction": urgency_ml,
        "urgency_confidence": round(urg_conf, 4),
        "urgency_scores": urg_scores,
        "safety_override_applied": was_overridden,
        "model_version": "v1.0-svm-safety",
    }
    
@app.post("/predict/image")
async def predict_image(file: UploadFile = File(...)):
    """
    Classify an uploaded image into a category using CLIP (zero-shot).
    Returns the predicted category, confidence, all scores, and an embedding.
    """
    try:
        contents = await file.read()
        image = Image.open(BytesIO(contents)).convert("RGB")
        result = classify_image(image)
        return {
            "category": result["category"],
            "confidence": round(result["confidence"], 4),
            "scores": result["scores"],
            "embedding": result["embedding"],
            "model_version": "clip-vit-base-patch32",
        }
    except Exception as e:
        return {"error": str(e)}


class GroupingPayload(BaseModel):
    """Payload for duplicate detection."""
    target_embedding: list[float]
    candidates: list[dict]  # each: {issue_id, embedding, title}


@app.post("/find-duplicates")
def find_duplicates(payload: GroupingPayload):
    """
    Find issues whose image embeddings are similar to the target.
    Similarity threshold = 0.85 (tunable).
    """
    threshold = 0.85
    matches = []
    for cand in payload.candidates:
        sim = cosine_similarity(payload.target_embedding, cand["embedding"])
        if sim >= threshold:
            matches.append({
                "issue_id": cand["issue_id"],
                "title": cand.get("title", ""),
                "similarity": round(sim, 4),
            })
    matches.sort(key=lambda x: -x["similarity"])
    return {
        "duplicates": matches,
        "count": len(matches),
        "threshold": threshold,
    }