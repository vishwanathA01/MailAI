from fastapi import APIRouter

from ...email_generation.email_writer import compose_email
from ...email_generation.grammar_corrector import correct_grammar
from ...email_generation.reply_generator import generate_reply
from ...email_generation.tone_transformer import transform_tone
from ...schemas.email_schema import ComposeRequest, ReplyRequest, TextRequest, ToneRequest

router = APIRouter(prefix="/write", tags=["writing"])


@router.post("/reply")
def reply(req: ReplyRequest):
    return generate_reply(req.email.model_dump(), req.instructions, req.tone, req.sender_name)


@router.post("/compose")
def compose(req: ComposeRequest):
    return compose_email(req.prompt, req.tone, req.recipient_name, req.sender_name)


@router.post("/tone")
def tone(req: ToneRequest):
    return transform_tone(req.text, req.tone)


@router.post("/grammar")
def grammar(req: TextRequest):
    return correct_grammar(req.text)
