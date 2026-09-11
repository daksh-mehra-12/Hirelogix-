from typing import Optional, Dict, Any
from pydantic import BaseModel, Field

class OutreachRequest(BaseModel):
    hr_name: Optional[str] = "Hiring Team"
    hr_role: Optional[str] = "Recruiter"
    hr_email: Optional[str] = ""
    company_name: Optional[str] = "Technology Enterprise"
    job_role: Optional[str] = "Software Engineer"
    job_description: Optional[str] = ""
    purpose: Optional[str] = "Job Application & Networking"
    platform: str = Field(default="LinkedIn", description="'LinkedIn' or 'Email'")
    profile: Optional[dict] = None
    tone: Optional[str] = "Executive & Impact-driven"

class OutreachResponse(BaseModel):
    success: bool = True
    platform: str
    hr_name: str
    hr_role: Optional[str] = "Recruiter"
    hr_email: Optional[str] = ""
    company_name: str
    job_role: str
    linkedin_connection_note: Optional[str] = None
    linkedin_follow_up: Optional[str] = None
    email_subject: Optional[str] = None
    email_body: Optional[str] = None
    gmail_url: Optional[str] = None
    mailto_url: Optional[str] = None
    cover_letter: Optional[str] = None
    error: Optional[str] = None

class CoverLetterRequest(BaseModel):
    company_name: str = Field(..., min_length=1)
    job_role: str = Field(default="Software Engineer")
    hr_name: Optional[str] = "Hiring Team"
    job_description: Optional[str] = ""
    profile: Optional[Dict[str, Any]] = None
    tone: Optional[str] = "Executive & Impact-driven"

class CoverLetterResponse(BaseModel):
    success: bool = True
    company_name: str
    job_role: str
    cover_letter: str
    word_count: int
    error: Optional[str] = None

