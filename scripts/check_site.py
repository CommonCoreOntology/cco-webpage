"""Offline integrity checks for the website and deep links. Run after build.py."""
from collections import Counter
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from zipfile import ZipFile
import json
import xml.etree.ElementTree as ET
from rdflib import Graph, Namespace
from hashlib import sha256

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
base = "https://commoncoreontology.github.io/cco-webpage/"

def content(name):
    return json.loads((root / "content" / (name + ".json")).read_text())

def check(ok, message):
    if not ok:
        raise ValueError(message)

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = set()
        self.refs = []
        self.counts = Counter()
        self.path = path
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.counts[tag] += 1
        if "id" in attrs:
            check(attrs["id"] not in self.ids, f"Duplicate id {attrs['id']} in {self.path}")
            self.ids.add(attrs["id"])
        for key in ("href", "src"):
            if key in attrs:
                self.refs.append(attrs[key])

pages = {p.relative_to(dist).as_posix():Page(p) for p in dist.rglob("*.html")}
for route in content("pages"):
    key = "404.html" if route=="404" else (route + "/" if route else "") + "index.html"
    check(key in pages, f"Page missing {key}")
for route in ("board","classes-and-relations","faq","geospatial-tracking","information",
              "news","office-hours","publications","useful-links","users","working-groups"):
    check(route+"/index.html" in pages, "Legacy route missing "+route)
terms = content("terms")
idx = {t["id"] for t in terms}
check(len(terms)==len(idx),"Term ID collision")
for t in terms:
    for field in ["parents","domain","range","inverse"]:
        check(set(t.get(field,[]))<=idx, "Broken term reference "+t["id"])
legacy = content("legacy")
archive = {t["id"] for t in content("historical")}
check(set(legacy.values())<=idx|archive,"Unresolved legacy ID")
check(len(legacy)>=1699,"Old links missing")
aliases = idx | archive | set(legacy.keys())
external = set()
patterns={p.stem for p in (root/"patterns/catalog").rglob("*.y*ml")}
n=0
def validate(href,path):
    global n
    check(href and not href.startswith(("javascript:", "http:")), f"Invalid link in {path}: {href}")
    if href.startswith("mailto:"):
        check("@" in href, "Invalid email")
        return
    resolved=urljoin(base+path, href)
    if not resolved.startswith(base):
        check(resolved.startswith("https://"), "Invalid absolute URL "+href)
        external.add(resolved)
        return
    ref=urlsplit(resolved[len(base):])
    loc=unquote(ref.path)
    if not loc or loc.endswith("/"):
        loc+="index.html"
    check((dist/loc).is_file(), f"Missing URL in {path}: {href}")
    h=unquote(ref.fragment)
    if h and loc in pages:
        ok=h in pages[loc].ids
        if loc=="classes-and-relations/index.html":ok |= h in aliases
        if loc=="design-patterns/index.html":ok |= set(h.split("+"))<=patterns
        check(ok,f"Missing fragment from {path}: {href}")
    n+=1
for path,p in pages.items():
    for which in ("h1","main","title"):
        check(p.counts[which]==1,f"Expected one {which} on {path}, got {p.counts[which]}")
    for link in p.refs:validate(link,path)
search_rows = json.loads((dist/"assets/pages.js").read_text().split("=",1)[1].strip().rstrip(";"))
for row in search_rows:
    if row[0]:validate(row[0],"index.html")
# Keep the permanent sources accessible without a calendar or hand-written feed.
community=content("community")
check("news" not in community and "schedule" not in community["officeHours"],"Keep announcements and meeting times at their source")
check(community["officeHours"]["url"] in pages["office-hours/index.html"].refs,"Missing office hours schedule")
check({"news","coming-soon"} <= pages["news/index.html"].ids,"Missing historic News anchors")
for key in ("working-groups", "community", "about", "board"):
    page=pages[key+"/index.html"].path.read_text().lower()
    check("cco working group" not in page and "working group minutes" not in page, "Outdated governance reference in "+key)
check("CCO Developer Group" in pages["working-groups/index.html"].path.read_text(), "Missing Developer Group")
for route in ("releases","discussions","issues","pulls"):
    check("https://github.com/CommonCoreOntology/CommonCoreOntologies/"+route in pages["news/index.html"].refs, "Missing project source "+route)
check("../assets/cco-pattern-examples.zip" in pages["design-patterns/index.html"].refs,"Missing pattern download")
sitemap=ET.parse(dist/"sitemap.xml")
published={e.text for e in sitemap.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
check(published=={base+(slug+"/" if slug else "") for slug in content("pages") if slug!="404"}, "Sitemap and published routes differ")
check(len(Graph().parse(dist/"assets/inspection.ttl",format="turtle"))==3,"Lesson data error")
with ZipFile(dist/"assets/cco-pattern-examples.zip") as z:
    check(z.testzip() is None,"Damaged example ZIP")
    for key in patterns:
        check(len(Graph().parse(data=z.read(key+".ttl"),format="turtle")),f"No triples in {key}")
rels=content("releases")
check(all(doc["key"] != "roadmap" for doc in rels["documents"]), "Keep release plans in the repository")
check(not any("active project authorization request" in doc["description"].lower() for doc in rels["documents"]),
      "Leave project status to the IEEE record")
for href in external:
    if href.startswith("https://github.com/CommonCoreOntology/CommonCoreOntologies/blob/"):
        path = urlsplit(href).path
        if "/documentation/contributing/" in path and path.endswith(".md"):
            check("/blob/HEAD/" in path, "Link to maintained contributor instructions: "+href)
        check(urlsplit(href).fragment not in {"who-oversees-cco-today", "contributing"},
              "Link to the maintained repository section: "+href)
check(rels["latest"]["version"]==rels["releases"][0]["version"],"Version mismatch")
check(rels["latest"]["url"] == rels["releases"][0]["url"], "Current tag mismatch")
for name in ("users", "extensions"):
    records=content(name)
    keys=set()
    for record in records:
        key=record["key"]
        check(key and key not in keys, f"Missing or duplicate {name} key {key}")
        keys.add(key)
        for field in ("name", "description", "url", "source"):
            check(record[field].strip(),f"Missing {field} on {key}")
        if name=="extensions":
            check(record["evidence"].strip(), f"Missing source description for {key}")
            check(record["status"] in {g["status"] for g in content("extension-groups")}, f"Unknown relationship on {key}")
groups=content("extension-groups")
projects = {row["key"]: row for row in content("extensions")}
check([g["id"] for g in groups] == ["vetted","candidates","community","uses"], "Review relationship categories")
directory = pages["extensions/index.html"]
check(directory.counts["table"]==4, "Expected four separate project tables")
check(directory.counts["tr"] == len(projects)+4, "Missing or repeated project rows")
search_labels = {row[0]:row[2] for row in search_rows}
for group in groups:
    check(group["id"] in directory.ids and any(e["status"]==group["status"] for e in projects.values()),"Missing project group")
    if group["id"] in ("vetted", "candidates"):
        release = group.get("release")
        check(release and f"/blob/v{release}/" in group["source"], "Classification release must match its evidence")
        check(group["source"] in directory.refs, "Missing evidence for "+group["id"])
    for key, project in projects.items():
        if project["status"] == group["status"]:
            check(search_labels.get("extensions/#project-"+key) == group["status"],
                  "Search status differs from directory for "+key)
for row in content("users"):
    check(row["project"] in projects, "Unmatched application "+row["key"])
    check(row["source"] in pages["users/index.html"].refs, "Missing application evidence "+row["key"])
for key,item in projects.items():
    check("project-"+key in directory.ids and item["source"] in directory.refs, "Missing source or project "+key)
    if item.get("alternate"):
        check(item["alternate"] in directory.refs and item.get("alternateLabel"), "Missing second source or label "+key)
    check(re.fullmatch(r"[a-z0-9-]+",key), "Nonportable project URL "+key)
    check(len(item.get("modules",[]))==len(set(item.get("modules",[]))), "Repeated module in "+key)
check(not (dist/"affiliates").exists(), "Retired page in build")
with ZipFile(dist/"assets/cco-pattern-examples.zip") as z:
    a,b = (z.read(k+".ttl").decode() for k in ("M1","R1"))
    triple = "ex:structure bfo:0000197 ex:crystal ."
    check(triple in a and triple in b and "ex:spacing" not in a+b, "Measurement and grounding must share the same lattice structure")
for release in rels["releases"]:
    tag=release["url"].split("/")[-1]
    check(release["url"]=="https://github.com/CommonCoreOntology/CommonCoreOntologies/releases/tag/"+tag and tag.lstrip("v").split("-")[0]==release["version"], "Unversioned release or incorrect tag "+tag)
    for file in release["files"]:
        check(tag in urlsplit(file["url"]).path.split("/"), "Unpinned file "+file["url"])
        check(file["url"] in external and urlsplit(file["url"]).hostname in ("github.com","raw.githubusercontent.com","codeload.github.com") and urlsplit(file["url"]).path.startswith("/CommonCoreOntology/CommonCoreOntologies/"),"Incorrect release URL "+file["url"])
# The label and source of the term browser must travel with the released data.
vocab=content("vocabulary")
check(vocab["release"]==rels["latest"]["version"],"Browser/download version mismatch")
check(vocab["source"]==rels["releases"][0]["mergedSource"],"Browser source mismatch")
check("/blob/"+rels["latest"]["url"].split("/")[-1]+"/" in vocab["source"],"Unpinned merged source")
check(vocab["index_sha256"]==sha256((root/"content/terms.json").read_bytes()).hexdigest(),"Stale vocabulary index")
check({r[0] for r in content("modules")}=={t["module"] for t in terms if t["module"]!="BFO" and not t["deprecated"]},"Module list mismatch")
check(not any("CommonCoreOntology/CommonCoreOntologies/"+part+"/develop/" in href for href in external for part in ("tree","blob")),"Development file link in public content")
for key in ["barcode","familial-relations","mro"]:
    rec=projects[key]
    check(rec["url"].startswith("https://github.com/") and not rec["url"].startswith("https://github.com/CommonCoreOntology/CommonCoreOntologies/") and "/v2.2/" in rec["source"],"Separate the development project from its 2.2 evidence")
with ZipFile(dist/"assets/cco-pattern-examples.zip") as z:
    ex=Namespace("https://example.org/cco-pattern-demo/")
    bfo=Namespace("http://purl.obolibrary.org/obo/BFO_")
    p=Graph().parse(data=z.read("P1.ttl"),format="turtle")
    check((ex.role,bfo["0000197"],ex.operator) in p and (ex.execution,bfo["0000057"],ex.operator) in p,"Role and participant inconsistent")
    check((ex.role,bfo["0000197"],ex.algorithm) not in p,"Algorithm wrongly asserted as bearer")
    for key in patterns:
        check(z.read(key+".ttl").startswith(b"# Draft example"), "Unmarked draft "+key)
    terms_by_iri={row["iri"]:row for row in terms}
    cat=json.loads(z.read("catalog.json"))
    for key,label in cat["labels"].items():
        if key=="a":continue  # RDF type shorthand
        origin,kind=cat["vocabulary"][key],cat["kinds"][key]
        if origin not in ("BFO","CCO"):continue
        iri=key.replace("cco:","https://www.commoncoreontologies.org/").replace("bfo:","http://purl.obolibrary.org/obo/BFO_")
        row=terms_by_iri[iri]
        check(row["name"]==label and not row["deprecated"],"Pattern label or status mismatch "+key)
        check(kind=={"Object property":"relation","Data property":"relation","Class":"class","Named individual":"instance"}[row["kind"]],"Pattern type mismatch "+key)
# Check the distributable files independently of the builder.
with ZipFile(dist/'assets/cases/CCO-field-cases.zip') as z:
    check(z.testzip() is None and len(z.namelist())==11, "Damaged or incomplete case archive")
    for slug,expected in [('airlift',['image14','report7']),('maritime',['vessel9']),('manufacturing',['reading7']),('clinical',['report12']),('orbital',['camera2'])]:
        check(slug+'/index.html' in pages, 'Missing field case '+slug)
        graph=Graph().parse(data=z.read(slug+'.ttl'), format='turtle')
        query=z.read(slug+'.rq').decode()
        for ext in ('.ttl','.rq'):
            check((dist/'assets/cases'/(slug+ext)).read_bytes()==z.read(slug+ext),'Inconsistent case download '+slug)
        scope=Namespace('https://example.org/cco/'+slug+'/')
        check([list(row) for row in graph.query(query)]==[[scope[x] for x in expected]],'Unexpected case query result '+slug)
        key={'airlift':(scope['AC-17'],scope.aircraft),'maritime':(scope.vessel9,scope.northChannel),'manufacturing':(scope.reading7,scope.length7),'clinical':(scope.print4,scope.image8),'orbital':(scope.collection6,scope.camera2)}[slug]
        graph.remove((key[0],None,key[1]))
        check(not list(graph.query(query)),'Incomplete case still returns a match '+slug)
# Check each list separately. A repeated term in another story cannot mask a missing link.
home=pages["index.html"]
markup=home.path.read_text()
stories=content("module-stories")
check(set(stories)==set(re.findall(r'data-choice="([^"]+)"',markup))=={"maritime","manufacturing","clinical"}, "Missing story choice")
by_id={t["id"]:t for t in terms}
for key,story in stories.items():
    steps=content(story["steps"])
    check(Counter(row[0] for row in steps)==Counter(m[0] for m in content("modules")), "Incomplete story "+key)
    check(f'<option value="{key}">' in markup and f'data-story="{key}"' in markup, "Missing picker or artwork "+key)
    parts=re.findall(fr'<ol class="voyage-rows" data-case="{key}"([^>]*)>(.*?)</ol>',markup,flags=re.S)
    check(len(parts)==1 and ("hidden" in parts[0][0])==(key!="maritime"), "Wrong default list "+key)
    rows=re.findall(r"<li>(.*?)</li>",parts[0][1],flags=re.S)
    check(len(rows)==len(steps),"Wrong story length "+key)
    for row,(module,identifier,_start,label,_end) in zip(rows,steps):
        term=by_id[identifier]
        check(not term["deprecated"] and term["module"]==module and label.strip(), "Incorrect example for "+module)
        check(f'href="./classes-and-relations/#{identifier}"' in row and f'>{label}</a>' in row, "Missing term in "+key+" "+module)
        check(f'href="./classes-and-relations/?module={module}"' in unquote(row), "Missing module in "+key+" "+module)
featured_projects=[projects[ref.split("#project-")[-1]] for ref in home.refs if ref.startswith("./extensions/#project-")]
check(len({item["key"] for item in featured_projects})==6 and all(item["status"]=="Community extension" for item in featured_projects), "Unexpected community extension links")
print("Verified all three eleven-module stories and six community extension links.")
print("Checked all five examples with and without the key assertion.")
print("Verified release binding, module inventory, extension provenance, draft labels, role bearer and pattern identifiers.")
print(f"Passed. {len(pages)} pages. {n} internal references. {len(external)} external targets (syntax only). "
      f"{len(legacy)} legacy ID and alias pairs. {len(patterns)} examples.")
