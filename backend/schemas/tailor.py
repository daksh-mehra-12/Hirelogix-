from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class ResumeTailorRequest(BaseModel):
    resume_text: str = Field(..., min_length=15)
    jd_text: str = Field(..., min_length=15)
    profile: Optional[Dict[str, Any]] = None
    tone: Optional[str] = "Executive & Impact-driven"
    depth: Optional[str] = "Balanced"

class ResumeTailorResponse(BaseModel):
    success: bool = True
    overall_match: int
    role_title: str
    match_breakdown: Dict[str, int]
    already_present_keywords: List[str] = []
    missing_jd_keywords: List[str] = []
    section_recommendations: Dict[str, Any] = {}
    priority_changes: List[Dict[str, Any]] = []
    ats_audit: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
