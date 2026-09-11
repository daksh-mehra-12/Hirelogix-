from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, ConfigDict
from backend.schemas.job import JobOut

class ApplicationCreate(BaseModel):
    job_id: str
    status: Optional[str] = "Saved"
    notes: Optional[str] = ""
    next_action: Optional[str] = ""
    next_action_date: Optional[datetime] = None
    recruiter_name: Optional[str] = ""
    recruiter_email: Optional[str] = ""
    recruiter_contacted_at: Optional[datetime] = None
    follow_up_date: Optional[datetime] = None

class ApplicationUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    next_action: Optional[str] = None
    next_action_date: Optional[datetime] = None
    applied_at: Optional[datetime] = None
    recruiter_name: Optional[str] = None
    recruiter_email: Optional[str] = None
    recruiter_contacted_at: Optional[datetime] = None
    follow_up_date: Optional[datetime] = None

class RecruiterContactedRequest(BaseModel):
    recruiter_name: Optional[str] = ""
    recruiter_email: Optional[str] = ""
    follow_up_in_days: Optional[int] = 3

class FollowUpLogRequest(BaseModel):
    notes: Optional[str] = ""
    next_follow_up_in_days: Optional[int] = None
    mark_status: Optional[str] = None

class ApplicationOut(BaseModel):
    id: str
    user_id: str
    job_id: str
    status: str
    notes: Optional[str] = ""
    next_action: Optional[str] = ""
    next_action_date: Optional[datetime] = None
    applied_at: Optional[datetime] = None
    recruiter_name: Optional[str] = ""
    recruiter_email: Optional[str] = ""
    recruiter_contacted_at: Optional[datetime] = None
    follow_up_date: Optional[datetime] = None
    is_follow_up_due: Optional[bool] = False
    created_at: datetime
    updated_at: datetime
    job: Optional[JobOut] = None

    model_config = ConfigDict(from_attributes=True)

class CareerIntelligenceSummary(BaseModel):
    resume_health: Optional[int] = None
    average_jd_match: Optional[int] = None
    total_applications: int
    interviews: int
    recruiter_contacts: int
    follow_ups_due: int
    next_best_actions: List[Dict[str, Any]] = []
