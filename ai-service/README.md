# Nyeri Community Reporter — AI Service

This microservice provides text classification for community issue reports.

## Endpoints

### `POST /predict/text`
Input:
```json
{ "text": "A live wire is hanging over the road" }



{
  "category": "Streetlight / Electricity",
  "category_confidence": 0.45,
  "category_scores": { ... },
  "urgency": "immediate danger or emergency",
  "urgency_ml_prediction": "urgent but not life-threatening",
  "urgency_confidence": 0.52,
  "urgency_scores": { ... },
  "safety_override_applied": true,
  "model_version": "v1.0-svm-safety"
}