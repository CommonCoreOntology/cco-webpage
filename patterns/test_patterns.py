from pathlib import Path
import shutil
import tempfile
import unittest

import yaml
from build import ROOT, catalog, render


class PatternTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        shutil.copy(ROOT / "settings.yml", self.root)
        shutil.copytree(ROOT / "catalog", self.root / "catalog")
        self.file = self.root / "catalog/measurement/ReviewExample999.yml"
        self.draft = yaml.safe_load((ROOT / "example.yml").read_text())

    def make(self, **changes):
        self.file.write_text(yaml.safe_dump({**self.draft, **changes}))
        return catalog(self.root)

    def test_one_new_file(self):
        before = catalog(self.root)
        data = self.make()
        self.assertEqual(len(data["blocks"]), len(before["blocks"]) + 1)
        self.assertIn("ReviewExample999", render(ROOT / "app", data))
        self.assertIn("ex:secondResult", data["labels"])

    def test_diagram_output(self):
        html = render(ROOT / "app", catalog(self.root))
        self.assertIn('id="svg"', html)
        self.assertIn('id="dataContents"', html)
        for token in ('id="ttl"', 'data-act="turtle"', 'text/turtle', '@prefix ', '.ttl'):
            self.assertIn(token, html)
        for token in ('id="roleGuide"', 'roleCompare', 'joinArguments', 'data-tab="turtle"', '.rq', 'sparql-query'):
            self.assertNotIn(token, html)

    def test_dangling_reference(self):
        with self.assertRaisesRegex(ValueError, "Missing dependency"):
            self.make(requires=["DOES_NOT_EXIST_999"])

    def test_cycle(self):
        with self.assertRaisesRegex(ValueError, "cycle"):
            self.make(requires=[self.file.stem])

    def test_relation(self):
        with self.assertRaisesRegex(ValueError, "invalid relation"):
            self.make(triples="ex:result cco:Typo ex:structure .")

    def test_term_kinds(self):
        with self.assertRaisesRegex(ValueError, "expected a class"):
            self.make(triples="ex:result a ex:crystal .")

    def test_duplicate(self):
        self.file.with_suffix(".yaml").write_text(yaml.safe_dump(self.draft))
        with self.assertRaisesRegex(ValueError, "duplicate pattern ID"):
            self.make()

    def test_duplicates_in_yaml(self):
        self.file.write_text("title: one\ntitle: two\n")
        with self.assertRaisesRegex(ValueError, "Duplicate YAML key"):
            catalog(self.root)

    def test_bad_literal(self):
        with self.assertRaisesRegex(ValueError, "unknown object or literal"):
            self.make(triples='ex:report m:reportedDecimal "5 .')

    def test_untrusted_text(self):
        data = self.make(title="</script><script>window.bad=true</script>")
        self.assertNotIn("</script><script>window.bad", render(ROOT / "app", data))

    def test_term_conflict(self):
        with self.assertRaisesRegex(ValueError, "conflicting definition"):
            self.make(terms={"ex:structure": ["Another idea", "Example", "instance"]})

    def test_stable_step_numbers(self):
        b = {"title": "Step numbers", "version": "1.0.0"}
        step = {"use": "BE01", "form": "bfo:0000197", "values": ["ex:structure", "ex:crystal"]}
        for number, msg in [(0, "invalid"), (True, "invalid"), (1, "duplicate")]:
            with self.subTest(number=number), self.assertRaisesRegex(ValueError, msg + " step number"):
                self.file.write_text(yaml.safe_dump(dict(b, steps=[step, dict(step, number=number)])))
                catalog(self.root)
