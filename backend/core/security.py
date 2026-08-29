from datetime import datetime, timedelta, timezone
from typing import Optional
import bcrypt
from jose import JWTError, jwt
from core.config import settings

# Note: we call bcrypt directly rather than through passlib.
# passlib 1.7.4 (unmaintained since 2020) reads bcrypt.__about__.__version__
# to detect the installed bcrypt version — that attribute was REMOVED in
# bcrypt 4.1+. pip install "passlib[bcrypt]" today pulls in a current bcrypt
# release, which makes every passlib hash/verify call raise a confusing
# ValueError. Calling bcrypt directly avoids the broken compatibility shim
# entirely and needs one less dependency.

def hash_password(password: str) -> str:
    """Converts plain text to a secure bcrypt hash. Cannot be reversed."""
    # bcrypt has a hard 72-byte input limit — truncate defensively so an
    # unusually long password can't crash this with a raw ValueError
    pw_bytes = password.encode("utf-8")[:72]
    hashed = bcrypt.hashpw(pw_bytes, bcrypt.gensalt())
    return hashed.decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    """Checks plain text against bcrypt hash. Returns True/False."""
    pw_bytes = plain.encode("utf-8")[:72]
    return bcrypt.checkpw(pw_bytes, hashed.encode("utf-8"))

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a signed JWT token containing user ID and email."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def decode_access_token(token: str) -> Optional[dict]:
    """Decodes JWT. Returns payload dict or None if expired/invalid."""
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None