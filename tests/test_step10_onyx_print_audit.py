import json
import tempfile
import unittest
from pathlib import Path

import sys
REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import pdf_print_audit as audit


class Step10OnyxPrintAuditTests(unittest.TestCase):
    def test_synthetic_resume_passes(self) -> None:
        errors = audit.audit_onyx_resume_json(REPO_ROOT / "fixtures/synthetic/onyx_resume_synthetic.json")
        self.assertEqual(errors, [])

    def test_synthetic_cover_letter_passes(self) -> None:
        errors = audit.audit_cover_letter(REPO_ROOT / "fixtures/synthetic/cover_letter_synthetic.md")
        self.assertEqual(errors, [])

    def test_pipe_character_fails_audit(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            bad_cl = Path(td) / "bad_cl.md"
            bad_cl.write_text("Alex Rivera | Harrisburg, PA\n\nClean body.", encoding="utf-8")
            errors = audit.audit_cover_letter(bad_cl)
            self.assertTrue(any("pipe character" in e for e in errors), errors)

    def test_oversized_cover_letter_fails_one_page_bound(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            long_cl = Path(td) / "long_cl.md"
            long_cl.write_text(" ".join(["word"] * 450), encoding="utf-8")
            errors = audit.audit_cover_letter(long_cl)
            self.assertTrue(any("strict 1-page limit" in e for e in errors), errors)

    def test_placeholder_token_fails_audit(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            bad_resume = Path(td) / "bad_resume.json"
            data = json.loads((REPO_ROOT / "fixtures/synthetic/onyx_resume_synthetic.json").read_text(encoding="utf-8"))
            data["basics"]["summary"] = "Experienced engineer [TBD]"
            bad_resume.write_text(json.dumps(data), encoding="utf-8")
            errors = audit.audit_onyx_resume_json(bad_resume)
            self.assertTrue(any("placeholder token" in e for e in errors), errors)


if __name__ == "__main__":
    unittest.main()