"""In-memory semantic + keyword ranking over documents supplied by the caller."""

from typing import Callable, TypeVar

from .embedding_service import cosine, embed_texts, tokenize

T = TypeVar("T")


def rank(query: str, documents: list[T], text_of: Callable[[T], str], top_k: int = 5, min_score: float = 0.05) -> list[tuple[float, T]]:
    if not documents or not query.strip():
        return []
    texts = [text_of(d) for d in documents]
    # Hashed embeddings keep ranking cheap and deterministic; keyword overlap boosts exact matches.
    vectors = embed_texts([query, *texts], prefer_llm=False)
    q_vec, doc_vecs = vectors[0], vectors[1:]
    q_tokens = set(tokenize(query))
    scored = []
    for doc, text, vec in zip(documents, texts, doc_vecs):
        overlap = len(q_tokens & set(tokenize(text))) / (len(q_tokens) or 1)
        score = 0.6 * cosine(q_vec, vec) + 0.4 * overlap
        if score >= min_score:
            scored.append((round(score, 4), doc))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return scored[:top_k]
