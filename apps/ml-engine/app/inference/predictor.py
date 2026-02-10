"""
ML Inference — Duration Prediction & Failure Risk Models

Uses Scikit-learn / XGBoost models serialized with joblib.
Falls back to heuristic estimation when no trained model is available.
"""

import os
import logging
from typing import Optional

import numpy as np

try:
    import joblib
except ImportError:
    joblib = None  # type: ignore

from app.schemas import (
    PredictionRequest,
    PredictionResponse,
    FailureRiskRequest,
    FailureRiskResponse,
    ModelInfo,
)

logger = logging.getLogger(__name__)

# ── Average durations by surgery type (fallback heuristics) ──
SURGERY_DURATION_MAP: dict[str, tuple[float, float]] = {
    "cabg": (240, 40),          # Coronary artery bypass: ~240 min ± 40
    "hip_replacement": (120, 25),
    "knee_replacement": (100, 20),
    "appendectomy": (60, 15),
    "craniotomy": (270, 50),
    "cholecystectomy": (75, 20),
    "hernia_repair": (90, 15),
    "c_section": (45, 10),
    "spinal_fusion": (210, 35),
    "default": (120, 30),
}


class DurationPredictor:
    """Predicts surgery duration in minutes with confidence interval."""

    MODEL_VERSION = "1.0.0-heuristic"

    def __init__(self, model_path: Optional[str] = None):
        self.model = None
        if model_path and os.path.exists(model_path) and joblib:
            try:
                self.model = joblib.load(model_path)
                logger.info(f"Loaded duration model from {model_path}")
            except Exception as e:
                logger.warning(f"Failed to load model: {e}. Using heuristic fallback.")

    def predict(self, request: PredictionRequest) -> PredictionResponse:
        if self.model is not None:
            return self._predict_with_model(request)
        return self._predict_heuristic(request)

    def _predict_heuristic(self, request: PredictionRequest) -> PredictionResponse:
        """Heuristic-based prediction using surgery type averages + patient adjustments."""
        surgery_key = request.surgery_type.lower().replace(" ", "_")
        mean, std = SURGERY_DURATION_MAP.get(surgery_key, SURGERY_DURATION_MAP["default"])

        # Patient risk adjustments
        age_factor = 1.0 + max(0, (request.patient_age - 65)) * 0.005
        bmi_factor = 1.0 + max(0, (request.patient_bmi - 30)) * 0.01
        risk_factor = 1.0 + len(request.risk_factors) * 0.05

        adjusted_mean = mean * age_factor * bmi_factor * risk_factor
        adjusted_std = std * age_factor

        return PredictionResponse(
            predicted_duration_minutes=round(adjusted_mean, 1),
            confidence_interval_low=round(max(15, adjusted_mean - 1.96 * adjusted_std), 1),
            confidence_interval_high=round(adjusted_mean + 1.96 * adjusted_std, 1),
            confidence=0.65,  # Lower confidence for heuristic
            model_version=self.MODEL_VERSION,
        )

    def _predict_with_model(self, request: PredictionRequest) -> PredictionResponse:
        """ML model-based prediction."""
        features = self._extract_features(request)
        prediction = self.model.predict([features])[0]

        # Estimate confidence interval from model
        std_estimate = prediction * 0.15  # ~15% std as estimate

        return PredictionResponse(
            predicted_duration_minutes=round(float(prediction), 1),
            confidence_interval_low=round(float(prediction - 1.96 * std_estimate), 1),
            confidence_interval_high=round(float(prediction + 1.96 * std_estimate), 1),
            confidence=0.85,
            model_version="1.0.0-xgboost",
        )

    def _extract_features(self, request: PredictionRequest) -> list[float]:
        """Extract numerical features from the request."""
        surgery_key = request.surgery_type.lower().replace(" ", "_")
        base_duration = SURGERY_DURATION_MAP.get(surgery_key, SURGERY_DURATION_MAP["default"])[0]

        return [
            base_duration,
            float(request.patient_age),
            request.patient_bmi,
            float(len(request.risk_factors)),
            float(len(request.equipment_ids)),
        ]

    def get_info(self) -> ModelInfo:
        return ModelInfo(
            name="duration-predictor",
            version=self.MODEL_VERSION,
            features=["surgery_type", "patient_age", "patient_bmi", "risk_factors", "equipment"],
        )


class FailureRiskPredictor:
    """Predicts surgery complication / failure risk."""

    MODEL_VERSION = "1.0.0-heuristic"

    def __init__(self, model_path: Optional[str] = None):
        self.model = None
        if model_path and os.path.exists(model_path) and joblib:
            try:
                self.model = joblib.load(model_path)
                logger.info(f"Loaded failure risk model from {model_path}")
            except Exception as e:
                logger.warning(f"Failed to load model: {e}. Using heuristic.")

    def predict(self, request: FailureRiskRequest) -> FailureRiskResponse:
        """Heuristic risk estimation."""
        risk_score = 0.05  # Base risk

        # Age adjustment
        if request.patient_age > 70:
            risk_score += 0.15
        elif request.patient_age > 55:
            risk_score += 0.08

        # BMI adjustment
        if request.patient_bmi > 35:
            risk_score += 0.12
        elif request.patient_bmi > 30:
            risk_score += 0.06

        # Risk factors
        risk_score += len(request.risk_factors) * 0.05

        # Duration adjustment (longer = riskier)
        if request.estimated_duration_minutes > 300:
            risk_score += 0.10
        elif request.estimated_duration_minutes > 180:
            risk_score += 0.05

        risk_score = min(risk_score, 1.0)

        # Categorise
        if risk_score > 0.7:
            category = "CRITICAL"
        elif risk_score > 0.4:
            category = "HIGH"
        elif risk_score > 0.2:
            category = "MEDIUM"
        else:
            category = "LOW"

        contributing = []
        if request.patient_age > 65:
            contributing.append("Advanced age")
        if request.patient_bmi > 30:
            contributing.append("Elevated BMI")
        if len(request.risk_factors) > 2:
            contributing.append("Multiple risk factors")
        if request.estimated_duration_minutes > 240:
            contributing.append("Extended procedure duration")

        return FailureRiskResponse(
            risk_score=round(risk_score, 3),
            risk_category=category,
            contributing_factors=contributing,
            model_version=self.MODEL_VERSION,
        )

    def get_info(self) -> ModelInfo:
        return ModelInfo(
            name="failure-risk-predictor",
            version=self.MODEL_VERSION,
            features=["surgery_type", "patient_age", "patient_bmi", "risk_factors", "duration"],
        )
