from fastapi import APIRouter

from ...agents.classifier_agent import classify_email
from ...lead_intelligence.lead_classifier import analyze_lead
from ...schemas.email_schema import ClassificationResult, EmailRequest

router = APIRouter(tags=["classification"])


@router.post("/classify", response_model=ClassificationResult)
def classify(req: EmailRequest):
    return classify_email(req.email.model_dump())


@router.post("/leads/analyze")
def analyze(req: EmailRequest):
    email = req.email.model_dump()
    return analyze_lead(email, classify_email(email))
