"""
Model Training Script — Surgery Duration Prediction

Trains an XGBoost regressor on historical surgery data.
Outputs a serialized model to models/duration_model.joblib

Usage:
    python -m app.training.train_duration --data data/surgeries.csv
"""

import os
import argparse
import logging

import numpy as np
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

try:
    from xgboost import XGBRegressor
except ImportError:
    XGBRegressor = None  # type: ignore

from app.features.engineering import prepare_training_dataframe

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MODEL_OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "models")


def generate_synthetic_data(n_samples: int = 1000) -> list[dict]:
    """Generate synthetic training data for development."""
    np.random.seed(42)

    surgery_types = [
        "cabg", "hip_replacement", "knee_replacement", "appendectomy",
        "craniotomy", "cholecystectomy", "hernia_repair", "c_section", "spinal_fusion",
    ]

    base_durations = {
        "cabg": 240, "hip_replacement": 120, "knee_replacement": 100,
        "appendectomy": 60, "craniotomy": 270, "cholecystectomy": 75,
        "hernia_repair": 90, "c_section": 45, "spinal_fusion": 210,
    }

    risk_factor_pool = [
        "diabetes", "hypertension", "obesity", "heart_disease",
        "copd", "kidney_disease", "smoking", "prior_surgery",
    ]

    records = []
    for _ in range(n_samples):
        stype = np.random.choice(surgery_types)
        age = int(np.random.normal(55, 15))
        age = max(18, min(95, age))
        bmi = round(float(np.random.normal(27, 5)), 1)
        bmi = max(15.0, min(50.0, bmi))
        n_risks = np.random.poisson(1)
        risks = list(np.random.choice(risk_factor_pool, size=min(n_risks, 4), replace=False))
        exp_years = round(float(np.random.uniform(2, 30)), 1)

        base = base_durations[stype]
        duration = base * (1 + (age - 55) * 0.003 + (bmi - 27) * 0.005 + len(risks) * 0.04)
        duration += np.random.normal(0, base * 0.1)
        duration = max(15, round(duration))

        records.append({
            "surgery_type": stype,
            "patient_age": age,
            "patient_bmi": bmi,
            "risk_factors": risks,
            "surgeon_experience_years": exp_years,
            "num_equipment": np.random.randint(1, 6),
            "actual_duration_minutes": duration,
        })

    return records


def train(data_path: str = None):
    """Train the duration prediction model."""
    if data_path and os.path.exists(data_path):
        logger.info(f"Loading training data from {data_path}")
        df = pd.read_csv(data_path)
    else:
        logger.info("Generating synthetic training data...")
        records = generate_synthetic_data(2000)
        df = prepare_training_dataframe(records)

    # Split features and target
    X = df.drop(columns=["target_duration"])
    y = df["target_duration"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    logger.info(f"Training set: {len(X_train)} samples | Test set: {len(X_test)} samples")

    # Train model
    if XGBRegressor is not None:
        model = XGBRegressor(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.1,
            random_state=42,
        )
        model_name = "xgboost"
    else:
        from sklearn.ensemble import GradientBoostingRegressor
        model = GradientBoostingRegressor(n_estimators=200, max_depth=6, random_state=42)
        model_name = "gradient_boosting"
        logger.warning("XGBoost not available, using sklearn GradientBoostingRegressor")

    model.fit(X_train, y_train)

    # Evaluate
    y_pred = model.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    logger.info(f"Model: {model_name} | MAE: {mae:.1f} min | R²: {r2:.3f}")

    # Save model
    os.makedirs(MODEL_OUTPUT_DIR, exist_ok=True)
    model_path = os.path.join(MODEL_OUTPUT_DIR, "duration_model.joblib")
    joblib.dump(model, model_path)
    logger.info(f"Model saved to {model_path}")

    return {"mae": mae, "r2": r2, "model_path": model_path}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train duration prediction model")
    parser.add_argument("--data", type=str, help="Path to training CSV")
    args = parser.parse_args()
    train(args.data)
