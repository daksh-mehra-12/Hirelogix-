from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class HolographicScanRequest(BaseModel):
    resume_text: str = Field(..., min_length=15)
    jd_text: Optional[str] = None

class HolographicScanResponse(BaseModel):
    success: bool = True
    candidate_profile: Dict[str, Any]
    primary_domain: str
    detected_entities: List[str] = []
    resume_health: Dict[str, Any] = {}
    score_breakdown: Dict[str, Any] = {}
    biggest_problems: List[Dict[str, Any]] = []
    technical_stack: Dict[str, Any]
    soft_skills: List[str] = []
    career_dna_radar: Dict[str, Any]
    ats_audit: Dict[str, Any]
    recruiter_view: Dict[str, Any]
    jd_match: Optional[Dict[str, Any]] = None
    gap_analysis: Optional[Dict[str, Any]] = None
    fix_these_first: List[Dict[str, Any]] = []
    before_after_improvements: List[Dict[str, Any]] = []
    optimized_draft: Optional[str] = None
    telemetry_checklist: List[Dict[str, str]] = []
    error: Optional[str] = None
