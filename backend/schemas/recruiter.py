from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict

class RecruiterContactOut(BaseModel):
    name: str
    role: str
    company: str
    email: Optional[str] = None
    linkedin_url: Optional[str] = None
    company_domain: Optional[str] = None
    location: Optional[str] = "India"
    is_channel: Optional[bool] = False
    source: Optional[str] = "Public Professional Directory"
    source_url: Optional[str] = ""
    relevance: Optional[str] = "High"  # "High", "Medium", "Standard"
    verified: Optional[bool] = True
    verified_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class RecruiterDiscoveryRequest(BaseModel):
    company: str = Field(..., min_length=1, description="Company name to discover recruiters for")
    job_title: Optional[str] = Field(default="Software Engineer", description="Target job title to rank recruiter relevance")
    job_description: Optional[str] = Field(default="", description="Optional JD text to fine-tune technical role alignment")
    location: Optional[str] = Field(default="India", description="Target location")
    force_refresh: Optional[bool] = Field(default=False, description="Whether to bypass cache and re-query public directories")

class RecruiterDiscoveryResponse(BaseModel):
    success: bool = True
    company: str
    contacts: List[RecruiterContactOut] = []
    total: int = 0
    source: str = "live_discovery"  # "cache" | "live_discovery" | "fallback"
    message: Optional[str] = None
    error: Optional[str] = None
