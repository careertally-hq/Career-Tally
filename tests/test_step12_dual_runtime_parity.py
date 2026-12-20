import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import audit_orchestration_parity as parity  # noqa: E402


class Step12DualRuntimeParityTests(unittest.TestCase):
    def test_static_parity_audit_passes(self) -> None:
        ok, errors, receipt = parity.audit_parity(REPO_ROOT)
        self.assertTrue(ok, f"Orchestration audit failed: {errors}")
        self.assertEqual(len(receipt["nodered_routes"]), 6)

    def test_intake_async_202_and_prefilter_parity(self) -> None:
        valid = {"job_title": "Implementation PM", "company": "Acme Corp", "job_hash": "abc123"}
        nr_code, nr_body = parity.simulate_webhook("nodered", "POST", "/career-tally/intake", valid, REPO_ROOT)
        self.assertEqual(nr_code, 202)
        self.assertEqual(nr_body["lock_key"], "lock:intake:abc123")

        bad = {"company": "Acme Corp"}
        nr_bad, _ = parity.simulate_webhook("nodered", "POST", "/career-tally/intake", bad, REPO_ROOT)
        self.assertEqual(nr_bad, 400)

    def test_submission_check_pipe_prefilter_parity(self) -> None:
        clean = {"artifact_text": "Delivered 18% cycle-time reduction across 4 plants."}
        dirty = {"artifact_text": "Role | Company | Date"}
        self.assertEqual(parity.simulate_webhook("nodered", "POST", "/career-tally/submission-check", clean, REPO_ROOT)[0], 200)
        self.assertEqual(parity.simulate_webhook("nodered", "POST", "/career-tally/submission-check", dirty, REPO_ROOT)[0], 422)

    def test_queue_select_apply_and_feedback_parity(self) -> None:
        cases = [
            ("GET", "/career-tally/queue", {}, 200),
            ("POST", "/career-tally/select-apply", {"application_id": "app-01"}, 202),
            ("POST", "/career-tally/feedback", {"tester_id": "beta-01", "note": "great"}, 200),
        ]
        for method, path, payload, expected in cases:
            nr_code, _ = parity.simulate_webhook("nodered", method, path, payload, REPO_ROOT)
            self.assertEqual(nr_code, expected)


if __name__ == "__main__":
    unittest.main()
