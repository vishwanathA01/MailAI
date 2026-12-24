from fastapi import APIRouter

from ...chatbot.conversation_manager import conversations
from ...chatbot.inbox_assistant import answer
from ...schemas.agent_schema import ChatRequest

router = APIRouter(prefix="/chat", tags=["assistant"])


@router.post("")
def chat(req: ChatRequest):
    return answer(req.message, req.context.model_dump(), req.conversation_id, req.user_name)


@router.delete("/{conversation_id}")
def clear(conversation_id: str):
    return {"cleared": conversations.clear(conversation_id)}
