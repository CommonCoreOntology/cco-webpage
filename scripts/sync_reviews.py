"""Fetch the external review queue before a site build. No network on import."""
import argparse
from datetime import date, datetime, timezone
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

API = "https://api.github.com/repos/CommonCoreOntology/CommonCoreOntologies/"
FORM = ".github/ISSUE_TEMPLATE/external-extension-review.yml"
SNAPSHOT = Path(__file__).resolve().parents[1] / ".review-snapshot.json"
STAGES = {"submitted", "in-progress", "changes-requested", "ready-for-decision"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None  # Never forward credentials to a different destination.


def _get(endpoint):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "cco-webpage"}
    if os.environ.get("GH_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GH_TOKEN"]
    request = Request(API + endpoint, headers=headers)
    with build_opener(NoRedirect()).open(request, timeout=25) as response:
        return json.load(response)


def _plain(text):
    # Titles are untrusted plain text. The HTML template must escape them.
    return " ".join("".join(c if c.isprintable() else " " for c in text).split())


def _row(issue):
    if not isinstance(issue, dict):
        raise ValueError("Malformed GitHub issue")
    if "pull_request" in issue or issue["state"] == "closed":
        return None
    if issue["state"] != "open" or not isinstance(issue["labels"], list):
        raise ValueError("Invalid state or labels in GitHub response")
    labels = {label["name"].lower() for label in issue["labels"]}
    if "external-review" not in labels:
        return None
    stages = {s[7:] for s in labels if s.startswith("review:")}
    stage = next(iter(stages)) if len(stages) == 1 and stages <= STAGES else "unconfirmed"
    title = re.sub(r"^\[review\]\s*", "", _plain(issue["title"]), flags=re.I)
    return {
        "number": issue["number"],
        "title": title or f"Submission #{issue['number']}",
        "status": stage,
        "reviewers": sorted({user["login"] for user in issue["assignees"]}, key=str.lower),
        "updated": issue["updated_at"][:10],
    }


def _validate(data):
    if set(data) != {"checked_at", "form_available", "reviews"} or type(data["form_available"]) is not bool:
        raise ValueError("Invalid review snapshot metadata")
    stamp = datetime.strptime(data["checked_at"], "%Y-%m-%dT%H:%M:%SZ")
    if stamp.isoformat() + "Z" != data["checked_at"] or not isinstance(data["reviews"], list):
        raise ValueError("Invalid review snapshot")
    seen = set()
    for row in data["reviews"]:
        if set(row) != {"number", "title", "status", "reviewers", "updated"}:
            raise ValueError("Invalid review fields")
        number = row["number"]
        if type(number) is not int or number < 1 or number in seen:
            raise ValueError("Invalid or duplicate issue number")
        seen.add(number)
        if (row["status"] not in STAGES | {"unconfirmed"}
                or not isinstance(row["title"], str) or not row["title"] or _plain(row["title"]) != row["title"]
                or date.fromisoformat(row["updated"]).isoformat() != row["updated"]
                or not isinstance(row["reviewers"], list)
                or not all(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*(?:\[bot\])?", login)
                           for login in row["reviewers"])):
            raise ValueError(f"Invalid review data for issue #{number}")
    return data


def load_snapshot(path=SNAPSHOT):
    """Return None for a local build with no snapshot. Reject a corrupt snapshot."""
    try:
        text = Path(path).read_text(encoding="utf-8")
    except FileNotFoundError:
        return None
    try:
        return _validate(json.loads(text))
    except (TypeError, KeyError, AttributeError) as exc:
        raise ValueError("Malformed review snapshot") from exc


def fetch_snapshot():
    rows = {}
    page = 1
    previous_page = None
    while True:
        batch = _get(f"issues?state=open&labels=external-review&per_page=100&page={page}")
        if not isinstance(batch, list) or len(batch) > 100:
            raise ValueError("Expected a GitHub issues page")
        if len(batch) == 100 and batch == previous_page:
            raise ValueError("Repeated GitHub issue page")
        for issue in batch:
            row = _row(issue)
            if row:
                rows.setdefault(row["number"], row)
        if len(batch) < 100:
            break
        previous_page = batch
        page += 1
    try:
        form = _get(f"contents/{FORM}?ref=develop")
    except HTTPError as exc:
        if exc.code != 404:
            raise
        available = False
    else:
        if form["path"] != FORM or form["type"] != "file":
            raise ValueError("Unexpected GitHub form response")
        available = True
    return _validate({
        "checked_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "form_available": available,
        "reviews": sorted(rows.values(), key=lambda row: -row["number"]),
    })


def sync(path):
    data = fetch_snapshot()
    with NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        stage = Path(temp.name)
    try:
        stage.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        stage.replace(path)
    finally:
        stage.unlink(missing_ok=True)
    print(f"{len(data['reviews'])} open external reviews at {data['checked_at']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=SNAPSHOT)
    try:
        sync(parser.parse_args().output)
    except (OSError, HTTPException, ValueError, KeyError, TypeError, AttributeError) as exc:
        raise SystemExit(f"Review sync failed. No snapshot replaced. {exc}") from None
