import os
import sys
import unittest

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.services.matcher import calculate_match_pipeline, extract_tech_keywords_from_text

class TestMatchingEngine(unittest.TestCase):

    def test_extract_tech_keywords(self):
        text = "We require strong Python, FastAPI, Docker, and PostgreSQL experience with AWS knowledge."
        keywords = extract_tech_keywords_from_text(text)
        self.assertIn("Python", keywords)
        self.assertIn("FastAPI", keywords)
        self.assertIn("Docker", keywords)
        self.assertIn("PostgreSQL", keywords)
        self.assertIn("AWS", keywords)

    def test_high_skill_match_calculation(self):
        profile = {
            "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Git"],
            "target_roles": ["Senior Python Developer"],
            "location": "Bangalore, India",
            "total_experience_years": 4
        }
        job = {
            "title": "Senior Python Developer",
            "company": "Tech Corp",
            "location": "Bangalore, India",
            "description": "Looking for a Senior Python Developer skilled in Python, FastAPI, Docker, and PostgreSQL with AWS knowledge.",
            "is_remote": False
        }
        res = calculate_match_pipeline(profile, job)
        self.assertGreaterEqual(res["match_score"], 78)
        self.assertEqual(res["grade"], "Strong Match")
        self.assertIn("Python", res["matching_skills"])
        self.assertIn("dimensions", res)
        self.assertIn("skills", res["dimensions"])
        self.assertIn("experience", res["dimensions"])
        self.assertIn("why_you", res)
        self.assertIn("Python", res["why_you"]["strong_matches"])
        self.assertTrue(len(res["your_advantage"]) > 10)
        self.assertIn("application_strategy", res)
        self.assertEqual(res["application_strategy"]["recommendation_level"], "APPLY_NOW")
        self.assertGreaterEqual(res["application_strategy"]["application_readiness"], 70)
        self.assertEqual(res["next_best_action"]["action_type"], "FIND_RECRUITER")

    def test_low_skill_match_calculation(self):
        profile = {
            "skills": ["HTML", "CSS"],
            "target_roles": ["Junior Designer"],
            "location": "Remote",
            "total_experience_years": 0
        }
        job = {
            "title": "Principal Distributed Systems Architect",
            "company": "Cloud Infra",
            "location": "San Francisco, USA",
            "description": "Need deep Golang, Rust, Kubernetes, Kafka, and distributed consensus algorithms experience.",
            "is_remote": False
        }
        res = calculate_match_pipeline(profile, job)
        self.assertLessEqual(res["match_score"], 60)
        self.assertIn("Kubernetes", res["missing_skills"])
        self.assertIn("Kubernetes", res["why_you"]["skill_gaps"])
        self.assertEqual(res["application_strategy"]["recommendation_level"], "LOW_PRIORITY")
        self.assertEqual(res["next_best_action"]["action_type"], "OPTIMIZE_RESUME")

    def test_next_best_action_for_applied_job(self):
        profile = {
            "skills": ["Python", "FastAPI"],
            "target_roles": ["Python Developer"],
            "total_experience_years": 2
        }
        job = {
            "title": "Python Developer",
            "company": "FastTech",
            "description": "Python Developer needed with FastAPI."
        }
        res = calculate_match_pipeline(profile, job, application_status="Applied")
        self.assertEqual(res["next_best_action"]["action_type"], "FOLLOW_UP")
        self.assertEqual(res["next_best_action"]["button_text"], "Prepare Follow-up")

if __name__ == "__main__":
    unittest.main()
