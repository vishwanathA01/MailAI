from ..tools.email_search import search


def retrieve(message: str, emails: list[dict], top_k: int = 6) -> list[dict]:
    """Most relevant context emails for the question; falls back to the most recent ones."""
    ranked = search(emails, message, top_k=top_k)
    return ranked or emails[:top_k]
