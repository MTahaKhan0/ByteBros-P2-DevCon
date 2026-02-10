"""
Feature Engineering Utilities

Transforms raw surgery data into ML-ready feature vectors.
Used by both training scripts and inference pipeline.
"""

import numpy as np
import pandas as pd
from typing import Optional


# ── Surgery Type Encoding ──
SURGERY_TYPE_ENCODING: dict[str, int] = {
    "cabg": 0,
    "hip_replacement": 1,
    "knee_replacement": 2,
    "appendectomy": 3,
    "craniotomy": 4,
    "cholecystectomy": 5,
    "hernia_repair": 6,
    "c_section": 7,
    "spinal_fusion": 8,
}

# ── Risk Factor Encoding ──
RISK_FACTOR_ENCODING: dict[str, int] = {
    "diabetes": 0,
    "hypertension": 1,
    "obesity": 2,
    "heart_disease": 3,
    "copd": 4,
    "kidney_disease": 5,
    "liver_disease": 6,
    "immunocompromised": 7,
    "smoking": 8,
    "prior_surgery": 9,
}


def encode_surgery_type(surgery_type: str) -> int:
    """Encode surgery type as integer. Returns -1 for unknown types."""
    key = surgery_type.lower().replace(" ", "_")
    return SURGERY_TYPE_ENCODING.get(key, -1)


def encode_risk_factors(risk_factors: list[str], max_features: int = 10) -> np.ndarray:
    """One-hot encode risk factors into a binary vector."""
    vector = np.zeros(max_features)
    for factor in risk_factors:
        key = factor.lower().replace(" ", "_")
        idx = RISK_FACTOR_ENCODING.get(key)
        if idx is not None and idx < max_features:
            vector[idx] = 1.0
    return vector


def build_feature_vector(
    surgery_type: str,
    patient_age: int,
    patient_bmi: float,
    risk_factors: list[str],
    surgeon_experience_years: Optional[float] = None,
    num_equipment: int = 0,
) -> np.ndarray:
    """
    Build a complete feature vector for model input.

    Features:
      [0]     surgery_type (encoded)
      [1]     patient_age
      [2]     patient_bmi
      [3]     num_risk_factors
      [4]     surgeon_experience_years (or 0)
      [5]     num_equipment
      [6-15]  risk_factor one-hot encoding
    """
    surgery_encoded = float(encode_surgery_type(surgery_type))
    risk_vector = encode_risk_factors(risk_factors)

    base_features = np.array([
        surgery_encoded,
        float(patient_age),
        patient_bmi,
        float(len(risk_factors)),
        float(surgeon_experience_years or 0),
        float(num_equipment),
    ])

    return np.concatenate([base_features, risk_vector])


def prepare_training_dataframe(records: list[dict]) -> pd.DataFrame:
    """
    Transform raw surgery records into a training-ready DataFrame.

    Expected record keys:
      surgery_type, patient_age, patient_bmi, risk_factors,
      surgeon_experience_years, num_equipment, actual_duration_minutes
    """
    rows = []
    for record in records:
        features = build_feature_vector(
            surgery_type=record["surgery_type"],
            patient_age=record["patient_age"],
            patient_bmi=record["patient_bmi"],
            risk_factors=record.get("risk_factors", []),
            surgeon_experience_years=record.get("surgeon_experience_years"),
            num_equipment=record.get("num_equipment", 0),
        )
        row = list(features) + [record["actual_duration_minutes"]]
        rows.append(row)

    feature_names = [
        "surgery_type_enc", "patient_age", "patient_bmi",
        "num_risk_factors", "surgeon_experience", "num_equipment",
    ] + [f"risk_{name}" for name in list(RISK_FACTOR_ENCODING.keys())]

    columns = feature_names + ["target_duration"]
    return pd.DataFrame(rows, columns=columns)
