from fastapi import APIRouter
from app.schemas import (
    PredictionRequest,
    PredictionResponse,
    FailureRiskRequest,
    FailureRiskResponse,
    ModelInfo,
)
from app.inference.predictor import DurationPredictor, FailureRiskPredictor

router = APIRouter()

duration_predictor = DurationPredictor()
failure_predictor = FailureRiskPredictor()


@router.post("/predict/duration", response_model=PredictionResponse)
async def predict_duration(request: PredictionRequest):
    """
    Predict surgery duration based on surgery type, surgeon, and patient data.

    Returns predicted duration in minutes with confidence interval.
    """
    return duration_predictor.predict(request)


@router.post("/predict/failure-risk", response_model=FailureRiskResponse)
async def predict_failure_risk(request: FailureRiskRequest):
    """
    Predict surgery complication/failure risk.

    Returns risk score and contributing factors.
    """
    return failure_predictor.predict(request)


@router.get("/models", response_model=list[ModelInfo])
async def list_models():
    """List all available ML models and their metadata."""
    return [
        duration_predictor.get_info(),
        failure_predictor.get_info(),
    ]


@router.post("/models/retrain")
async def retrain_models():
    """Trigger model retraining with latest data."""
    # TODO: Implement async retraining pipeline
    return {"status": "queued", "message": "Model retraining has been queued"}
