from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, func, Integer
from sqlalchemy.orm import relationship
from backend.database import Base

class UserPreferences(Base):
    __tablename__ = "user_preferences"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    
    target_role = Column(String(255), default="Python Developer")
    location = Column(String(255), default="India")
    preferred_sites = Column(Text, default="[\"linkedin\", \"indeed\", \"glassdoor\", \"google\"]")
    demo_mode = Column(Boolean, default=False)
    
    # User Experience & Appearance Preferences
    theme = Column(String(32), default="dark")
    accent_color = Column(String(32), default="coral")
    sound_enabled = Column(Boolean, default=True)
    particles_3d = Column(Boolean, default=True)
    min_match_score = Column(Integer, default=60)
    default_batch_count = Column(Integer, default=10)
    work_modes = Column(Text, default="{\"remote\": true, \"hybrid\": true, \"onsite\": false}")
    ai_tone = Column(String(64), default="Executive & Impact-driven")
    analysis_depth = Column(String(32), default="Balanced")

    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="preferences")
