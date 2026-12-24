"""In-memory conversation history with TTL (per service instance)."""

import threading
import time
import uuid
from collections import deque

MAX_TURNS = 12
TTL_SECONDS = 2 * 3600
MAX_CONVERSATIONS = 5000


class ConversationManager:
    def __init__(self) -> None:
        self._store: dict[str, tuple[float, deque]] = {}
        self._lock = threading.Lock()

    def _evict(self) -> None:
        now = time.time()
        for cid in [c for c, (ts, _) in self._store.items() if now - ts > TTL_SECONDS]:
            del self._store[cid]
        while len(self._store) > MAX_CONVERSATIONS:
            del self._store[min(self._store, key=lambda c: self._store[c][0])]

    def get_or_create(self, conversation_id: str | None) -> str:
        with self._lock:
            self._evict()
            if conversation_id and conversation_id in self._store:
                return conversation_id
            cid = conversation_id or uuid.uuid4().hex
            self._store[cid] = (time.time(), deque(maxlen=MAX_TURNS * 2))
            return cid

    def history(self, conversation_id: str) -> list[dict]:
        with self._lock:
            return list(self._store.get(conversation_id, (0, deque()))[1])

    def append(self, conversation_id: str, role: str, content: str) -> None:
        with self._lock:
            ts, turns = self._store.setdefault(conversation_id, (time.time(), deque(maxlen=MAX_TURNS * 2)))
            turns.append({"role": role, "content": content[:4000]})
            self._store[conversation_id] = (time.time(), turns)

    def clear(self, conversation_id: str) -> bool:
        with self._lock:
            return self._store.pop(conversation_id, None) is not None


conversations = ConversationManager()
