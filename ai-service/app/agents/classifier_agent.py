from ..classification import category_classifier, priority_classifier, sentiment_classifier, spam_detector
from ..prompts.classifier_prompts import CATEGORIES, CLASSIFY_SYSTEM
from ..services.llm_service import get_llm
from ..tools.email_context import email_block
from .base import Agent, require_email

PRIORITIES = ("low", "medium", "high", "urgent")
SENTIMENTS = ("positive", "neutral", "negative")


def heuristic_classify(email: dict) -> dict:
    subject, body, sender = email.get("subject", ""), email.get("body", ""), email.get("sender", "")
    priority, p_conf, reasons = priority_classifier.classify(subject, body, sender)
    sentiment, _ = sentiment_classifier.classify(f"{subject}\n{body}")
    category, c_conf = category_classifier.classify(subject, body, sender)
    is_spam, spam_score, spam_reasons = spam_detector.detect(subject, body, sender)
    if is_spam:
        priority = "low"
    if sentiment == "negative" and priority == "medium" and category in ("support", "billing"):
        priority, reasons = "high", [*reasons, "unhappy customer"]
    return {
        "priority": priority,
        "sentiment": sentiment,
        "category": category,
        "is_spam": is_spam,
        "spam_score": spam_score,
        "confidence": round((p_conf + c_conf) / 2, 2),
        "reasons": reasons + spam_reasons,
        "source": "heuristic",
    }


def classify_email(email: dict, allow_llm: bool = True) -> dict:
    baseline = heuristic_classify(email)
    llm = get_llm()
    if not (allow_llm and llm.available):
        return baseline
    data = llm.complete_json(CLASSIFY_SYSTEM, email_block(email))
    if not data:
        return baseline
    result = dict(baseline)
    if data.get("priority") in PRIORITIES:
        result["priority"] = data["priority"]
    if data.get("sentiment") in SENTIMENTS:
        result["sentiment"] = data["sentiment"]
    if data.get("category") in CATEGORIES:
        result["category"] = data["category"]
    if isinstance(data.get("spam_score"), (int, float)):
        # Keep the deterministic detector as a floor so obvious spam is never missed.
        result["spam_score"] = round(max(baseline["spam_score"], float(data["spam_score"])), 2)
        result["is_spam"] = bool(data.get("is_spam")) or baseline["is_spam"]
    result["confidence"] = float(data.get("confidence", 0.8)) if isinstance(data.get("confidence"), (int, float)) else 0.8
    result["reasons"] = [str(r) for r in data.get("reasons", [])][:5] or baseline["reasons"]
    result["source"] = llm.provider
    return result


class ClassifierAgent(Agent):
    name = "classifier"
    description = "Classifies priority, sentiment, category and spam likelihood."

    def run(self, payload, state=None):
        allow_llm = not (state and state.flags.get("heuristic_only"))
        return classify_email(require_email(payload), allow_llm=allow_llm)
