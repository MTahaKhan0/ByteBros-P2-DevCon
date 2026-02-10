from pydantic import BaseModel, Field
from typing import Optional


class PredictionRequest(BaseModel):
    """Input for surgery duration prediction."""
    surgery_type: str = Field(..., description="Type of surgery (e.g., 'CABG', 'hip_replacement')")
    surgeon_id: str = Field(..., description="Surgeon identifier for experience-based adjustment")
    patient_age: int = Field(..., ge=0, le=120, description="Patient age in years")
    patient_bmi: float = Field(..., ge=10.0, le=80.0, description="Patient BMI")
    risk_factors: list[str] = Field(default_factory=list, description="List of risk factors")
    equipment_ids: list[str] = Field(default_factory=list, description="Required equipment IDs")


class PredictionResponse(BaseModel):
    """Output from duration prediction model."""
    predicted_duration_minutes: float = Field(..., description="Predicted surgery duration")
    confidence_interval_low: float = Field(..., description="Lower bound (minutes)")
    confidence_interval_high: float = Field(..., description="Upper bound (minutes)")
    confidence: float = Field(..., ge=0, le=1, description="Model confidence score")
    model_version: str = Field(..., description="Version of the model used")


class FailureRiskRequest(BaseModel):
    """Input for surgery failure/complication risk prediction."""
    surgery_type: str
    surgeon_id: str
    patient_age: int = Field(..., ge=0, le=120)
    patient_bmi: float = Field(..., ge=10.0, le=80.0)
    risk_factors: list[str] = Field(default_factory=list)
    estimated_duration_minutes: int = Field(..., gt=0)


class FailureRiskResponse(BaseModel):
    """Output from failure risk model."""
    risk_score: float = Field(..., ge=0, le=1, description="Risk of complications (0=low, 1=high)")
    risk_category: str = Field(..., description="LOW, MEDIUM, HIGH, CRITICAL")
    contributing_factors: list[str] = Field(default_factory=list)
    model_version: str


class ModelInfo(BaseModel):
    """Information about a loaded model."""
    name: str
    version: str
    trained_at: Optional[str] = None
    accuracy: Optional[float] = None
    features: list[str] = Field(default_factory=list)
