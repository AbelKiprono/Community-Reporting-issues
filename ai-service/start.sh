#!/bin/bash
set -e

# Generate training data (if not present)
if [ ! -f "data/issues_dataset.csv" ]; then
  echo "Generating training data..."
  python training/generate_dataset.py
fi

# Train models (if not present)
if [ ! -f "models/category_classifier.joblib" ]; then
  echo "Training text classifiers..."
  python training/train_text.py
fi

# Start FastAPI
echo "Starting AI service..."
uvicorn main:app --host 0.0.0.0 --port $PORT