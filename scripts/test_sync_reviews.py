"""Exercise the public review feed without a network connection."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

if __package__:
    from . import sync_reviews as sync
else:
    import sync_reviews as sync

FORM = {"type": "file", "path": sync.FORM}


def issue(number, *labels):
    return {"number": number, "title": "[Review] Example 1.0 / CCO 3.0",
            "state": "open", "assignees": [], "updated_at": "2026-12-22T12:05:10Z",
            "labels": [{"name": s} for s in ("external-review", *labels)],
            "user": {"login": "submitter"}, "body": "Never republish the issue body."}


def failure(code):
    return HTTPError("https://api.github.com/", code, "test", {}, None)


class ReviewFeed(unittest.TestCase):
    def test_pagination_duplicates_and_exclusions(self):
        first = [issue(i) for i in range(100, 0, -1)]
        other = [issue(1), dict(issue(101), state="closed"), dict(issue(102), labels=[]),
                 dict(issue(103), pull_request={}), issue(104)]
        with patch.object(sync, "_get", side_effect=[first, other, FORM]) as get:
            data = sync.fetch_snapshot()
        self.assertEqual([i["number"] for i in data["reviews"]], [104] + list(range(100, 0, -1)))
        self.assertIn("state=open&labels=external-review&per_page=100&page=2", get.call_args_list[1].args[0])
        self.assertEqual(get.call_args.args[0], "contents/" + sync.FORM + "?ref=develop")
        self.assertTrue(data["form_available"])

    def test_one_known_status_or_unconfirmed(self):
        for status in ("submitted", "in-progress", "changes-requested", "ready-for-decision"):
            self.assertEqual(sync._row(issue(1, "other", "review:" + status))["status"], status)
        for labels in ([], ["review:approved"], ["review:submitted", "review:in-progress"],
                       ["review:in-progress", "review:unknown"]):
            self.assertEqual(sync._row(issue(1, *labels))["status"], "unconfirmed")

    def test_only_public_review_fields(self):
        entry = dict(issue(7, "review:submitted"),
                     title=" [Review]  Example\u202e 1.0\n / CCO 3.0  ",
                     assignees=[{"login": "Zed"}, {"login": "alice"}, {"login": "alice"}])
        self.assertEqual(sync._row(entry), {
            "number": 7, "title": "Example 1.0 / CCO 3.0", "status": "submitted",
            "reviewers": ["alice", "Zed"], "updated": "2026-12-22"})
        self.assertEqual(sync._row(issue(3))["reviewers"], [])

    def test_missing_form_and_empty_queue(self):
        with TemporaryDirectory() as temp, patch.object(sync, "_get", side_effect=[[], failure(404)]):
            target = Path(temp) / "reviews.json"
            self.assertIsNone(sync.load_snapshot(target))
            sync.sync(target)
            data = sync.load_snapshot(target)
            self.assertFalse(data["form_available"])
            self.assertEqual(data["reviews"], [])

    def test_fetch_errors_leave_previous_snapshot_intact(self):
        with TemporaryDirectory() as temp:
            target = Path(temp) / "reviews.json"
            target.write_text("last good snapshot")
            repeated = [issue(i) for i in range(1, 101)]
            for calls in ([failure(404)], [failure(403)], [[], failure(503)], [repeated, repeated],
                          [{"message": "limit"}], [[issue(1)], {"path": "wrong", "type": "file"}],
                          [[issue(i) for i in range(1, 101)], failure(502)]):
                with patch.object(sync, "_get", side_effect=calls):
                    with self.assertRaises((HTTPError, ValueError)):
                        sync.sync(target)
                self.assertEqual(target.read_text(), "last good snapshot")

    def test_reject_invalid_or_extra_fields(self):
        with TemporaryDirectory() as temp:
            target = Path(temp) / "reviews.json"
            row = sync._row(issue(1))
            for update in ({"number": True}, {"status": "approved"}, {"reviewers": ["../../foo"]},
                           {"updated": "2026-13-01"}, {"body": "private"}, {"title": "A\nB"}):
                target.write_text(json.dumps({"checked_at": "2026-12-22T12:34:00Z",
                                              "form_available": True, "reviews": [dict(row, **update)]}))
                with self.assertRaises(ValueError):
                    sync.load_snapshot(target)


if __name__ == "__main__":
    unittest.main()
