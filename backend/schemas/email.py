from typing import Optional
from pydantic import BaseModel

class EmailGenerateRequest(BaseModel):
    profile: Optional[dict] = None
    job: Optional[dict] = None
    tone: Optional[str] = "Professional"
    custom_instructions: Optional[str] = ""

class EmailGenerateResponse(BaseModel):
    success: bool = True
    subject: str
    body: str
    gmail_url: str
    mailto_url: Optional[str] = None
    error: Optional[str] = None
