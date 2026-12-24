import re

from ..prompts.writer_prompts import GRAMMAR_SYSTEM
from ..services.llm_service import get_llm

MISSPELLINGS = {
    "teh": "the", "recieve": "receive", "recieved": "received", "definately": "definitely", "seperate": "separate", "occured": "occurred",
    "untill": "until", "wich": "which", "alot": "a lot", "thier": "their", "becuase": "because", "beleive": "believe", "adress": "address",
    "accomodate": "accommodate", "acheive": "achieve", "calender": "calendar", "concensus": "consensus", "existance": "existence",
    "goverment": "government", "independant": "independent", "occassion": "occasion", "persue": "pursue", "recomend": "recommend",
    "tommorow": "tomorrow", "tomorow": "tomorrow", "wierd": "weird", "neccessary": "necessary", "succesful": "successful", "truely": "truly",
    "begining": "beginning", "buisness": "business", "comming": "coming", "freind": "friend", "garantee": "guarantee", "im": "I'm",
    "dont": "don't", "doesnt": "doesn't", "cant": "can't", "wont": "won't", "didnt": "didn't", "isnt": "isn't", "thats": "that's",
}


def heuristic_correct(text: str) -> dict:
    corrections: list[dict] = []

    def fix_word(m: re.Match) -> str:
        word = m.group(0)
        repl = MISSPELLINGS.get(word.lower())
        if not repl:
            return word
        repl = repl[0].upper() + repl[1:] if word[0].isupper() else repl
        corrections.append({"original": word, "corrected": repl})
        return repl

    out = re.sub(r"\b[A-Za-z]+\b", fix_word, text)
    before = out
    out = re.sub(r"\b(\w+)\s+\1\b", lambda m: m.group(1) if m.group(1).lower() not in ("that", "had") else m.group(0), out, flags=re.I)
    if out != before:
        corrections.append({"original": "repeated word", "corrected": "removed duplicate"})
    out = re.sub(r"(?<![A-Za-z'])i(?![A-Za-z'])", "I", out)
    out = re.sub(r"\s+([,.!?;:])", r"\1", out)
    out = re.sub(r"([,.!?;:])(?=[A-Za-z])", r"\1 ", out)
    out = re.sub(r"[ \t]{2,}", " ", out)
    out = re.sub(r"(^|[.!?]\s+|\n)([a-z])", lambda m: m.group(1) + m.group(2).upper(), out)
    if out and out.strip()[-1:].isalnum() and len(out.split()) > 3:
        out = out.rstrip() + "."
    if out != text and not corrections:
        corrections.append({"original": "punctuation/capitalization", "corrected": "normalized"})
    return {"text": out, "corrections": corrections}


def correct_grammar(text: str) -> dict:
    llm = get_llm()
    data = llm.complete_json(GRAMMAR_SYSTEM, text, max_tokens=1500)
    if data and isinstance(data.get("text"), str):
        return {"text": data["text"], "corrections": data.get("corrections", [])[:30], "provider": llm.provider}
    return {**heuristic_correct(text), "provider": "heuristic"}
