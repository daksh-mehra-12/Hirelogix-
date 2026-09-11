from sqlalchemy import Column, String, Text, Integer, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from backend.database import Base

class ResumeProfile(Base):
    __tablename__ = "resume_profiles"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    
    name = Column(String(255), default="")
    email = Column(String(255), default="")
    phone = Column(String(64), default="")
    location = Column(String(255), default="")
    target_salary = Column(String(255), default="")
    total_experience_years = Column(Integer, default=2)
    
    # JSON encoded string fields
    target_roles = Column(Text, default="[\"Python Developer\"]")
    skills = Column(Text, default="[\"Python\", \"SQL\", \"Git\", \"REST APIs\"]")
    education = Column(Text, default="[\"B.Tech Computer Science & Engineering\"]")
    
    summary = Column(Text, default="")
    raw_text = Column(Text, default="")
    
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="resume_profile")
