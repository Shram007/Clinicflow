"""One shared OpenAI client, created on first use so the app starts without a key."""
import os
from functools import lru_cache

from openai import OpenAI


def has_api_key() -> bool:
    return bool(os.getenv("OPENAI_API_KEY", "").strip())


@lru_cache(maxsize=1)
def get_client() -> OpenAI:
    return OpenAI()
