from typing import Literal

from pydantic import BaseModel, Field

Tone = Literal["professional", "friendly", "concise", "formal", "empathetic", "persuasive", "casual"]


class EmailAI(BaseModel):
    priority: str | None = None
    sentiment: str | None = None
    category: str | None = None
    is_lead: bool | None = None


class EmailPayload(BaseModel):
    id: str = "adhoc"
    sender: str = ""
    sender_name: str = ""
    to: list[str] = Field(default_factory=list)
    subject: str = ""
    body: str = Field(default="", max_length=60000)
    received_at: str | None = None
    labels: list[str] = Field(default_factory=list)
    ai: EmailAI | None = None
    summary: str | None = None
    is_read: bool | None = None


class EmailRequest(BaseModel):
    email: EmailPayload


class ThreadRequest(BaseModel):
    emails: list[EmailPayload] = Field(min_length=1, max_length=50)


class ReplyRequest(BaseModel):
    email: EmailPayload
    instructions: str = Field(default="", max_length=2000)
    tone: Tone = "professional"
    sender_name: str = ""


class ComposeRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=4000)
    tone: Tone = "professional"
    recipient_name: str | None = None
    sender_name: str = ""


class ToneRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    tone: Tone


class TextRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


class ClassificationResult(BaseModel):
    priority: Literal["low", "medium", "high", "urgent"]
    sentiment: Literal["positive", "neutral", "negative"]
    category: str
    is_spam: bool
    spam_score: float
    confidence: float
    reasons: list[str] = Field(default_factory=list)
    source: str
