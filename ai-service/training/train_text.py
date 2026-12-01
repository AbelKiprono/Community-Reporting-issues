"""
Trains two text classification models:
  1. Category classifier (6 classes)
  2. Urgency classifier (3 classes)

For each task, it trains a Naive Bayes model and a Linear SVM model,
evaluates both with classification reports and confusion matrices,
and saves the best-performing model to disk.

Outputs:
  models/category_classifier.joblib
  models/urgency_classifier.joblib
  models/metrics.json
  models/confusion_category.png
  models/confusion_urgency.png
"""

import json
import os
import joblib
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use("Agg")  # headless backend
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    accuracy_score,
    f1_score,
)

DATA_PATH = "data/issues_dataset.csv"
MODELS_DIR = "models"


def build_pipeline(classifier):
    """TF-IDF + classifier as a single sklearn pipeline."""
    return Pipeline([
        ("tfidf", TfidfVectorizer(
            ngram_range=(1, 2),    # unigrams + bigrams
            min_df=2,              # ignore very rare tokens
            max_df=0.9,            # ignore tokens in >90% of docs
            sublinear_tf=True,
            stop_words="english",
        )),
        ("clf", classifier),
    ])


def train_task(df, label_col, task_name):
    """Train NB and SVM for one label column. Return best model + metrics."""
    print(f"\n{'='*60}")
    print(f"  Training: {task_name.upper()}")
    print(f"{'='*60}")

    X = df["description"].values
    y = df[label_col].values

    # 80/20 train/test split, stratified by label
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    results = {}

    for model_name, classifier in [
        ("Naive Bayes", MultinomialNB()),
        ("Linear SVM", LinearSVC(random_state=42)),
    ]:
        print(f"\n→ Training {model_name}...")
        pipeline = build_pipeline(classifier)
        pipeline.fit(X_train, y_train)

        y_pred = pipeline.predict(X_test)
        acc = accuracy_score(y_test, y_pred)
        macro_f1 = f1_score(y_test, y_pred, average="macro")
        weighted_f1 = f1_score(y_test, y_pred, average="weighted")

        print(f"  Accuracy:       {acc:.4f}")
        print(f"  Macro F1:       {macro_f1:.4f}")
        print(f"  Weighted F1:    {weighted_f1:.4f}")

        # 5-fold cross-validation (on full dataset) — proves generalization
        cv_scores = cross_val_score(
            build_pipeline(classifier), X, y, cv=5, scoring="f1_weighted"
        )
        print(f"  CV F1 (5-fold): {cv_scores.mean():.4f} ± {cv_scores.std():.4f}")

        results[model_name] = {
            "pipeline": pipeline,
            "accuracy": float(acc),
            "macro_f1": float(macro_f1),
            "weighted_f1": float(weighted_f1),
            "cv_mean": float(cv_scores.mean()),
            "cv_std": float(cv_scores.std()),
            "y_test": y_test,
            "y_pred": y_pred,
        }

    # Pick the model with best weighted F1
    best_name = max(results, key=lambda k: results[k]["weighted_f1"])
    best = results[best_name]
    print(f"\n Best model: {best_name} (weighted F1 = {best['weighted_f1']:.4f})")

    # Save the best pipeline
    model_path = os.path.join(MODELS_DIR, f"{task_name}_classifier.joblib")
    joblib.dump(best["pipeline"], model_path)
    print(f"   Saved → {model_path}")

    # Detailed classification report
    print(f"\n   Classification report ({best_name}):")
    print(classification_report(best["y_test"], best["y_pred"]))
    # ─── Evaluate on real-world held-out set (the honest number) ───
    try:
        real_df = pd.read_csv("data/real_world_test.csv")
        X_real = real_df["description"].values
        y_real = real_df[label_col].values
        y_real_pred = best["pipeline"].predict(X_real)
        real_acc = accuracy_score(y_real, y_real_pred)
        real_f1 = f1_score(y_real, y_real_pred, average="weighted")
        print(f"\n    REAL-WORLD TEST (held-out, {len(X_real)} examples):")
        print(f"      Accuracy:    {real_acc:.4f}")
        print(f"      Weighted F1: {real_f1:.4f}")
        print(classification_report(y_real, y_real_pred))
        results[best_name]["real_accuracy"] = float(real_acc)
        results[best_name]["real_f1"] = float(real_f1)
    except FileNotFoundError:
        print("\n     data/real_world_test.csv not found — skipping real-world evaluation")
    # Confusion matrix plot
    labels = sorted(df[label_col].unique())
    cm = confusion_matrix(best["y_test"], best["y_pred"], labels=labels)
    plt.figure(figsize=(8, 6))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues",
                xticklabels=labels, yticklabels=labels)
    plt.title(f"{task_name.capitalize()} — Confusion Matrix ({best_name})")
    plt.ylabel("True label")
    plt.xlabel("Predicted label")
    plt.xticks(rotation=30, ha="right")
    plt.tight_layout()
    plot_path = os.path.join(MODELS_DIR, f"confusion_{task_name}.png")
    plt.savefig(plot_path, dpi=120)
    plt.close()
    print(f"   Confusion matrix → {plot_path}")

    return {
       "best_model": best_name,
        "metrics": {
            "accuracy": best["accuracy"],
            "macro_f1": best["macro_f1"],
            "weighted_f1": best["weighted_f1"],
            "cv_mean": best["cv_mean"],
            "cv_std": best["cv_std"],
            "real_world_accuracy": best.get("real_accuracy", None),
            "real_world_f1": best.get("real_f1", None),
        },
        "all_models": {
            name: {
                "accuracy": r["accuracy"],
                "weighted_f1": r["weighted_f1"],
                "cv_mean": r["cv_mean"],
            }
            for name, r in results.items()
        },
    }


def main():
    os.makedirs(MODELS_DIR, exist_ok=True)

    print(f"Loading dataset from {DATA_PATH}...")
    df = pd.read_csv(DATA_PATH)
    print(f"Loaded {len(df)} rows")
    print(f"Categories: {df['category'].nunique()}")
    print(f"Urgency levels: {df['urgency'].nunique()}")

    summary = {}

    # Train category classifier
    summary["category"] = train_task(df, "category", "category")

    # Train urgency classifier
    summary["urgency"] = train_task(df, "urgency", "urgency")

    # Save metrics JSON
    with open(os.path.join(MODELS_DIR, "metrics.json"), "w") as f:
        json.dump(summary, f, indent=2)
    print(f"\n Metrics saved → {os.path.join(MODELS_DIR, 'metrics.json')}")

    print("\n" + "=" * 60)
    print("  TRAINING COMPLETE")
    print("=" * 60)
    for task, info in summary.items():
        m = info["metrics"]
        print(f"  {task.capitalize():10s} | {info['best_model']:15s} "
              f"| Acc: {m['accuracy']:.3f} | F1: {m['weighted_f1']:.3f}")


if __name__ == "__main__":
    main()