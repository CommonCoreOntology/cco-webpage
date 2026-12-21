#!/usr/bin/env python3
"""Build the website term index from a CCO checkout, with no remote imports.

Requires RDFLib 7.6.0. Supply e.g. python extract_terms.py /path/to/src terms.json
Optional --legacy takes the former CCO classes-and-relations/index.html.
"""
import argparse
import html
import json
import re
from collections import Counter
from pathlib import Path

from rdflib import BNode, Graph, OWL, RDF, RDFS, SKOS, URIRef, XSD

CCO = "https://www.commoncoreontologies.org/"
BFO = "http://purl.obolibrary.org/obo/BFO_"
CURATED = URIRef(CCO + "ont00001760")
SI_SYMBOL = URIRef(CCO + "ont00001740")
ACRONYM = URIRef(CCO + "ont00001753")
TYPES = {
    OWL.Class: "Class",
    OWL.ObjectProperty: "Object property",
    OWL.DatatypeProperty: "Data property",
    OWL.AnnotationProperty: "Annotation property",
    OWL.NamedIndividual: "Named individual",
}


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def named_term(s):
    return isinstance(s, URIRef) and str(s).startswith((CCO + "ont", BFO))


def short(s):
    return str(s).rsplit("/", 1)[-1]


def display_text(s):
    return " ".join(str(s).split())


def texts(g, s, predicate):
    return sorted({display_text(t) for t in g.objects(s, predicate)
                   if getattr(t, "language", None) in ("en", None) and display_text(t)})


def modules(src):
    """Resolve cco:is curated in ontology against actual source labels."""
    out = {}
    for path in sorted((src / "cco-modules").glob("*.ttl")):
        if path.name == "AllCoreOntology.ttl":
            continue
        graph = Graph().parse(path, format="turtle")
        ont = graph.value(predicate=RDF.type, object=OWL.Ontology, any=False)
        label = graph.value(ont, RDFS.label, any=False)
        check(ont and label, f"Missing ontology identity or label in {path}")
        check(str(ont) not in out, f"Duplicate ontology identity in {path}")
        out[str(ont)] = (str(label).removesuffix(" Ontology"), graph)
    check(out, "No source ontologies")
    return out


def extract(src):
    merged = Graph().parse(src / "cco-merged/CommonCoreOntologiesMerged.ttl", format="turtle")
    bfo = Graph().parse(src / "cco-imports/bfo-core.ttl", format="turtle")
    sources = modules(src)
    terms = {s for s in merged.subjects() if named_term(s)}
    imported = {s for s in bfo.subjects() if named_term(s)}
    check(imported <= terms, "BFO import contains terms absent from the merged graph")
    check(len(terms) == len({short(s) for s in terms}), "ID collision across namespaces")

    def refs(s, p):
        values = set(merged.objects(s, p))
        if p == OWL.inverseOf:
            values.update(merged.subjects(OWL.inverseOf, s))
        check(all(i in terms for i in values if named_term(i)), f"Dangling {p} for {s}")
        return sorted({short(i) for i in values if i in terms})

    rows = []
    for term in sorted(terms):
        types = set(merged.objects(term, RDF.type)) & TYPES.keys()
        check(len(types) == 1, f"Missing or ambiguous declaration for {term}")
        declaration = next(iter(types))
        names = texts(merged, term, RDFS.label)
        check(len(names) == 1, f"Ambiguous label for {term}")
        name = names[0]
        definitions = texts(merged, term, SKOS.definition)
        check(len(definitions) <= 1, f"Ambiguous definition for {term}")
        modules_for_term = set(str(o) for o in merged.objects(term, CURATED))
        if term in imported:
            module, source = "BFO", bfo
        else:
            check(len(modules_for_term) == 1, f"Missing or ambiguous curator for {term}")
            curated_in = next(iter(modules_for_term))
            check(curated_in in sources, f"Unknown curator for {term}: {curated_in}")
            module, source = sources[curated_in]
        check((term, RDF.type, declaration) in source, f"Undeclared in expected source: {term}")
        check(names == texts(source, term, RDFS.label), f"Label mismatch: {term}")
        check(definitions == texts(source, term, SKOS.definition), f"Definition mismatch: {term}")

        if declaration == OWL.Class:
            hierarchy_predicate = RDFS.subClassOf
        elif declaration == OWL.NamedIndividual:
            hierarchy_predicate = RDF.type
        else:
            hierarchy_predicate = RDFS.subPropertyOf
        row = dict(id=short(term), iri=str(term), name=name, kind=TYPES[declaration],
                   module="BFO" if str(term).startswith(BFO) else module,
                   definition=definitions[0] if definitions else "",
                   parents=refs(term, hierarchy_predicate),
                   alt=sorted(set(texts(merged, term, SKOS.altLabel)) - {name}),
                   deprecated=any(v.toPython() is True for v in merged.objects(term, OWL.deprecated)))
        for field, pred in (("domain", RDFS.domain), ("range", RDFS.range), ("inverse", OWL.inverseOf)):
            named = refs(term, pred)
            if named:
                row[field] = named
            if pred in (RDFS.domain, RDFS.range) and any(
                    isinstance(value, BNode) for value in merged.objects(term, pred)):
                # Keep each anonymous constraint intact. Union members are not separate ranges.
                row.setdefault("complex", []).append(field)
        datatypes = sorted(str(v).replace(str(XSD), "xsd:") for v in merged.objects(term, RDFS.range)
                           if isinstance(v, URIRef) and str(v).startswith(str(XSD)))
        if datatypes:
            row["datatypes"] = datatypes
        for field, pred in (("notes", SKOS.scopeNote), ("examples", SKOS.example),
                            ("preferred", SKOS.prefLabel), ("symbols", SI_SYMBOL), ("acronyms", ACRONYM)):
            strings = texts(merged, term, pred)
            if strings and not (field == "preferred" and strings == [name]):
                row[field] = strings
        if term not in imported and str(term).startswith(BFO):
            row["curatedIn"] = module
            row.setdefault("notes", []).insert(0, f"CCO curates this BFO-namespace class in the {module} Ontology. It is outside the BFO 2020 core file imported here.")
        rows.append(row)
    return sorted(rows, key=lambda row: (row["name"].casefold(), row["id"]))


def migrate(old_html, rows):
    """Preserve exact pre-existing URL fragments. Never match resources by label."""
    raw = old_html.read_text(encoding="utf-8")
    terms_by_id = {r["id"]: r for r in rows}
    aliases, archived, seen = {}, [], set()
    entries = re.findall(r'<div class="term" id="([^"]+)">(.*?)</div>', raw, flags=re.S)
    for key, body in entries:
        slug = re.search(r'<a class="anchor" id="([^"]+)">', body)[1]
        iri = html.unescape(re.search(r'<code><a href="([^"]+)">', body)[1])
        check(slug not in aliases and key not in seen, f"Duplicate historical anchor {slug} or {key}")
        aliases[slug] = key
        seen.add(key)
        if key in terms_by_id:
            check(iri == terms_by_id[key]["iri"], f"Historical ID points to another resource: {key}")
            continue
        header = re.search(r'<h3>(.*?) <small>\((.*?)\)</small>', body)
        definition = re.search(r'<p><b>Definition:</b> (.*?)</p>', body, flags=re.S)
        archived.append(dict(id=key, iri=iri, name=html.unescape(header[1]), kind=header[2].capitalize(),
                             module="Historical", definition=display_text(html.unescape(definition[1])) if definition else "",
                             parents=[], alt=[], deprecated=False))
    check(len(entries) == raw.count('<div class="term"') > 0, "Unrecognized legacy HTML")
    check(not (set(aliases) & (seen | set(terms_by_id))), "Ambiguous historical anchors")
    return dict(sorted(aliases.items())), sorted(archived, key=lambda row: row["id"])


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("src", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--legacy", type=Path, help="Also regenerate legacy.json and historical.json next to the output")
    args = cli.parse_args()
    content = extract(args.src)
    if args.legacy:
        redirects, old = migrate(args.legacy, content)
        write(args.output.with_name("legacy.json"), redirects)
        write(args.output.with_name("historical.json"), old)
        print(f"{len(redirects)} legacy slugs, {len(old)} archived records")
    write(args.output, content)
    print(f"{len(content)} records, {sum(i['deprecated'] for i in content)} deprecated")
    print("Active:", dict(sorted(Counter(i["module"] for i in content if not i["deprecated"]).items())))
