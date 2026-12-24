import hmac

from fastapi import Header, HTTPException, status

from ..config.logging import get_logger
from ..config.settings import get_settings

log = get_logger("auth")
_warned = False


async def verify_internal_secret(x_internal_secret: str | None = Header(default=None)) -> None:
    """Only the MailPilot backend may call this service; it authenticates with a shared secret."""
    global _warned
    settings = get_settings()
    expected = settings.internal_service_secret
    if not expected or expected == "replace_me":
        if settings.is_production:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "INTERNAL_SERVICE_SECRET is not configured")
        if not _warned:
            log.warning("INTERNAL_SERVICE_SECRET not set: accepting unauthenticated requests (development only)")
            _warned = True
        return
    if not x_internal_secret or not hmac.compare_digest(x_internal_secret, expected):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid internal service credentials")
