from typing import Optional, List, Dict
from pydantic import BaseModel, Field

class DimensionDetail(BaseModel):
    score: int = Field(..., ge=0, le=100)
    matched: List[str] = []
    missing: List[str] = []
    explanation: str = ""
    recommendation: str = ""

class WhyYouCategory(BaseModel):
    strong_matches: List[str] = []
    partial_matches: List[str] = []
    skill_gaps: List[str] = []

class ApplicationStrategy(BaseModel):
    recommendation_level: str = "APPLY_NOW" # 'APPLY_NOW' | 'APPLY_AFTER_IMPROVEMENTS' | 'LOW_PRIORITY'
    recommendation_title: str = "Apply Now"
    action_steps: List[str] = []
    application_readiness: int = 80 # 0-100
    readiness_breakdown: Dict[str, int] = {}

class NextBestAction(BaseModel):
    action_type: str = "FIND_RECRUITER" # 'FIND_RECRUITER' | 'OPTIMIZE_RESUME' | 'PREPARE_OUTREACH' | 'FOLLOW_UP' | 'DIRECT_APPLY'
    title: str = "Find & Connect with Recruiter"
    description: str = "Your technical alignment is strong. Reach out to a hiring team member before applying."
    button_text: str = "Find Recruiter"

class OutreachReadiness(BaseModel):
    candidate_profile_ready: bool = True
    resume_analyzed: bool = True
    job_identified: bool = True
    recruiter_identified: bool = False
    jd_analyzed: bool = True
    is_ready: bool = False

class MatchRequest(BaseModel):
    profile: Optional[dict] = None
    job: Optional[dict] = None
    application_status: Optional[str] = None

class MatchResponse(BaseModel):
    match_score: int
    grade: str
    matching_skills: List[str]
    missing_skills: List[str]
    recommendation: str
    ai_explanation: str
    breakdown: Optional[dict] = None
    dimensions: Optional[Dict[str, DimensionDetail]] = None
    why_you: Optional[WhyYouCategory] = None
    your_advantage: Optional[str] = ""
    biggest_gap: Optional[str] = ""
    biggest_gap_improvement: Optional[str] = ""
    application_strategy: Optional[ApplicationStrategy] = None
    next_best_action: Optional[NextBestAction] = None
    outreach_readiness: Optional[OutreachReadiness] = None
