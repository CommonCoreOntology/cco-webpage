"""Exercise the actual JavaScript editor with the website's compiled data."""
import json
import shutil
import subprocess
import unittest

from build import ROOT, catalog


class SequentialTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = catalog()["composer"]

    def test_anonymous_class_and_roles(self):
        c = self.data["catalog"]
        steps = {k: c["steps"][k] for k in c["examples"]["U1"]["expanded"]}
        hero = [s for s in steps.values() if s["values"][0] == "ur:Hero"]
        self.assertCountEqual(
            [(s["properties"][0], s["values"][1]) for s in hero],
            [("rdfs:subClassOf", "cco:ont00001262"), ("bfo:0000196", "ur:SuperStrength"),
             ("bfo:0000196", "ur:Flight"), ("cco:ont00001917", "ur:Comic"),
             ("bfo:0000171", "ur:earth")])
        self.assertTrue(any(s["code"] == "LG03" and s["values"] == ["ur:heroText", "ur:Hero"]
                            for s in steps.values()))
        for key in ["G1", "P1", "G2", "G19", "G20"]:
            self.assertIn(key, self.data["catalog"]["examples"])

    def test_salt_and_catalog_use_same_forms(self):
        c = self.data["catalog"]
        for step in self.data["salt"]["steps"].values():
            form = c["templates"][step["code"]]["forms"][step["form"]]
            self.assertEqual(form["properties"], step["properties"])
        for key, template in c["templates"].items():
            expected = {k: sum(c["steps"][i]["code"] == key for i in item["expanded"])
                        for k, item in c["examples"].items() if key in item["templates"]}
            self.assertEqual(expected, template["usage"])

    @unittest.skipUnless(shutil.which("node"), "Node.js required for interactive checks")
    def test_editor(self):
        subprocess.run(["node", str(ROOT / "check_composer.js")], check=True,
                       input=json.dumps(self.data).encode("utf-8"))
