import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.services.ats_analyzer import analyze_resume_ats

client = TestClient(app)

class TestATSResumeAnalyzer(unittest.TestCase):

    def test_valid_resume_ats_analysis(self):
        sample_resume = """
        Alex Rivera
        alex.rivera@engineer.dev | +91 98765 43210
        Bangalore, India

        Professional Summary:
        Experienced Full Stack Engineer with 4+ years architecting scalable cloud services and React web applications.

        Technical Skills:
        Python, FastAPI, React, TypeScript, Docker, PostgreSQL, REST APIs, Git

        Professional Experience:
        Senior Software Engineer - Tech Innovators (2022 - Present)
        - Architected and deployed microservices handling 25,000 requests per second with 99.9% uptime.
        - Optimized PostgreSQL database queries, reducing average latency by 35%.
        - Spearheaded migration to Docker containerization across 12 distributed services.

        Education:
        B.Tech in Computer Science & Engineering (2020)
        """
        report = analyze_resume_ats(sample_resume)
        self.assertGreaterEqual(report["overall_score"], 70)
        self.assertIn("parseability", report["breakdown"])
        self.assertIn("structure", report["breakdown"])
        self.assertIn("impact", report["breakdown"])
        self.assertGreaterEqual(report["action_verb_count"], 3)
        self.assertGreaterEqual(len(report["recommendations"]), 1)

    def test_invalid_resume_raises_error(self):
        with self.assertRaises(ValueError):
            analyze_resume_ats("   ")

    def test_ats_endpoint(self):
        res = client.post("/api/ats/analyze", json={
            "resume_text": "Jane Candidate\njane@tech.dev\n\nSkills:\nPython, Docker, SQL\n\nExperience:\nBuilt REST APIs in Python."
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertGreater(data["overall_score"], 0)

if __name__ == "__main__":
    unittest.main()
