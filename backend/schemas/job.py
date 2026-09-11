from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict

class JobSearchRequest(BaseModel):
    role: str = Field(default="Software Engineer", min_length=1)
    location: str = Field(default="India")
    count: int = Field(default=10, ge=1, le=50)
    sites: Optional[List[str]] = ["linkedin", "indeed", "glassdoor", "google"]
    is_remote: Optional[bool] = False
    demo_mode: Optional[bool] = False

class JobBase(BaseModel):
    title: str
    company: str
    location: str
    description: Optional[str] = ""
    salary: Optional[str] = "Not Specified"
    employment_type: Optional[str] = "Full-Time"
    site: Optional[str] = "Aggregator"
    job_url: Optional[str] = ""
    canonical_url: Optional[str] = ""
    is_remote: Optional[bool] = False

class JobOut(JobBase):
    id: str
    skills: Optional[List[str]] = []
    match_score: Optional[int] = 0
    matching_skills: Optional[List[str]] = []
    missing_skills: Optional[List[str]] = []
    saved: Optional[bool] = False
    applied: Optional[bool] = False
    status: Optional[str] = "Saved"
    scraped_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class JobSearchResponse(BaseModel):
    success: bool
    data: List[JobOut] = []
    total: int = 0
    source: str = "live"  # "live" | "demo" | "cache"
    message: Optional[str] = None
    error: Optional[dict] = None
