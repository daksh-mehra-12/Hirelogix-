from typing import Optional, List, Dict
from pydantic import BaseModel, Field

class ATSAnalyzeRequest(BaseModel):
    resume_text: str = Field(..., min_length=15)
    jd_text: Optional[str] = None

class ATSAnalyzeResponse(BaseModel):
    success: bool = True
    overall_score: int
    score_title: str = "ATS Compatibility Score"
    breakdown: Dict[str, int]
    high_priority_issues: List[str] = []
    medium_priority_issues: List[str] = []
    positive_points: List[str] = []
    recommendations: List[str] = []
    actionable_replacements: List[Dict[str, str]] = []
    summary_replacement: Optional[str] = None
    skills_replacement: Optional[str] = None
    extracted_skills: List[str] = []
    jd_matched_keywords: List[str] = []
    jd_missing_keywords: List[str] = []
    action_verb_count: int = 0
    weak_phrases_detected: List[str] = []
    error: Optional[str] = None
