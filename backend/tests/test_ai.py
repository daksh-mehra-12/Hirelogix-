import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.services.email_service import generate_cold_outreach_email

client = TestClient(app)

class TestAIService(unittest.TestCase):

    def test_email_generation_structure(self):
        profile = {
            "name": "Alex Rivera",
            "email": "alex.rivera@engineer.dev",
            "skills": ["React", "Python", "FastAPI", "PostgreSQL"]
        }
        job = {
            "title": "Senior AI Systems Engineer",
            "company": "Anthropic",
            "location": "Remote"
        }
        email_res = generate_cold_outreach_email(profile, job, tone="Confident")
        self.assertTrue(email_res["success"])
        self.assertIn("Senior AI Systems Engineer", email_res["subject"])
        self.assertIn("Alex Rivera", email_res["body"])
        self.assertIn("mailto:", email_res["mailto_url"])
        self.assertIn("mail.google.com", email_res["gmail_url"])

    def test_email_endpoint(self):
        res = client.post("/api/email/generate", json={
            "profile": {"name": "Candidate", "skills": ["Python", "SQL"]},
            "job": {"title": "Software Engineer", "company": "Stripe"},
            "tone": "Professional"
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("subject", data)
        self.assertIn("body", data)

    def test_match_endpoint(self):
        res = client.post("/api/match", json={
            "profile": {"skills": ["Python", "Docker", "SQL"], "target_roles": ["Python Developer"]},
            "job": {"title": "Python Developer", "description": "Need Python, Docker, SQL skills."}
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["match_score"], 70)
        self.assertIn("Python", data["matching_skills"])

if __name__ == "__main__":
    unittest.main()
