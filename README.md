# Common Core Ontologies website

Source for [the CCO website](https://commoncoreontology.github.io/cco-webpage/). The [ontology repository](https://github.com/CommonCoreOntology/CommonCoreOntologies) is authoritative for releases. Open an issue there for ontology changes. Use [website issues](https://github.com/CommonCoreOntology/cco-webpage/issues) for broken links, site corrections and interface bugs.

## Fieldwork

The **CCO in practice** row features shipping, manufacturing, medical imaging, airfield imagery and satellite sensing. Visitors can swipe or scroll sideways through the photographs or select their titles by mouse or keyboard. Each label links to its term.

The five homepage stories are listed in [module-stories.json](content/module-stories.json). Selecting a photograph or using the story menu updates the photograph, case summary, illustration and eleven links together. Direct links use `?case=maritime#modules`, `?case=manufacturing#modules`, `?case=clinical#modules`, `?case=airlift#modules` or `?case=orbital#modules`. The illustrations respond to normal scrolling and respect reduced-motion settings.

The [voyage](content/voyage.json), [inspection](content/inspection.json), [scan](content/scan.json), [airfield image](content/airfield.json) and [satellite pass](content/satellite.json) each pair every module with one active term. Each row contains the module, identifier, text before the link, linked phrase and text after the link. The build checks module coverage, term ownership and active status. The site checks verify the generated links in each story separately.


Edit the cases in [field_cases.py](field_cases.py), the corresponding search descriptions in [pages.json](content/pages.json) and the image annotation layout in [scene.html](templates/scene.html). The pin coordinates use percentages of each full image. Keep the labels legible on both phone and desktop. The homepage, case pages and term browser share case identifiers.

The build checks the terms used in the five guides against the local release index. Each guide separates the observations from the conclusions they support. Keep the walkthroughs readable without a code editor. Check the diagrams against the catalog in the repository. Only official releases belong in Downloads.

## Design Pattern Composer

The [pattern library](patterns/catalog/) contains 134 patterns built from 54 reusable [subpatterns](patterns/subpatterns.json). Open `design-patterns/#M1` and add M2 and M3 to build a measurement report. Open `design-patterns/#salt` for a guided example under **Realizables and their grounds**. The walkthrough reuses the crystal across measurement, grounding and dissolution.

For generically dependent continuants (GDCs) and roles, compare specific dependence (G1), process realization (P1) and role concretization (G2). G20 shows how two arguments share a sentence. G19 shows how two inferences use that content.

**Save SVG** exports the visible diagram. **Save TTL** exports the full selection as RDF Turtle, including required steps, hidden types and the active terminology. Both downloads run locally. With Node.js and the website’s Python dependencies installed, run `python3 -B patterns/export_turtle.py CCO-Patterns.zip` to validate and package the full catalog and the completed salt walkthrough.

The term browser follows the published release. The Composer’s **Terminology** controls switch measurement and geospatial terms independently between the 3.0 draft and example vocabulary. Edit [the profile mappings](patterns/profiles.json) when proposed terms change. Check both choices in the graph, shared link and SVG.

## Preview and test

Use Python 3.12 and a current Node.js installation. No server-side application or API key is required. Once the Python dependencies are installed the build runs offline.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s patterns
python -m unittest discover -s scripts -p 'test_*.py'
python build.py
python scripts/check_site.py
node --check assets/site.js
node --check assets/fieldwork.js
node --check assets/explorer.js
for script in patterns/app/*.js
do
  node --check "$script" || exit 1
done
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local site](http://127.0.0.1:8000/). The root and the GitHub Pages project path work with the same output. The 404 page uses the full public project address so its navigation works from any depth. The build replaces `dist/` each time. Keep edits in source files.

### Export the self-contained preview

After the build, run `python scripts/export_preview.py CCO-Fieldwork.html` to create the local review copy. Open the HTML file directly in a browser. The page selector, Back and Phone view controls are exclusive to this copy. External sources and release downloads require a network connection. The five worked examples and the Composer are embedded. The source for these review controls is under `scripts/preview/`. Only the ordinary website in `dist/` is packaged for Pages.

## Where to make a change

| Task | Source | Review |
|---|---|---|
| Add or revise a pattern | [Pattern contributor guide](patterns/README.md), `patterns/catalog/` | Verify the graph alone and in a composition. Remove one pattern and confirm shared entities and required steps survive. Test undo, redo, link restoration and SVG export. |
| Update downloads and reference documents | `content/releases.json` | Keep the newest published tag first. Its first file is the merged ontology. Keep document keys stable and verify checksums. |
| Refresh term definitions, classifications or synonyms | [Vocabulary rebuild guide](docs/vocabulary.md) | Regenerate against a release tag. Keep old identifiers and aliases resolvable. Check removals and changed module assignments. |
| Update a project or add evidence | `content/extensions.json`, `content/extension-groups.json` and `content/users.json` | Use a stable `key` for links. Include a primary source, the observed relationship and its limits. |
| Update the Board, Developer Group, contact links, lectures or publications | `content/community.json` and `templates/people.html`, `templates/learning.html` | Check current names, dates, channels, recordings and primary sources. |
| Update editorial copy, policy or a lesson | `templates/` | Keep proposals labeled. Get approval before presenting a policy as adopted. |
| Add a page or module | `content/pages.json`, `content/modules.json`, `build.py` and `templates/` | Register its template, navigation and search entry. Preserve published paths. |
| Adjust appearance or interactions | `assets/` and `patterns/app/` | Test a phone, a desktop, keyboard focus, reduced motion, direct links and downloaded files. |

Search is built from the same sources as the public pages. Term data loads when needed. Site use requires no external search service. Links to videos and project repositories open their respective providers. Only the files generated under `dist/` are served. The previous site's assets remain accessible under `assets/`. Files in `docs/legacy/` retain historical material and play no role in generation.

### Editorial rules

- Choose exactly one status per record. Keep historical candidate evidence separate from the current GitHub review queue. Keep the legacy fragment #vetted for old links. Only describe Board recognition or review requirements when a published decision or policy supports them. For community extensions, cite a project-specific CCO specialization or an explicit description from the authors. For simple imports, reuse, alignment of other vocabularies, examples and applications, use **Uses CCO**. Omit entries with only a shared BFO foundation or a passing reference.
- Each project needs a stable `key` and an evidence link. Every record in `content/users.json` must reference the corresponding directory key through its `project` field. The public status then follows the directory automatically. Keep historical evidence version-specific. Use the optional `historical` flag for a snapshot or archived project, `modules` for a searchable suite inventory, and `alternate` with `alternateLabel` for a second source.
- Cite a file or publication demonstrating the relationship. Prefer versioned links or specific commits. Keep the permission to bundle an extension separate from listing it.
- Keep release downloads, browsable vocabulary, draft examples, training material and proposed conformance criteria clearly distinguished.
- For a model release, update `latest` and `releases` together. Check the tag's files and publisher checksums. Refresh the vocabulary, worked examples, pattern term registry, candidate locations and editorial text in one pull request. Search the source for version-specific wording and stale paths. Never predict release asset names.
- The browser shows selected explicit assertions in a tagged OWL release. A successful website build checks the files and links. Ontology review and reasoning remain separate.

## Pull requests and deployment

1. Work on a branch and open a pull request against `main`. The [workflow](.github/workflows/build-deploy.yaml) runs tests, builds the site and uploads a `website-preview` artifact. Download and extract the artifact before opening `index.html`. The preview is retained for 14 days.
2. Review the changed pages, mobile behavior and links to primary sources. Automated local checks cover internal targets, term links, the sitemap, identifiers, example graphs and release URL structure. Publisher availability requires a separate live link check.
3. A repository administrator should set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Keep the existing project name and use `main` as the production branch. Permit the `github-pages` environment to deploy from `main`. Only the deployment job requests Pages and identity-token write access.
4. Merge approved changes. A push to `main` deploys the checked artifact. An authorized maintainer can also run **Check and publish CCO website** manually on `main`. Pull requests produce previews only. Verify the resulting URL, downloads and one old deep link after deployment.

Revert a later change through a pull request to restore a previous version. For the initial replacement, retain the old Pages branch and its publishing settings as a fallback. See [GitHub Pages deployment guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Attribution

The ontology material includes [CCO](content/CCO-LICENSE.txt) and [BFO](content/BFO-LICENSE.txt) attribution and license notices. Preserve both with extracted content. The site uses [Lucide icons](assets/lucide-LICENSE.txt), [Barlow Condensed](assets/type/barlow-condensed.txt), [DM Mono](assets/type/dm-mono.txt), [Inter](assets/fonts/inter-LICENSE.txt), [Manrope](assets/fonts/manrope-LICENSE.txt) and [Dagre with Graphlib](patterns/app/DAGRE-LICENSE.txt). The GitHub icon is from [Font Awesome Free](https://fontawesome.com/license/free) by Fonticons, Inc., used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and scaled for the footer. Project names and logos belong to their respective owners.

## Maintaining the public site

Put announcements, deadlines and invitations to comment in GitHub Discussions. Keep the release record in GitHub Releases. The Project updates page preserves the old /news/ address and links to these sources. NCOR maintains the schedule for office hours. Check the Board list, Developer Group, contact information and outbound links periodically.

Link to the maintained repository sections for governance and release instructions. The two contribution guides use GitHub’s `blob/HEAD` URLs so they follow the default branch. Keep release files, versioned documents and extension evidence pinned. For repository and candidate groups, set `release` in `content/extension-groups.json` to the version that documents the classification. The source link identifies that release. Keep the headings and search results independent of the version number.

Dates in project history, publication records and release evidence identify sources. Keep those dates with the records. Describe the ontology version actually indexed here and follow [the vocabulary checks](docs/vocabulary.md#release-checks) to adopt a new release.

## Downloads and ontology map

In Explore, **How CCO fits together** opens the import diagram at `ontology-map/#imports`. The eleven CCO module descriptions are on the same page at `#modules`. **CCO bundles** opens the bundle selector at `downloads/#bundles`. Legacy links to `explore/` and `ontology-map/#extensions` go to the corresponding combined sections.

CCO 2.2 remains the published release. The top buttons and the second row provide the real files. The first row previews CCO 3.0 Core with all eleven modules and BFO. Each of the other thirteen proposed choices starts with that same Core. The legacy combination is optional. The separate [Spatial Relations preview](content/spatial-relations-preview.json) lists eight properties under review outside Core. It has no ZIP and is excluded from the fourteen registered profiles. The four geography choices divide the 27 terms of a single extract into groups of 11, 5, 7 and 4. The external mapping rows point to publisher references. An external review issue never adds a bundle.

The templates, search results, bundle selector and extract links use one selected catalog. `content/bundle-preview.json` contains the 2.2 archive index and proposed 3.0 choices. The public term browser follows the published vocabulary. `build.py` works offline. Share links such as `downloads/#cco-3.0`, `downloads/#cco-2.2` and `downloads/#cco-3.0/AdministrativeRegions`.

The preview reconciles these development snapshots for review only — [develop be687aea](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/be687aea4bde17d61ed9c1b2390ca2a934a5825b), [#968 492dd783](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/492dd7831062b97212b65aee39bd12b6c52a42d6), [#970 15b4b9f4](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/15b4b9f4a35a0b386a98c1c8c3b67ba4cead3bd6), [#974 e90ae5ea](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/e90ae5ea8959d58953d1d18e8538362878ef460d), [#983 49dbfd0c](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/49dbfd0c2f3e77b332cba8618ebd4e9de82e57f1), [#984 26324342](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/26324342ae6c89aba0dfbc4921c63ac40f852aef), [#977 bcd76062](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/bcd76062f24d56d18924377f5edc6470e8aa4f80), [#989 8adcaef1](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/8adcaef144c4ebdf171687137d42615aad40cea9), [#992 b9f21b37](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/b9f21b37037fd7445fb972254b2b37ff9b1f096d), [#997 e0d69076](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/e0d69076011a4f44eefc48f30e138c15a98cea85), [#993 4a6ba8a8](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/4a6ba8a8a8ed86fc0da46a95169a7bee685b0492), [#994 1ef97663](https://github.com/CommonCoreOntology/CommonCoreOntologies/commit/1ef97663021dd50c364c4aa128d4920fa029c4cb). The 3.0 search uses new identifiers for Altitude and four coordinate axis classes. CCO 2.2 retains the earlier identifiers and meanings. The package checks run separately. The website receives no ontology binaries, ZIP archives, private paths or approval records.

### Connect an approved CCO 3.0 release

1. In the CCO release review, obtain the independently checked SHA-256 of `CCO-3.0-catalog.json`. Keep this value separate from the downloaded file. Before publication, rehearse against the approved export using `python3 -B scripts/sync_bundles.py --sha256 "$CATALOG_SHA256" --assets "$EXPORT/assets"`. This checks the local files without changing the site.
2. After publication, run the following in a website release branch. The sync fetches the pinned public catalog from the v3.0 GitHub release, verifies each listed manifest, ZIP and member, compares the shared files, and atomically replaces `content/bundle-release.json`. It only reads public assets. If a file fails verification, the previous snapshot stays intact.

```bash
python3 -B scripts/sync_bundles.py --sha256 "$CATALOG_SHA256"
```

3. In the same release branch, update `content/releases.json` and the [vocabulary](docs/vocabulary.md) together. Keep the 2.2 record. Match the 3.0 release date in the catalog. Review the extract descriptions, current release files and previously published lessons for the accepted terms. The site continues to show the 2.2 preview until the release and vocabulary switch. Missing or changed snapshots stop the 3.0 build.
4. Run the usual tests, build and inspect the release branch. Commit the verified catalog snapshot alongside the release records and vocabulary. The static site links directly to versioned GitHub assets. Keep ZIP files, external ontologies and review attestations out of the website repository. Use the same sync and review process to add approved bundles later.

Only Core is required. Every optional row, related link and search result follows the approved list. The map distinguishes the CCO 2.2 import diagram from bundle selection. Regenerate the diagram from accepted 3.0 imports before changing that label. A change to the supported bundle identifiers or upstream version pins needs a corresponding review of the website configuration.

Use `--check` to verify live files without writing a snapshot. For an offline rehearsal, `--assets "$EXPORT/assets" --output "$TEMP/verified.json"` writes to a scratch path. Keep rehearsals in a disposable checkout and exclude simulated files from release commits.

## External ontology reviews

The [directory](https://commoncoreontology.github.io/cco-webpage/extensions/) distinguishes the six proposed CCO extracts, approved external versions, open reviews, community extensions and uses of CCO. ARGO and Military Ranks retain their 2.2 records and existing links. The proposed sources point to the reviewed commits of [#970](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/970), [#984](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/984), [#994](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/994), [#993](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/993) and [#997](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/997). Replace those links and update the proposal wording when a release includes the extracts.

For a current preview, run `python scripts/sync_reviews.py` before `python build.py`. The sync reads the public GitHub API. A local build without a snapshot shows a link to GitHub. The generated `.review-snapshot.json` stays out of Git. The submission link appears when the form exists on the ontology repository’s default branch.

The website workflow refreshes the review data at minute 17 each hour, on pushes to main and on manual runs. Pull requests generate a preview only. A failed sync stops publication so the last successful site stays online. Check the timestamp and the link to GitHub if a scheduled run is delayed. To refresh on demand, run **Check and publish CCO website** on main. If GitHub pauses the schedule after repository inactivity, re-enable the workflow in Actions.

- Each open issue labeled `external-review` in CommonCoreOntologies produces one row. Put the ontology name and both versions in the issue title. Assignees are displayed as reviewers. Issue bodies, comments and ontology files stay upstream.
- Use one status label from `review:submitted`, `review:in-progress`, `review:changes-requested` and `review:ready-for-decision`. Correct missing or conflicting labels on GitHub. They appear as **Status unconfirmed** until the next successful refresh.
- Closed issues leave the table. Keep the permanent label for the past decisions link. For an accepted extension, verify the decision, then add a record to `content/extensions.json` in a website PR. Use the usual directory fields, set `status` to `Approved extension`, include `version` and `ccoVersion`, set `url` to the precise external release and use `source` for the CCO issue or decision comment. State the scope in `evidence`. Acceptance of a mapping alone does not imply approval of an entire external ontology.
