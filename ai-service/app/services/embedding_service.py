"""Text embeddings: OpenAI when configured, otherwise a deterministic hashed bag-of-words."""

import hashlib
import math
import re

from .llm_service import get_llm

DIM = 384
_TOKEN = re.compile(r"[a-z0-9@.]{2,}")
STOPWORDS = frozenset(
    "the a an and or but if of to in on for with at by from is are was were be been it this that these those you your we our i me my "
    "please thanks thank regards hi hello dear can could would should will just about as so do does did have has had not no yes".split()
)


def tokenize(text: str) -> list[str]:
    return [t for t in _TOKEN.findall((text or "").lower()) if t not in STOPWORDS]


def hashed_embedding(text: str, dim: int = DIM) -> list[float]:
    vec = [0.0] * dim
    tokens = tokenize(text)
    for token in tokens:
        h = int(hashlib.md5(token.encode()).hexdigest(), 16)
        vec[h % dim] += 1.0 if (h >> 8) % 2 else -1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def embed_texts(texts: list[str], prefer_llm: bool = True) -> list[list[float]]:
    if prefer_llm:
        vectors = get_llm().embed(texts)
        if vectors:
            return vectors
    return [hashed_embedding(t) for t in texts]


def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (na * nb)
