import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import audit_orchestration_parity as parity


class Step12DualRuntimeParityTests(unittest.TestCase):
    def test_static_parity_audit_passes(self) -> None:
        receipt = parity.audit_parity(REPO_ROOT)
        self.assertEqual(receipt["status"], "PASS", receipt["errors"])
        self.assertEqual(receipt["nodered_routes"], receipt["n8n_routes"])

    def test_intake_async_202_and_prefilter_parity(self) -> None:
        valid = {"job_title": "Systems Engineer", "company": "Northstar Synthetic", "job_hash": "syn001"}
        nr_code, nr_body = parity.simulate_webhook("nodered", "POST", "/career-tally/intake", valid, REPO_ROOT)
        n8n_code, n8n_body = parity.simulate_webhook("n8n", "POST", "/career-tally/intake", valid, REPO_ROOT)
        self.assertEqual((nr_code, n8n_code), (202, 202))
        self.assertEqual(nr_body["lock_key"], n8n_body["lock_key"])

        bad = {"job_title": "Systems Engineer"}
        nr_bad, _ = parity.simulate_webhook("nodered", "POST", "/career-tally/intake", bad, REPO_ROOT)
        n8n_bad, _ = parity.simulate_webhook("n8n", "POST", "/career-tally/intake", bad, REPO_ROOT)
        self.assertEqual((nr_bad, n8n_bad), (400, 400))

    def test_submission_check_pipe_prefilter_parity(self) -> None:
        clean = {"artifact_text": "Alex Rivera • Harrisburg, PA"}
        dirty = {"artifact_text": "Alex Rivera | Harrisburg, PA"}
        self.assertEqual(parity.simulate_webhook("nodered", "POST", "/career-tally/submission-check", clean, REPO_ROOT)[0], 200)
        self.assertEqual(parity.simulate_webhook("n8n", "POST", "/career-tally/submission-check", clean, REPO_ROOT)[0], 200)
        self.assertEqual(parity.simulate_webhook("nodered", "POST", "/career-tally/submission-check", dirty, REPO_ROOT)[0], 422)
        self.assertEqual(parity.simulate_webhook("n8n", "POST", "/career-tally/submission-check", dirty, REPO_ROOT)[0], 422)

    def test_queue_select_apply_and_feedback_parity(self) -> None:
        for method, path, payload, expected in [
            ("GET", "/career-tally/queue", {}, 200),
            ("POST", "/career-tally/select-apply", {"application_id": "app-syn-01"}, 202),
            ("POST", "/career-tally/feedback", {"category": "ux", "message": "clean"}, 202),
        ]:
            nr_code, _ = parity.simulate_webhook("nodered", method, path, payload, REPO_ROOT)
            n8n_code, _ = parity.simulate_webhook("n8n", method, path, payload, REPO_ROOT)
            self.assertEqual((nr_code, n8n_code), (expected, expected))


if __name__ == "__main__":
    unittest.main()