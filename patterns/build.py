"""Generate a portable CCO composer from one YAML file per pattern."""
import argparse
import json
import re
from pathlib import Path

import yaml
from rdflib import Graph

ROOT = Path(__file__).resolve().parent
DEFAULT_OUTPUT = ROOT.parent / "dist/standalone.html"
CURIE = re.compile(r"[A-Za-z]\w*:[A-Za-z0-9_][A-Za-z0-9_-]*")
NUMBER = re.compile(r"[+-]?(?:\d*\.\d+|\d+)(?:[eE][+-]?\d+)?")
STRING = re.compile(r'("(?:[^"\\]|\\.)*")(@[A-Za-z]+(?:-[A-Za-z0-9]+)*|\^\^xsd:\w+)?')
ID = re.compile(r"[A-Za-z][A-Za-z0-9_-]*")
SEARCH = ('<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" '
          'stroke="currentColor" stroke-width="1.9" stroke-linecap="round">'
          '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>')


class UniqueKeys(yaml.SafeLoader):
    def construct_mapping(self, node, deep=False):
        fields = super().construct_mapping(node, deep)
        if len(fields) != len(node.value):
            raise ValueError(f"Duplicate YAML key near line {node.start_mark.line + 1}")
        return fields


def check(valid, message):
    if not valid:
        raise ValueError(message)


def read_yaml(path):
    try:
        result = yaml.load(path.read_text(encoding="utf-8"), Loader=UniqueKeys)
        check(isinstance(result, dict), "Expected YAML fields")
        return result
    except (ValueError, yaml.YAMLError) as exc:
        raise ValueError(f"{path}: {exc}") from exc


def text(x):
    return isinstance(x, str) and bool(x.strip())


def register(terms, definitions, ns, where):
    check(isinstance(definitions, dict), f"{where}: expected term definitions")
    for term, fields in definitions.items():
        check(text(term) and CURIE.fullmatch(term), f"{where}: invalid term {term}")
        prefix = term.split(":")[0]
        check(prefix in ns, f"{where}: unknown prefix {prefix}")
        check(isinstance(fields, list) and len(fields) == 3 and all(map(text, fields)),
              f"{where}: {term} needs [label, source, kind]")
        _, source, kind = fields
        expected = {"cco": "CCO", "bfo": "BFO", "unit": "QUDT"}.get(prefix)
        if ns[prefix].startswith("https://example.org/"):
            expected = "Example"
        check(source == expected if expected else source in ("External", "Example", "QUDT"),
              f"{where}: wrong source for {term}")
        check(kind in ("class", "instance", "relation"), f"{where}: invalid kind for {term}")
        check(term not in terms or fields == terms[term], f"{where}: conflicting definition of {term}")
        terms[term] = fields


def parse_triples(body, terms, prefix):
    check(text(body), "Use triples: | followed by one triple per line")
    triples = []
    for number, raw in enumerate(body.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        loc = f"triple line {number}"
        check(line.endswith(" ."), f"{loc}: end with a space and period")
        fields = line[:-2].split(None, 2)
        check(len(fields) == 3, f"{loc}: expected subject, predicate and object")
        s, p, o = fields
        check(s in terms and terms[s][2] != "relation", f"{loc}: unknown or invalid subject {s}")
        check(p == "a" or (p in terms and terms[p][2] == "relation"),
              f"{loc}: unknown or invalid relation {p}")
        if p == "a":
            check(o in terms and terms[o][2] == "class", f"{loc}: expected a class, found {o}")
        elif o in terms:
            check(terms[o][2] != "relation", f"{loc}: unexpected relation {o}")
        elif m := STRING.fullmatch(o):
            json.loads(m[1])
        else:
            check(NUMBER.fullmatch(o) or o in ("true", "false"), f"{loc}: unknown object or literal {o}")
        triples.append(fields)
    check(triples, "Missing triples")
    source = prefix + "".join(" ".join(t) + " .\n" for t in triples)
    graph = Graph().parse(data=source, format="turtle")
    check(len(graph) == len(triples), "Duplicate or ambiguous triples in the same pattern")
    return triples


def catalog(root=ROOT):
    settings = read_yaml(root / "settings.yml")
    ns = settings["prefixes"]
    header = "".join(f"@prefix {k}: <{v}> .\n" for k, v in ns.items()) + "\n"
    terms = {}
    register(terms, settings["terms"], ns, "settings.yml")
    families = {f["id"]: f for f in settings["families"]}
    check(len(families) == len(settings["families"]), "Duplicate pattern type")
    files = {}
    seen = set()
    for path in sorted((root / "catalog").rglob("*")):
        if path.is_dir() or path.name.startswith("."):
            continue
        rel = path.relative_to(root / "catalog")
        check(len(rel.parts) == 2 and path.suffix in {".yml", ".yaml"} and path.parent.name in families,
              f"{rel}: use catalog/<type>/<ID>.yml with a known type")
        key = path.stem
        check(ID.fullmatch(key) and key.lower() not in seen, f"{rel}: invalid or duplicate pattern ID")
        seen.add(key.lower())
        b = read_yaml(path)
        unknown = set(b) - {"title", "version", "requires", "tags", "terms", "triples"}
        check(not unknown, f"{rel}: unrecognized fields {unknown}")
        check(text(b.get("title")) and text(b.get("version")), f"{rel}: provide a title and version string")
        for field in ("requires", "tags"):
            values = b.setdefault(field, [])
            check(isinstance(values, list) and all(map(text, values)) and len(values) == len(set(values)),
                  f"{rel}: {field} must be a list without duplicates")
        if "terms" in b:
            register(terms, b["terms"], ns, rel)
        files[key] = (path, b)
    for entry in families.values():
        key = entry["start"]
        check(key in files and files[key][0].parent.name == entry["id"],
              f"{entry['id']}: missing or misfiled default {key}")
    done = set()

    def visit(key, trail):
        check(key in files, f"Missing dependency {' -> '.join(trail+[key])}")
        check(key not in trail, f"Dependency cycle {' -> '.join(trail+[key])}")
        if key in done:
            return
        for requirement in files[key][1]["requires"]:
            visit(requirement, trail + [key])
        done.add(key)

    blocks = []
    for key, (path, b) in files.items():
        visit(key, [])
        try:
            ts = parse_triples(b.get("triples"), terms, header)
        except Exception as exc:
            raise ValueError(f"{path.name}: {exc}") from exc
        blocks.append(dict(id=key, family=path.parent.name, triples=ts,
                           **{k: b[k] for k in ("title", "version", "tags", "requires")}))
    order = list(families)
    blocks.sort(key=lambda b: (order.index(b["family"]), b["id"] != families[b["family"]]["start"],
                               [int(s) if s.isdigit() else s for s in re.split(r"(\d+)", b["id"])]))
    data = dict(version=settings["version"], source=settings["source"], prefix=header, namespaces=ns,
                families=list(families.values()), blocks=blocks)
    for i, key in enumerate(["labels", "vocabulary", "kinds"]):
        data[key] = {k: v[i] for k, v in terms.items()}
    data["labels"]["a"] = "is an instance of"
    return data


def render(source, data):
    def read(name):
        return (source / name).read_text(encoding="utf-8")
    # Keep the parser's syntax and release notes out of the public diagram data.
    diagram = {key: data[key] for key in ("families", "namespaces", "labels", "vocabulary", "kinds")}
    diagram["blocks"] = [{key: b[key] for key in ("id", "family", "title", "tags", "requires", "triples")}
                         for b in data["blocks"]]
    replacements = {
        "LICENSE": read("DAGRE-LICENSE.txt"), "SEARCH": SEARCH, "DAGRE": read("dagre.min.js"),
        "APP": read("composer.js") + "\n" + read("ui.js"),
        "DATA": json.dumps(diagram, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c"),
    }
    return re.sub(r"@@([A-Z]+)@@", lambda match: replacements[match[1]], read("layout.html"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    try:
        data = catalog()
        html = render(ROOT / "app", data)
    except (ValueError, KeyError, yaml.YAMLError) as error:
        raise SystemExit(f"Catalog error: {error}")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(html, encoding="utf-8")
    print(f"Built {len(data['blocks'])} patterns in {len(data['families'])} types at {args.out}")
