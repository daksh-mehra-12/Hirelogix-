from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict

class ResumeParseTextRequest(BaseModel):
    text: str = Field(..., min_length=10)

class ResumeProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    target_salary: Optional[str] = None
    total_experience_years: Optional[int] = None
    target_role: Optional[str] = None
    target_roles: Optional[List[str]] = None
    skills: Optional[List[str]] = None
    education: Optional[List[str]] = None
    summary: Optional[str] = None

class ResumeProfileOut(BaseModel):
    name: str
    email: str
    phone: str
    location: Optional[str] = ""
    target_salary: Optional[str] = ""
    total_experience_years: int
    target_roles: List[str]
    target_role: Optional[str] = None
    skills: List[str]
    education: List[str]
    summary: str

    model_config = ConfigDict(from_attributes=True)

class ResumeParseResponse(BaseModel):
    success: bool
    data: Optional[dict] = None
    error: Optional[str] = None
    message: Optional[str] = None
