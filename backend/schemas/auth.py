from typing import Optional, List, Union, Dict, Any
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    target_role: Optional[str] = "Software Engineer"
    location: Optional[str] = "India"
    phone: Optional[str] = ""
    skills: Optional[List[str]] = []
    total_experience_years: Optional[int] = 0

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    name: str
    email: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    profile: Optional[dict] = None

class TokenData(BaseModel):
    user_id: Optional[str] = None
    email: Optional[str] = None

class UserPreferencesUpdate(BaseModel):
    theme: Optional[str] = None
    accent_color: Optional[str] = None
    sound_enabled: Optional[bool] = None
    particles_3d: Optional[bool] = None
    min_match_score: Optional[int] = None
    default_batch_count: Optional[int] = None
    work_modes: Optional[Union[Dict[str, Any], str]] = None
    ai_tone: Optional[str] = None
    analysis_depth: Optional[str] = None
    target_role: Optional[str] = None
    location: Optional[str] = None
