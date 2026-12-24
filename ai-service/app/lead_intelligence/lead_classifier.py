from ..classification import category_classifier, sentiment_classifier, spam_detector
from ..prompts.classifier_prompts import LEAD_SYSTEM
from ..services.llm_service import get_llm
from ..tools.email_context import email_block
from . import lead_extractor, lead_scorer

LEAD_THRESHOLD = 45


def stage_for(score: int) -> str:
    return "qualified" if score >= 75 else "new"


def analyze_lead(email: dict, classification: dict | None = None, allow_llm: bool = True) -> dict:
    extracted = lead_extractor.extract(email)
    if classification:
        sentiment, is_spam, category = classification.get("sentiment", "neutral"), classification.get("is_spam", False), classification.get("category")
    else:
        sentiment, _ = sentiment_classifier.classify(email.get("body", ""))
        is_spam = spam_detector.detect(email.get("subject", ""), email.get("body", ""), email.get("sender", ""))[0]
        category = category_classifier.classify(email.get("subject", ""), email.get("body", ""), email.get("sender", ""))[0]

    score, signals = lead_scorer.score(email, extracted, sentiment=sentiment, is_spam=is_spam)
    provider = "heuristic"
    llm = get_llm()
    if allow_llm and llm.available and not is_spam:
        data = llm.complete_json(LEAD_SYSTEM, email_block(email))
        if data and isinstance(data.get("score"), (int, float)):
            # Blend the model's judgement with the deterministic signals for stability.
            score = round(0.6 * max(0, min(100, data["score"])) + 0.4 * score)
            signals = list(dict.fromkeys([*map(str, data.get("signals", [])), *signals]))[:8]
            for key in ("company", "phone", "budget", "timeline"):
                if data.get(key) and not extracted.get(key):
                    extracted[key] = str(data[key])
            provider = llm.provider
    is_lead = not is_spam and category not in ("newsletter", "notification") and score >= LEAD_THRESHOLD
    return {"is_lead": is_lead, "score": int(score), "stage": stage_for(score), "signals": signals, "extracted": extracted, "provider": provider}
