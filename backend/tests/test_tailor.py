import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.services.jd_analyzer import extract_jd_requirements
from backend.services.resume_tailor import tailor_resume_to_jd

client = TestClient(app)

class TestResumeTailoring(unittest.TestCase):

    def test_jd_requirement_extraction(self):
        sample_jd = """
        Senior Python & Cloud Engineer at Stripe
        Requirements:
        - 3+ years of experience with Python, FastAPI, Docker, and PostgreSQL.
        - Experience designing distributed systems and REST APIs.
        - Bachelor's degree in Computer Science or equivalent.
        """
        reqs = extract_jd_requirements(sample_jd)
        self.assertIn("Python", reqs["required_skills"])
        self.assertIn("FastAPI", reqs["required_skills"])
        self.assertIn("Docker", reqs["required_skills"])
        self.assertGreaterEqual(reqs["experience_years"], 1)

    def test_resume_vs_jd_tailoring(self):
        resume = """
        Alex Rivera
        Skills: Python, FastAPI, PostgreSQL, Git
        Experience: Developed backend APIs using Python and PostgreSQL.
        """
        jd = """
        Looking for a Senior Python Developer with Docker, Kubernetes, Python, and FastAPI skills.
        """
        tailor_res = tailor_resume_to_jd(resume, jd)
        self.assertIn("Python", tailor_res["already_present_keywords"])
        self.assertIn("Docker", tailor_res["missing_jd_keywords"])
        self.assertIn("summary", tailor_res["section_recommendations"])
        self.assertIn("skills", tailor_res["section_recommendations"])
        self.assertGreaterEqual(tailor_res["overall_match"], 40)

    def test_tailor_endpoint(self):
        res = client.post("/api/tailor/analyze", json={
            "resume_text": "Alex Rivera\nSkills: Python, SQL, REST APIs\nExperience: Built scalable data processing scripts.",
            "jd_text": "Software Engineer job requiring Python, SQL, Docker, and AWS experience."
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("already_present_keywords", data)
        self.assertIn("missing_jd_keywords", data)

if __name__ == "__main__":
    unittest.main()
