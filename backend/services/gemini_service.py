import re
import json
import logging
from typing import Optional, Dict, Any
from backend.config import settings

logger = logging.getLogger(__name__)

GEMINI_MODELS = [
    "gemini-1.5-flash",
    "gemini-2.0-flash",
    "gemini-1.5-pro"
]

class GeminiService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or settings.GEMINI_API_KEY
        self._client = None
        self._model = None
        self._init_client()

    def _init_client(self):
        if not self.api_key or self.api_key.strip() in (
            "your_gemini_api_key_here", "your_api_key", "demo", "placeholder", ""
        ):
            logger.info("No valid GEMINI_API_KEY configured. Running in offline/deterministic mode.")
            return

        try:
            import warnings
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                import google.generativeai as genai
                genai.configure(api_key=self.api_key)
                for m_name in GEMINI_MODELS:
                    try:
                        self._model = genai.GenerativeModel(m_name)
                        logger.info(f"Gemini client initialized with model: {m_name}")
                        break
                    except Exception:
                        continue
        except Exception as e:
            logger.warning(f"Could not configure Gemini client: {e}")

    @property
    def is_available(self) -> bool:
        if not self.api_key or self.api_key.strip() in (
            "your_gemini_api_key_here", "your_api_key", "demo", "placeholder", ""
        ):
            return False
        return self._model is not None

    def generate_json(self, prompt: str, timeout_seconds: int = 15) -> Optional[Dict[str, Any]]:
        if not self.is_available:
            return None

        try:
            response = self._model.generate_content(
                prompt,
                generation_config={"temperature": 0.2, "top_p": 0.95}
            )
            if not response or not response.text:
                return None

            raw_text = response.text
            clean_json = re.sub(r"```(?:json)?", "", raw_text).replace("```", "").strip()
            
            # Find first { and last }
            first_brace = clean_json.find("{")
            last_brace = clean_json.rfind("}")
            if first_brace != -1 and last_brace != -1:
                clean_json = clean_json[first_brace:last_brace+1]

            return json.loads(clean_json)
        except Exception as e:
            err_str = str(e)
            if "429" in err_str or "quota" in err_str.lower():
                logger.warning("Gemini API rate limit / free-tier quota reached. Seamlessly utilizing deterministic offline heuristics.")
            else:
                logger.warning(f"Gemini JSON generation failed: {e}")
            return None

    def generate_text(self, prompt: str) -> Optional[str]:
        if not self.is_available:
            return None

        try:
            response = self._model.generate_content(prompt)
            if response and response.text:
                return response.text.strip()
        except Exception as e:
            err_str = str(e)
            if "429" in err_str or "quota" in err_str.lower():
                logger.warning("Gemini API rate limit / free-tier quota reached. Seamlessly utilizing deterministic offline heuristics.")
            else:
                logger.warning(f"Gemini text generation failed: {e}")
        return None

# Singleton instance
gemini_service = GeminiService()
