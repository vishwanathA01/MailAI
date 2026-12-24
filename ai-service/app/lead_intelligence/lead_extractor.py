import re

FREEMAIL = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "yandex.com", "mail.com"}
PHONE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}")
MONEY = re.compile(r"(\$|usd\s?|eur\s?|€|£)\d[\d,.]*\s?(k|m|million|thousand)?\b", re.I)
BUDGET_PHRASE = re.compile(r"\bbudget (?:of|is|around|about|is around|is about)\s+([^.,;\n]{2,30}?)(?=\s+(?:and|but|so)\b|[.,;\n]|$)", re.I)
TIMELINE = re.compile(r"\b(this|next) (week|month|quarter)\b|\bby (q[1-4]|end of (the )?(month|quarter|year)|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b|\bwithin \d+ (days|weeks|months)\b", re.I)
COMPANY_IN_TEXT = re.compile(r"\b(?:at|from|with|of)\s+([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,3}\s+(?:Inc|LLC|Ltd|GmbH|Corp|Co|Group|Labs|Technologies|Solutions))\b")
SIGNATURE_COMPANY = re.compile(r"^\s*(?:CEO|CTO|CFO|COO|VP [A-Za-z]+|Head of [A-Za-z]+|Director[\w ]*|Founder|Co-founder|[\w ]*Manager)\s*(?:,|at|@|\|)\s*([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,3})\s*$", re.M)
TITLE = re.compile(r"\b(CEO|CTO|CFO|COO|VP [A-Z][a-z]+|Head of [A-Z][a-z]+|Director of [A-Z][a-z]+|Founder|Co-founder|Manager)\b")


def company_from_domain(sender: str) -> str:
    domain = sender.rsplit("@", 1)[-1].lower() if "@" in sender else ""
    if not domain or domain in FREEMAIL:
        return ""
    name = domain.split(".")[-2] if domain.count(".") >= 1 else domain
    return name.replace("-", " ").title()


def extract(email: dict) -> dict:
    body = email.get("body", "")
    sender = email.get("sender", "")
    company_match = SIGNATURE_COMPANY.search(body) or COMPANY_IN_TEXT.search(body)
    phone = PHONE.search(body)
    money = MONEY.search(body)
    budget_phrase = BUDGET_PHRASE.search(body)
    timeline = TIMELINE.search(body)
    title = TITLE.search(body)
    return {
        "name": email.get("sender_name") or sender.split("@")[0].replace(".", " ").title(),
        "email": sender,
        "company": company_match.group(1) if company_match else company_from_domain(sender),
        "phone": phone.group(0).strip() if phone and len(re.sub(r"\D", "", phone.group(0))) >= 9 else "",
        "budget": money.group(0).strip() if money else (budget_phrase.group(1).strip() if budget_phrase else ""),
        "timeline": timeline.group(0) if timeline else "",
        "title": title.group(0) if title else "",
        "business_domain": bool(company_from_domain(sender)),
    }
