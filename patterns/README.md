# Contributing a CCO design pattern

Each pattern is a small YAML file. GitHub assembles the catalog, checks the input and builds the composer. Its public location is `design-patterns/` relative to the CCO homepage. The site displays each pattern as a diagram and a table of labeled relationships. **Save SVG** downloads the visible diagram. **Save TTL** downloads the complete composition as RDF Turtle, including required patterns and types hidden in the diagram. **Share** can save a working HTML copy. The build checks each pattern’s source data before rendering it.

From the website root, run `python3 -B patterns/export_turtle.py CCO-Patterns.zip` with Node.js and the website dependencies installed. This uses the same serializer as the browser and parses every file with RDFLib. The archive includes a CSV index and a separate complete salt walkthrough.

## Add or edit a pattern from GitHub

1. Open [the catalog](https://github.com/CommonCoreOntology/cco-webpage/tree/main/patterns/catalog). Choose a folder from the table below. Use the pencil to edit an entry or **Add file → Create new file**. If you lack write access, propose the change from a fork.
2. For a new pattern, copy [the example](example.yml) and use a new filename such as `M100.yml`. The filename provides the stable ID, and the folder determines the type. Leave existing IDs intact so links continue to work. For revisions, update the version. Use a short title and optional search tags.
3. Write one triple per line in `triples`. End each with a space and a period. Reuse identifiers deliberately. Reference required patterns by ID and include only additional triples. Define any new terms in the same file. See [settings](settings.yml) for shared vocabulary and prefixes.
4. Choose **Commit changes** and propose the change on a new branch. Open a pull request. Include the modeling purpose, intended joins, the CCO release or commit you used, and an inference a reviewer should check.
5. In the pull request's **Checks** area, open the workflow run. Download the `website-preview` artifact, unzip it and open `design-patterns/index.html` in a browser. Check the pattern alone and in combination. The artifact is available for 14 days after a successful build. An outside contributor's workflow may need a maintainer to authorize its first run.
6. Ask a CCO reviewer to confirm the modeling. A merge to `main` triggers the site build. Confirm the published URL and the contributor's expected graph. To reverse a content change, revert its pull request and review the regenerated preview.

| Folder | Type | Start |
|---|---|---|
| `measurement` | Measurement | M1 |
| `space` | Geospatial | S1 |
| `time` | Events and time | S5 |
| `grounding` | Realizables and their grounds | Salt crystal, R1 |
| `gdc` | GDCs and roles | G1 |
| `information` | Information and carriers | P2 |
| `roles` | Roles and participation | P7 |
| `design` | Design and specification | P11 |
| `modal` | Modal alternatives | U1 |
| `operations` | Operations | A102 |

## Sequential composition

- A pattern contains local `steps` and optional `requires`. The compiler derives the expanded sequence, reverse links and reuse counts. Keep the ID and step numbers stable. An explicit positive integer in the optional `number` field overrides the position in the list. Use fresh numbers for replacement assertions, as in [A306](catalog/operations/A306.yml). The saved address of a partial composition can contain `M1.2`.
- For an ordinary property with a single matching form, the one-file `triples` format above is sufficient. Otherwise follow [M1](catalog/measurement/M1.yml) and supply `steps`. Each step selects a `use` code and an exact `form` from [subpatterns.json](subpatterns.json), lists ordered `values` and optionally pairs each individual with its class in `types`. Pick one format per file.
- [U1](catalog/modal/U1.yml) shows how a description constrains an anonymous class. Its join keys group conjuncts. They do not identify a person or any other individual. [G20](catalog/gdc/G20.yml) shares one sentence with the two inferences in G19.
- [salt.json](salt.json) holds the guided salt exercise. Its steps reuse the same forms. [profiles.json](profiles.json) independently projects measurement and geospatial terminology. Set the local terms in `settings.yml` first. Preserve old identifiers so saved compositions continue to load.
- Use `python -m unittest discover -s patterns` to run the catalog and engine checks with Python and Node installed. Use `python patterns/build.py` for just the editor. For a site build run `python build.py` and `python scripts/check_site.py`. The optional command `python scripts/export_preview.py CCO-Fieldwork.html --composer` opens the full offline preview on the Composer.

## Review and publishing

The automated checks cover file names, duplicate fields, term declarations, triple syntax, term roles, default entries and dependency errors. Reviewers own intended meaning, domain and range, inferences, term status and consistency with the released OWL. Review changes to the workflow and renderer separately from routine content changes. The renderer and build scripts are shared. Keep one authoritative source for each pattern and snapshot it with each release.

The website records simple selections as pattern IDs. More detailed links also preserve display settings and layout. To link to a combination, select the patterns and copy the URL. `design-patterns/#M3+S1` opens the measurement with number and unit plus the location record. It follows the current catalog, so retain the release commit for exact historical reproducibility.

## Build locally

From the repository root, follow the build and test commands in [the maintainer guide](../README.md). The integrated page builds into `dist/design-patterns/index.html`. A separate offline copy can be generated with `python patterns/build.py --out preview.html`. The page uses the bundled Dagre layout engine and its Graphlib dependency with the MIT notice in `app/DAGRE-LICENSE.txt`.
