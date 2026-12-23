"""Rebuild the complete static site from reviewed local content. No network fetches."""
from pathlib import Path
import hashlib, json, re, shutil, os, datetime
from collections import Counter
from urllib.parse import quote
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup
from patterns.build import stylesheet, catalog, render, ROOT
from scripts.sync_reviews import load_snapshot
from scripts.bundle_pages import context as bundle_context

HERE = Path(__file__).resolve().parent
os.chdir(HERE)
out = Path("dist")
if out.exists():
    shutil.rmtree(out)
out.mkdir()
shutil.copytree("assets", out/"assets")
shutil.copytree("docs/assets",out/"assets",dirs_exist_ok=True)
for notice in Path("content").glob("*LICENSE*.txt"):
    shutil.copyfile(notice,out/"assets"/notice.name)

def read(key, default=None):
    path=Path("content")/(key+".json")
    return json.loads(path.read_text()) if path.exists() else default

icons=read("icons")
pages=read("pages")
rel=read("releases")
bundles=bundle_context(rel)
if not bundles["bundle_preview"]:
    pages["downloads"][1]="Download CCO 3.0 Core, search available bundles or open an earlier release."
refs={d["key"]:d for d in rel["documents"]}
if len(refs)!=len(rel["documents"]):
    raise ValueError("Duplicate key in reference documents")
terms=read("terms")
vocab=read("vocabulary")
if (vocab["release"] != rel["releases"][0]["version"] or
    vocab["source"] != rel["releases"][0].get("mergedSource") or
    vocab["index_sha256"] != hashlib.sha256(Path("content/terms.json").read_bytes()).hexdigest()):
    raise ValueError("The vocabulary index and downloads must come from the same release. See docs/vocabulary.md.")
community=read("community",{})
users=read("users",[])
extensions=read("extensions",[])
projects={e["key"]:e for e in extensions}
snapshot=load_snapshot()
reviews=snapshot["reviews"] if snapshot else []
stages={
    "submitted": ("Submitted", "CCO assigns a reviewer"),
    "in-progress": ("In progress", "Reviewer checks the submission"),
    "changes-requested": ("Changes requested", "Submitter responds"),
    "ready-for-decision": ("Ready for decision", "CCO considers the recommendation"),
    "unconfirmed": ("Status unconfirmed", "Check the issue for details"),
}
history=[e for e in extensions if e["status"]=="Historical candidate"]
for e in history:
    e["status_label"]=e["status"]
project_groups=read("extension-groups")
for group in project_groups:
    group["records"]=sorted((e for e in extensions if e["status"]==group["status"]), key=lambda e:e["name"].casefold())
    group["count"]=len(reviews) if group["id"]=="candidates" else len(group["records"])
    for project in group["records"]:
        project["status_label"] = group["status"]
if any(u["project"] not in projects for u in users):
    raise ValueError("Every use case must link to a directory project")
mods=read("modules")
counts=Counter(t["module"] for t in terms if not t["deprecated"] and t["module"]!="BFO")
canonical="https://commoncoreontology.github.io/cco-webpage/"
repo="https://github.com/CommonCoreOntology/CommonCoreOntologies"
env=Environment(loader=FileSystemLoader("templates"), autoescape=select_autoescape(["html"]),trim_blocks=True,lstrip_blocks=True)
def icon(name, size=20):
    return Markup(f'<svg class="ic" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">{icons[name]}</svg>')
def date(value):
    try:
        d=datetime.date.fromisoformat(value)
        return f"{d:%B} {d.day}, {d.year}"
    except (TypeError,ValueError):return value
def compact(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(",",":")).replace("<",r"\u003c")
def dataset(name,obj):
    (out/"assets"/(name+".js")).write_text(f'window.CCO_{name.upper()}={compact(obj)};\n')

from field_cases import cases, build_cases
index=build_cases(terms)
stories=read("module-stories")
if set(stories) != {c["key"] for c in cases}:
    raise ValueError("Each featured example needs its own module story.")
for key,story in stories.items():
    story["rows"]=read(story["steps"])
    if Counter(line[0] for line in story["rows"]) != Counter(m[0] for m in mods):
        raise ValueError(f"{key} must show each published ontology module exactly once.")
    for module,term_key,_,phrase,_ in story["rows"]:
        term=index.get(term_key)
        if not term or term["module"]!=module or term["deprecated"] or not phrase.strip():
            raise ValueError(f"Choose a linked, active term in {module} for {key}.")
featured_extensions=[("Health","bbo"),("Climate","cso"),("Manufacturing","igcv-mao"),
                     ("Intelligence","jio"),("Linguistics","linguistics"),("Materials science","mds-onto")]
if any(projects[key]["status"] != "Community extension" for _,key in featured_extensions):
    raise ValueError("Homepage directory links must point to community extensions.")
for case in cases:
    key=case['key']
    if pages[key][:2] != [case['title'],case['short']]:
        raise ValueError(f'Sync case text in content/pages.json for {key}.')
    if case['project'] not in projects or case['tutorial'] not in pages:
        raise ValueError(f'Unknown project or lesson for {key}.')
patterns=catalog()
dataset("terms",terms)
dataset("history",dict(aliases=read("legacy"),archive=read("historical")))
navigation=[
    ("Explore",["ontology-map","downloads","classes-and-relations","design-patterns","extensions","standards","conformance"]),
    ("Learn",["get-started","learn","faq","useful-links","publications"]),
    ("Community",["community","about","board","users","office-hours","working-groups","news"])]
nav_group={route:heading for heading,routes in navigation for route in routes}
nav_group["extension-policy"]="Explore"
menu_labels={"downloads":"CCO bundles"}
menu_anchors={"ontology-map":"#imports","downloads":"#bundles"}
foot=[("Explore",["ontology-map","downloads","design-patterns","extensions"]),
      ("Learn",["get-started","learn","useful-links"]),
      ("Community",["board","office-hours","news"])]
searchpages=[[(k+"/" if k else ""),a[0],a[2],a[1]] for k,a in pages.items() if k not in ("404","explore")]
searchpages.extend([
    ["ontology-map/#modules","CCO modules","Explore","Browse all eleven ontology modules and their active terms"],
    ["downloads/#bundles","CCO bundles","Explore","Search bundles, CCO extracts and external mappings"],
])
# Index the bundle names in site search while keeping the draft term index on Downloads.
bundle_data=bundles["bundle_data"]
env.globals.update(bundles)
for row in bundle_data["profiles"]:
    key=row["id"]
    tag={"Core":"3.0","Archive22":"2.2"}.get(key,"3.0/"+key)
    label="Release" if key=="Archive22" else ("Bundle preview" if rel["latest"]["version"]=="2.2" else "Bundle")
    if row["kind"]=="supplement":label="Proposed extract"
    searchpages.append(["downloads/#cco-"+tag,row["name"],label,row["keywords"]])
searchpages.extend([["design-patterns/#"+b["id"],b["title"],"Pattern"," ".join([b["family"],b["id"],*b["tags"]])] for b in patterns["blocks"]])
searchpages.append(["design-patterns/#salt","Salt crystal","Pattern","solubility lattice structure measurement grounding dissolution"])
searchpages.extend([["extensions/#project-"+e["key"],e["name"],e["status_label"]," ".join([e.get("short",""),e["area"],e["domain"],*e.get("modules",[])])] for e in extensions])
searchpages.extend([["classes-and-relations/?module="+quote(m[0]),m[0]+" Ontology","Module",m[2]] for m in mods])
searchpages.extend([["extensions/#review-"+str(r["number"]),r["title"],"Candidate review",
                     " ".join([stages[r["status"]][0], str(r["number"]), *r["reviewers"]])] for r in reviews])
# Expose alternate names without duplicating project entries in global search.
for u in users:
    project=projects[u["project"]]
    if u["name"].casefold()!=project["name"].casefold():
        for entry in searchpages:
            if entry[0]=="extensions/#project-"+u["project"]:
                entry[3]+=" "+u["name"]
                break
searchpages.extend([["publications/#paper-"+p["key"],p["title"],"Publication",p["authors"]] for p in community["publications"]])
searchpages.extend([["useful-links/#ref-"+d["category"].lower(),d["name"],"Reference",d["category"]] for d in rel["documents"]])
for c in cases:
    for r in searchpages:
        if r[0]==c['key']+'/':
            r[3]+=' '+c['area']+' '+c['question']+' '+' '.join(index[i]['name'] for i in c['used'])
dataset("pages",searchpages)
# Keep the site navigation and term search independent of the editor.
composer_body=render(ROOT/"app",patterns)
(out/"assets/composer.css").write_text(stylesheet(ROOT/"app"),encoding="utf-8")
# A returning visitor may have the previous editor stylesheet or search
# index cached. Version each URL from the actual files in this build.
asset_urls = {
    f.name: f"assets/{f.name}?v={hashlib.sha256(f.read_bytes()).hexdigest()[:16]}"
    for f in (out/"assets").iterdir() if f.suffix in {".css", ".js"}
}
env.globals.update(asset=asset_urls.__getitem__)
env.globals.update(snapshot=snapshot,reviews=reviews,stages=stages,history=history,
                   queue=repo+"/issues?q=is%3Aissue%20is%3Aopen%20label%3Aexternal-review",
                   decisions=repo+"/issues?q=is%3Aissue%20is%3Aclosed%20label%3Aexternal-review",
                   form=repo+"/issues/new?template=external-extension-review.yml" if snapshot and snapshot["form_available"] else None,
                   guide=repo+"/blob/HEAD/documentation/contributing/CCO-External-Review.md")
env.globals.update(cases=cases,stories=stories,featured_extensions=featured_extensions,term_map=index,case_keys=[c["key"] for c in cases],ic=icon, pages=pages, mods=mods, counts=counts, total=f"{sum(counts.values()):,}",nav=navigation, menu_labels=menu_labels, menu_anchors=menu_anchors,
                   foot=foot, com=community, rel=rel, current=rel["releases"][0], docs=rel["documents"], references=refs, repo=repo,
                   users=users, projects=projects, project_groups=project_groups, extensions=extensions, date=date, urlquote=quote, composer=Markup(composer_body))
names={"":"home","design-patterns":"composer","classes-and-relations":"explorer","explore":"explore",
       "extensions":"extensions","ontology-map":"ontology-map","downloads":"downloads","404":"lost"}
learn={"learn","measurements","information","geospatial-tracking","get-started","faq","useful-links"}
standard={"extension-policy","conformance","standards"}
for slug, (title,desc,group,ico) in pages.items():
    prefix=canonical if slug=="404" else ("../" if slug else "./")
    dest=out/"404.html" if slug=="404" else out/slug/"index.html"
    dest.parent.mkdir(parents=True,exist_ok=True)
    key="case" if group=="Examples" else names.get(slug,"learning" if slug in learn else "policies" if slug in standard else "people")
    canonical_path=canonical+("ontology-map/" if slug=="explore" else slug+"/" if slug else "")
    html=env.get_template("base.html").render(slug=slug,title=title,desc=desc,group=nav_group.get(slug,group),ico=ico,root=prefix,
                                               canonical=canonical_path,template=key+".html")
    dest.write_text(html,encoding="utf-8")
(out/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    "".join(f'<url><loc>{canonical}{s}</loc></url>\n' for s in [k+"/" if k else "" for k in pages if k not in ("404","explore")])+"</urlset>\n")
(out/"robots.txt").write_text("User-agent: *\nDisallow: /docs/assets/photos/\nDisallow: /archive/\nSitemap: "+canonical+"sitemap.xml\n")
(out/".nojekyll").write_text("")
print(f"Generated {len(pages)} HTML routes, {sum(counts.values())} active CCO terms, {len(extensions)} project records and {len(patterns['blocks'])} patterns.")
