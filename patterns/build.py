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


class UniqueKeys(getattr(yaml, "CSafeLoader", yaml.SafeLoader)):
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



def legacy_steps(body, terms, header, templates):
    """Support the site's existing one-file contribution format."""
    triples = parse_triples(body, terms, header)
    types = [[s, o] for s, p, o in triples if p == "a"]
    result = []
    for subject, predicate, target in triples:
        if predicate == "a":
            continue
        candidates = [(code, form) for code, t in templates.items()
                      for form, f in t["forms"].items() if f["properties"] == [predicate]
                      and not code.startswith("LG0") and t["kind"] in ("one", "either")]
        check(len(candidates) == 1, f"Use an explicit step for {predicate}")
        code, form = candidates[0]
        result.append(dict(use=code, form=form, values=[subject, target], types=types))
        types = []
    return result


def compile_step(key, entry, terms, templates):
    check(isinstance(entry, dict) and set(entry) <= {"use", "form", "values", "types", "number"},
          f"{key}: unknown step fields")
    code, form = entry.get("use"), entry.get("form")
    check(code in templates and form in templates[code]["forms"], f"{key}: unknown subpattern or form")
    props = templates[code]["forms"][form]["properties"]
    values, types = entry.get("values"), entry.get("types", [])
    check(isinstance(values, list) and all(map(text, values)), f"{key}: expected values")
    check(len(values) == len(props)+1 if props else code == "LG01" and len(values) >= 2,
          f"{key}: wrong number of values")
    for instance, category in types:
        check(instance in terms and terms[instance][2] == "instance" and category in terms
              and terms[category][2] == "class", f"{key}: invalid type assertion")
    for i, value in enumerate(values):
        expected = "instance"
        if code in ("LG02", "LG04") or (i == 0 and code == "LG06") or (i == 1 and code == "LG03"):
            expected = "class"
        if value in terms:
            check(terms[value][2] == expected, f"{key}: expected {expected} for {value}")
        else:
            check(i > 0 and expected == "instance" and code != "LG01" and
                  (STRING.fullmatch(value) or NUMBER.fullmatch(value) or value in ("true", "false")),
                  f"{key}: invalid value {value}")
    # Retain a flat view of direct triples for the website's consistency checks.
    # Restrictions and collections are assembled only by the expression renderer.
    direct = [[a, "a", b] for a, b in types]
    if props and code not in {"LG03", "LG04", "LG06"}:
        for i, p in enumerate(props):
            source = values[i] if templates[code]["kind"] == "chain" else values[0]
            direct.append([source, p, values[i+1]])
    return dict(origin=key, code=code, form=form, properties=props, values=values, types=types), direct


def catalog(root=ROOT):
    def load(name):
        path = root / name
        return json.loads((path if path.exists() else ROOT / name).read_text(encoding="utf-8"))

    templates = load("subpatterns.json")
    for code, template in templates.items():
        template.update(id=code, usage={})
        template["forms"] = {k: dict(properties=v) for k, v in template["forms"].items()}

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
        unknown = set(b) - {"title", "version", "requires", "tags", "terms", "triples", "steps",
                            "overview", "note", "notes", "guide", "question", "proposal"}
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


    for code, template in templates.items():
        for form in template["forms"].values():
            for p in form["properties"]:
                check(p in terms and terms[p][2] == "relation", f"{code}: invalid property {p}")
    for key in files:
        visit(key, [])
    blocks, examples, steps = [], {}, {}
    extra = dict(examples={}, steps={}, labels={}, kinds={}, vocabulary={}, guides={}, questions={})
    notes = {}
    order = sorted(files, key=lambda k: (k in ("G19", "G20"), re.sub(r"\d+", lambda m: m[0].zfill(10), k)))
    for key in order:
        path, b = files[key]
        check(("steps" in b) != ("triples" in b), f"{key}: use steps or triples")
        entries = b.get("steps") if "steps" in b else legacy_steps(b["triples"], terms, header, templates)
        check(isinstance(entries, list) and entries, f"{key}: expected at least one step")
        local, triples = [], []
        for i, entry in enumerate(entries, 1):
            # Saved partial graphs encode the step number. When retiring a step,
            # never reuse its number for a different assertion.
            number = entry.get("number", i) if isinstance(entry, dict) else i
            check(type(number) is int and number > 0, f"{key}: invalid step number")
            name = f"{key}.{number}"
            check(name not in steps, f"{key}: duplicate step number {number}")
            steps[name], direct = compile_step(key, entry, terms, templates)
            local.append(name)
            triples.extend(direct)
        base = dict(id=key, family=path.parent.name, **{k: b[k] for k in ("title", "tags", "requires")})
        blocks.append(dict(**base, triples=triples, version=b["version"]))
        example = dict(**base, note=b.get("note", ""), proposal=b.get("proposal", []), local=local)
        if "overview" in b:
            example["overview"] = dict(title=b["title"], **b["overview"])
        for item in ("guide", "question"):
            if item in b:
                extra[item+"s"][key] = b[item]
        if "notes" in b:
            notes[key] = b["notes"]
        examples[key] = example

    def expand(key):
        example = examples[key]
        if "expanded" not in example:
            inherited = [step for dep in example["requires"] for step in expand(dep)]
            example["expanded"] = list(dict.fromkeys(inherited + example["local"]))
        return example["expanded"]

    for key, e in examples.items():
        expanded = expand(key)
        if "overview" in e:
            check(set(e["overview"]["steps"]) <= set(expanded), f"{key}: unknown overview step")
        codes = [steps[j]["code"] for j in expanded]
        e["templates"] = list(dict.fromkeys(codes))
        for code in e["templates"]:
            templates[code]["usage"][key] = codes.count(code)
        e["next"] = [i for i, other in examples.items() if key in other["requires"]]
    vocab = dict(notes=notes)
    for i, field in enumerate(("labels", "vocabulary", "kinds")):
        vocab[field] = {k: v[i] for k, v in terms.items()}
    vocab["labels"]["a"] = "type"
    c = dict(examples=examples, steps=steps, templates=templates, namespaces=ns,
             families={k: f["title"] for k, f in families.items()})
    editor = dict(catalog=c, terms=vocab, supplements=extra, salt=load("salt.json"), profiles=load("profiles.json"))
    return dict(blocks=blocks, version=settings["version"], source=settings["source"], namespaces=ns,
                families=list(families.values()), composer=editor, **vocab)


def stylesheet(source):
    return "\n".join((source / name).read_text(encoding="utf-8") for name in ("base.css", "controls.css"))


def render(source, data):
    """Render the editor fragment inside the native site or a portable copy."""
    def read(name):
        return (source / name).read_text(encoding="utf-8")

    files = ("composer.js", "graph.js", "workspace.js", "roles.js", "board.js", "ui.js")
    payload = json.dumps(data["composer"], ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    return "\n".join((
        read("layout.html"),
        '<script type="application/json" id="catalog">' + payload + '</script>',
        '<script type="text/plain" id="portableCSS">' + stylesheet(source) + '</script>',
        '<script>/*\n' + read("DAGRE-LICENSE.txt") + '*/\n' + read("dagre.min.js") + '\n</script>',
        '<script>\n' + "\n".join(map(read, files)) + '\n</script>'))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    try:
        data = catalog()
        html = ('<!doctype html><html lang="en"><meta charset="utf-8">'
                '<meta name="viewport" content="width=device-width, initial-scale=1">'
                '<title>CCO · Design patterns</title><style>' + stylesheet(ROOT/"app") +
                '</style><body class="fieldwork"><div class="composer">' +
                render(ROOT/"app", data) + '</div></body></html>')
    except (ValueError, KeyError, yaml.YAMLError) as error:
        raise SystemExit(f"Catalog error: {error}")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(html, encoding="utf-8")
    print(f"Built {len(data['blocks'])} patterns in {len(data['families'])} types at {args.out}")
