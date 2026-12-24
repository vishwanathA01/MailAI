import re

from ..prompts.writer_prompts import TONE_GUIDE, TONE_SYSTEM
from ..services.llm_service import get_llm

CONTRACTIONS = {
    "can't": "cannot", "won't": "will not", "don't": "do not", "doesn't": "does not", "didn't": "did not", "isn't": "is not",
    "aren't": "are not", "wasn't": "was not", "i'm": "I am", "i've": "I have", "i'll": "I will", "i'd": "I would", "we're": "we are",
    "we'll": "we will", "we've": "we have", "you're": "you are", "you'll": "you will", "it's": "it is", "that's": "that is",
    "let's": "let us", "there's": "there is", "couldn't": "could not", "wouldn't": "would not", "shouldn't": "should not",
}
FILLER = re.compile(r"\b(just|really|very|basically|actually|literally|totally|kind of|sort of|I think that|I wanted to|I was wondering if)\b\s*", re.I)


def _match_case(src: str, repl: str) -> str:
    return repl[0].upper() + repl[1:] if src[:1].isupper() else repl


def _expand_contractions(text: str) -> str:
    pattern = re.compile(r"\b(" + "|".join(re.escape(k) for k in CONTRACTIONS) + r")\b", re.I)
    return pattern.sub(lambda m: _match_case(m.group(0), CONTRACTIONS[m.group(0).lower()]), text)


def heuristic_transform(text: str, tone: str) -> str:
    t = text.strip()
    if tone in ("formal", "professional"):
        t = _expand_contractions(t)
        t = re.sub(r"^(hey|hi)\b", "Hello" if tone == "professional" else "Dear", t, flags=re.I)
        t = re.sub(r"\bthanks\b", "thank you", t, flags=re.I)
        t = re.sub(r"\bASAP\b", "at your earliest convenience", t)
        t = re.sub(r"!+", ".", t) if tone == "formal" else t
        t = re.sub(r"\b(cheers|thx)\b", "Kind regards", t, flags=re.I)
    elif tone == "concise":
        t = FILLER.sub("", t)
        t = re.sub(r"\s{2,}", " ", t)
        sents = re.split(r"(?<=[.!?])\s+", t)
        t = " ".join(sents[: max(2, len(sents) // 2 + 1)])
    elif tone in ("friendly", "casual"):
        t = re.sub(r"^(dear|hello)\b", "Hi", t, flags=re.I)
        t = re.sub(r"\bkind regards\b|\bsincerely\b", "Cheers" if tone == "casual" else "Warmly", t, flags=re.I)
        if not re.search(r"hope (you|this)", t, re.I):
            t = re.sub(r"^(hi[^\n,]*,?)\s*", r"\1\n\nHope you're doing well! ", t, count=1, flags=re.I) if re.match(r"^hi", t, re.I) else f"Hope you're doing well! {t}"
    elif tone == "empathetic":
        if not re.search(r"\bunderstand\b", t, re.I):
            t = f"I completely understand how important this is, and I appreciate your patience. {t}"
    elif tone == "persuasive":
        if not re.search(r"\b(let's|shall we|would you like|next step)\b", t, re.I):
            t = f"{t.rstrip('.')}. Would you be open to a quick call this week to discuss the next step?"
    return t


def transform_tone(text: str, tone: str) -> dict:
    llm = get_llm()
    result = llm.complete_text(TONE_SYSTEM, f"Tone: {tone} ({TONE_GUIDE.get(tone, tone)})\n\nText:\n{text}")
    if result:
        return {"text": result, "tone": tone, "provider": llm.provider}
    return {"text": heuristic_transform(text, tone), "tone": tone, "provider": "heuristic"}
