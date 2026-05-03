"""Clerk JWT authentication dependency for FastAPI."""
from functools import lru_cache
from fastapi import HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from jwt import PyJWKClient
from app.config import settings
import structlog

logger = structlog.get_logger()
security = HTTPBearer(auto_error=False)


@lru_cache(maxsize=1)
def _get_jwks_client() -> PyJWKClient:
    return PyJWKClient(settings.clerk_jwks_url)


async def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(security)) -> str:
    """
    Verify Clerk JWT signature/claims and return the user id.
    """
    # Allow mock user in development when mock mode is enabled
    if settings.use_mock_data:
        return "user_mock_0001"
    if credentials is None:
        raise HTTPException(status_code=401, detail="Missing authorization header")
    token = credentials.credentials
    if not token:
        raise HTTPException(status_code=401, detail="Missing token")

    try:
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        decode_kwargs = {
            "algorithms": ["RS256"],
            "issuer": settings.clerk_issuer or None,
            "leeway": settings.clerk_jwt_leeway_seconds,
            "options": {
                "verify_signature": True,
                "verify_exp": True,
                "verify_nbf": True,
                "verify_iat": True,
                "verify_iss": bool(settings.clerk_issuer),
                "verify_aud": bool(settings.clerk_audience),
            },
        }
        if settings.clerk_audience:
            decode_kwargs["audience"] = settings.clerk_audience

        decoded = jwt.decode(token, signing_key.key, **decode_kwargs)
        user_id = decoded.get("sub")
        if not user_id:
            logger.error("Token missing user subject")
            raise HTTPException(status_code=401, detail="Invalid token structure")
        return user_id
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError as exc:
        logger.error("Invalid Clerk token", error=str(exc))
        raise HTTPException(status_code=401, detail="Invalid token")
    except Exception as exc:
        logger.error("Token verification failed", error=str(exc))
        raise HTTPException(status_code=401, detail="Authentication unavailable")
