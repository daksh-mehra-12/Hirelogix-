import os
import sys
import uuid
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app

client = TestClient(app)

class TestApplicationsPipeline(unittest.TestCase):

    def register_test_user(self):
        email = f"user_{uuid.uuid4().hex[:8]}@engineer.dev"
        res = client.post("/api/auth/register", json={
            "name": "Pipeline User",
            "email": email,
            "password": "password123",
            "target_role": "Software Engineer"
        })
        return res.json()["access_token"], res.json()["user"]["id"]

    def test_application_lifecycle_and_user_isolation(self):
        # 1. Create two isolated users
        token_a, user_id_a = self.register_test_user()
        token_b, user_id_b = self.register_test_user()

        # 2. User A searches and finds demo jobs
        res_search = client.post("/api/jobs/search", json={"role": "Python", "demo_mode": True})
        jobs = res_search.json()["data"]
        self.assertGreaterEqual(len(jobs), 1)
        job_id = jobs[0]["id"]

        # 3. User A creates application for job_id
        res_app_a = client.post(
            "/api/applications",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"job_id": job_id, "status": "Saved", "notes": "Target for Q1"}
        )
        self.assertEqual(res_app_a.status_code, 200)
        app_a_data = res_app_a.json()
        app_a_id = app_a_data["id"]
        self.assertEqual(app_a_data["status"], "Saved")

        # 4. User B checks their applications (must be empty — User Isolation Verified!)
        res_b_list = client.get(
            "/api/applications",
            headers={"Authorization": f"Bearer {token_b}"}
        )
        self.assertEqual(res_b_list.status_code, 200)
        self.assertEqual(len(res_b_list.json()), 0)

        # 5. User A marks Recruiter Contacted
        res_rec = client.post(
            f"/api/applications/{app_a_id}/recruiter-contacted",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "recruiter_name": "Sarah Maryam",
                "recruiter_email": "sarah.m@hcltech.com",
                "follow_up_in_days": 3
            }
        )
        self.assertEqual(res_rec.status_code, 200)
        rec_data = res_rec.json()
        self.assertEqual(rec_data["status"], "Recruiter Contacted")
        self.assertEqual(rec_data["recruiter_name"], "Sarah Maryam")
        self.assertIsNotNone(rec_data["follow_up_date"])

        # 6. User A logs a follow-up
        res_fu = client.post(
            f"/api/applications/{app_a_id}/follow-up",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "notes": "Sent polite follow-up on LinkedIn.",
                "mark_status": "Follow-up Due"
            }
        )
        self.assertEqual(res_fu.status_code, 200)
        self.assertEqual(res_fu.json()["status"], "Follow-up Due")
        self.assertIn("Sent polite follow-up", res_fu.json()["notes"])

        # 7. User A checks career intelligence summary
        res_summary = client.get(
            "/api/applications/intelligence/summary",
            headers={"Authorization": f"Bearer {token_a}"}
        )
        self.assertEqual(res_summary.status_code, 200)
        sum_data = res_summary.json()
        self.assertIn("resume_health", sum_data)
        self.assertIn("total_applications", sum_data)
        self.assertGreaterEqual(sum_data["recruiter_contacts"], 1)
        self.assertGreaterEqual(len(sum_data["next_best_actions"]), 1)

        # 8. User A advances application to "Interview"
        res_update = client.patch(
            f"/api/applications/{app_a_id}/status",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"status": "Interview"}
        )
        self.assertEqual(res_update.status_code, 200)
        self.assertEqual(res_update.json()["status"], "Interview")

        # 9. User B cannot delete User A's application
        res_del_b = client.delete(
            f"/api/applications/{app_a_id}",
            headers={"Authorization": f"Bearer {token_b}"}
        )
        self.assertEqual(res_del_b.status_code, 404)

        # 10. User A deletes their application
        res_del_a = client.delete(
            f"/api/applications/{app_a_id}",
            headers={"Authorization": f"Bearer {token_a}"}
        )
        self.assertEqual(res_del_a.status_code, 200)

        # 11. User A list is now empty
        res_a_final = client.get(
            "/api/applications",
            headers={"Authorization": f"Bearer {token_a}"}
        )
        self.assertEqual(len(res_a_final.json()), 0)

if __name__ == "__main__":
    unittest.main()
