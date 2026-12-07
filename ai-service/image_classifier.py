"""
CLIP-based image classifier for Nyeri Community Reporter.

Zero-shot classification — no training needed. CLIP compares an image
embedding against text embeddings for each category label.

Also supports image grouping: compute pairwise cosine similarity between
issue images to detect duplicate reports (same pothole reported twice).
"""

from transformers import CLIPProcessor, CLIPModel
from PIL import Image
import torch
import numpy as np
from functools import lru_cache

MODEL_NAME = "openai/clip-vit-base-patch32"
# Use half precision to reduce memory
# Use half precision to reduce memory

# Human-readable prompts — these matter for zero-shot accuracy
CATEGORY_PROMPTS = {
    "Road damage / Pothole": "a photo of a damaged road, potholes, or broken tarmac",
    "Garbage collection": "a photo of garbage, litter, or overflowing trash",
    "Theft / Security": "a photo of a security concern, vandalism, or theft evidence",
    "Water / Drainage": "a photo of flooding, a blocked drain, or a water leak",
    "Streetlight / Electricity": "a photo of a broken streetlight, exposed wire, or electrical pole",
    "Other": "a photo of a community nuisance such as stray animals or illegal structures",
}

_category_names = list(CATEGORY_PROMPTS.keys())
_category_texts = [CATEGORY_PROMPTS[name] for name in _category_names]


@lru_cache(maxsize=1)
def _load_model():
    """Load CLIP once and cache it (first call ~30s, then instant)."""
    import torch
    print("Loading CLIP model in float16 (first call may take 30s)...")
    # Load in float16 to cut memory usage in half (fits in 512MB Render tier)
    model = CLIPModel.from_pretrained(MODEL_NAME, torch_dtype=torch.float16)
    processor = CLIPProcessor.from_pretrained(MODEL_NAME)
    model.eval()
    print(" CLIP model loaded")
    return model, processor


def _embed_image(image: Image.Image):
    """Returns 512-d normalized embedding vector for an image."""
    import torch
    model, processor = _load_model()
    inputs = processor(images=image, return_tensors="pt")
    
    # Convert input to float16 to match the model
    if torch.cuda.is_available():
        inputs = {k: v.to("cuda") for k, v in inputs.items()}
    
    with torch.no_grad():
        features = model.get_image_features(**inputs)
    
    # Convert back to float32 for math
    features = features.to(torch.float32)
    features = features / features.norm(dim=-1, keepdim=True)
    return features.numpy()[0]


def _embed_texts(texts: list[str]):
    """Returns normalized text embeddings for a list of prompts."""
    import torch
    model, processor = _load_model()
    inputs = processor(text=texts, return_tensors="pt", padding=True)
    with torch.no_grad():
        features = model.get_text_features(**inputs)
    features = features.to(torch.float32)
    features = features / features.norm(dim=-1, keepdim=True)
    return features.numpy()


def classify_image(image: Image.Image) -> dict:
    """
    Zero-shot classify an image into one of the 6 categories.

    Returns:
        {
            "category": "Road damage / Pothole",
            "confidence": 0.87,
            "scores": { ... },       # all 6 scores
            "embedding": [512 floats]  # for grouping/duplicate detection
        }
    """
    img_emb = _embed_image(image)             # (512,)
    text_embs = _embed_texts(_category_texts) # (6, 512)

    # Cosine similarity (both normalized → dot product)
    sims = text_embs @ img_emb                # (6,)
    # Scale by temperature for softer probabilities
    logits = sims * 100.0
    probs = np.exp(logits - logits.max()) / np.exp(logits - logits.max()).sum()

    best_idx = int(np.argmax(probs))
    return {
        "category": _category_names[best_idx],
        "confidence": float(probs[best_idx]),
        "scores": {
            name: round(float(p), 4)
            for name, p in zip(_category_names, probs)
        },
        "embedding": img_emb.tolist(),  # 512 floats
    }


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Cosine similarity between two embedding vectors (0 to 1 for normalized)."""
    a = np.array(vec_a)
    b = np.array(vec_b)
    return float(a @ b)  # already normalized