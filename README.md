# Common Core Ontologies website

Source for [the CCO website](https://commoncoreontology.github.io/cco-webpage/). The [ontology repository](https://github.com/CommonCoreOntology/CommonCoreOntologies) is authoritative for releases. Open an issue there for ontology changes. Use [website issues](https://github.com/CommonCoreOntology/cco-webpage/issues) for broken links, site corrections and interface bugs.

## Fieldwork

The homepage features shipping, manufacturing and medical imaging. Visitors can swipe or scroll sideways through the photographs or select their titles by mouse or keyboard. Each label links to its term. A separate satellite example follows the module list. Explore contains the module list, patterns and project directory. The Examples menu also includes airfield imagery and satellite sensing. Featured examples are the first three in the case list. The pattern composer identifies draft examples and provisional terms separately.

The three homepage stories are listed in [module-stories.json](content/module-stories.json). Selecting a photograph or using the story menu updates the photograph, case summary, illustration and eleven links together. Direct links use `?case=maritime#modules`, `?case=manufacturing#modules` or `?case=clinical#modules`. The illustrations respond to normal scrolling and respect reduced-motion settings.

The [voyage](content/voyage.json), [inspection](content/inspection.json) and [scan](content/scan.json) each pair every module with one active term. Each row contains the module, identifier, text before the link, linked phrase and text after the link. The build checks module coverage, term ownership and active status. The site checks verify the generated links in each story separately.


Edit the cases in [field_cases.py](field_cases.py), the corresponding search descriptions in [pages.json](content/pages.json) and the image annotation layout in [scene.html](templates/scene.html). The pin coordinates use percentages of each full image. Keep the labels legible on both phone and desktop. The homepage, case pages and term browser share case identifiers.

The build checks the terms used in the five guides against the local release index. Each guide separates the observations from the conclusions they support. Keep the walkthroughs readable without a code editor. Check the diagrams against the catalog in the repository. Only official releases belong in Downloads.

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
node --check patterns/app/composer.js
node --check patterns/app/ui.js
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local site](http://127.0.0.1:8000/). The root and the GitHub Pages project path work with the same output. The 404 page uses the full public project address so its navigation works from any depth. The build replaces `dist/` each time. Keep edits in source files.

### Export the self-contained preview

After the build, run `python scripts/export_preview.py CCO-Fieldwork.html` to create the local review copy. Open the HTML file directly in a browser. The page selector, Back and Phone view controls are exclusive to this copy. External sources and release downloads require a network connection. All five examples and the draft patterns are embedded. The source for these review controls is under `scripts/preview/`. Only the ordinary website in `dist/` is packaged for Pages.

## Where to make a change

| Task | Source | Review |
|---|---|---|
| Add a pattern using the GitHub editor | [Pattern contributor guide](patterns/README.md), `patterns/catalog/` | Check a graph by itself, with its dependencies and joined to another pattern. Confirm the labels, direction of each relation and saved diagram. |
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

## External ontology reviews

The [directory](https://commoncoreontology.github.io/cco-webpage/extensions/) distinguishes the four proposed CCO extracts, approved external versions, open reviews, community extensions and uses of CCO. ARGO and Military Ranks retain their 2.2 records and existing links. The proposed sources point to the reviewed commits of [#970](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/970) and [#984](https://github.com/CommonCoreOntology/CommonCoreOntologies/pull/984). Replace those links and update the proposal wording when a release includes the extracts.

For a current preview, run `python scripts/sync_reviews.py` before `python build.py`. The sync reads the public GitHub API. A local build without a snapshot shows a link to GitHub. The generated `.review-snapshot.json` stays out of Git. The submission link appears when the form exists on the ontology repository’s default branch.

The website workflow refreshes the review data at minute 17 each hour, on pushes to main and on manual runs. Pull requests generate a preview only. A failed sync stops publication so the last successful site stays online. Check the timestamp and the link to GitHub if a scheduled run is delayed. To refresh on demand, run **Check and publish CCO website** on main. If GitHub pauses the schedule after repository inactivity, re-enable the workflow in Actions.

- Each open issue labeled `external-review` in CommonCoreOntologies produces one row. Put the ontology name and both versions in the issue title. Assignees are displayed as reviewers. Issue bodies, comments and ontology files stay upstream.
- Use one status label from `review:submitted`, `review:in-progress`, `review:changes-requested` and `review:ready-for-decision`. Correct missing or conflicting labels on GitHub. They appear as **Status unconfirmed** until the next successful refresh.
- Closed issues leave the table. Keep the permanent label for the past decisions link. For an accepted extension, verify the decision, then add a record to `content/extensions.json` in a website PR. Use the usual directory fields, set `status` to `Approved extension`, include `version` and `ccoVersion`, set `url` to the precise external release and use `source` for the CCO issue or decision comment. State the scope in `evidence`. Acceptance of a mapping alone does not imply approval of an entire external ontology.
