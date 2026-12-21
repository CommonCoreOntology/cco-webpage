# Contributing a CCO design pattern

Each pattern is a small YAML file. GitHub assembles the catalog, checks the input and builds the composer. Its public location is `design-patterns/` relative to the CCO homepage. The site displays each pattern as a diagram and a table of labeled relationships. Only the diagram is available to save as an SVG image. The build checks each pattern’s source data before rendering it.

## Add or edit a pattern from GitHub

1. Open [the catalog](https://github.com/CommonCoreOntology/cco-webpage/tree/main/patterns/catalog). Choose a folder from the table below. Use the pencil to edit an entry or **Add file → Create new file**. If you lack write access, propose the change from a fork.
2. For a new pattern, copy [the example](example.yml) and use a new filename such as `M5.yml`. The filename provides the stable ID, and the folder determines the type. Leave existing IDs intact so links continue to work. For revisions, update the version. Use a short title and optional search tags.
3. Write one triple per line in `triples`. End each with a space and a period. Reuse identifiers deliberately. Reference required patterns by ID and include only additional triples. Define any new terms in the same file. See [settings](settings.yml) for shared vocabulary and prefixes.
4. Choose **Commit changes** and propose the change on a new branch. Open a pull request. Include the modeling purpose, intended joins, the CCO release or commit you used, and an inference a reviewer should check.
5. In the pull request's **Checks** area, open the workflow run. Download the `website-preview` artifact, unzip it and open `design-patterns/index.html` in a browser. Check the pattern alone and in combination. The artifact is available for 14 days after a successful build. An outside contributor's workflow may need a maintainer to authorize its first run.
6. Ask a CCO reviewer to confirm the modeling. A merge to `main` triggers the site build. Confirm the published URL and the contributor's expected graph. To reverse a content change, revert its pull request and review the regenerated preview.

| Folder | Type | Default |
|---|---|---|
| `catalog/measurement` | Measurement | M1 |
| `catalog/space` | Geospatial | S1 |
| `catalog/information` | Information & roles | P1 |
| `catalog/grounding` | Dispositions and their grounds | R1 |

## An example contribution

Copy `example.yml` into `catalog/measurement/M5.yml`. It contributes a second result for the same lattice structure by importing M1, reusing `ex:structure` and introducing `ex:secondResult`. You should see two results, one lattice structure and one crystal. The assertions alone do not establish that separate measurement processes occurred. This demonstration file is outside the catalog until you intentionally submit it.

- Use prefixed names, `a` for type, decimals or integers, true/false, or a double-quoted string with an optional language or XSD datatype. The accepted syntax is a small, line-oriented subset of Turtle. Avoid blank nodes, lists, multiline strings, abbreviations for repeated subjects and inline comments.
- Each entry under `terms` is a three-item array of label, vocabulary and kind. Kinds are `class`, `instance` and `relation`. Use `Example` for proposed terms or illustrative individuals. Reserve `CCO` and `BFO` for verified identifiers in those vocabularies. Check all additions against the intended version. Record the release behind the vocabulary in the source field in `settings.yml`.
- Use `requires: []` for an independent example. Shared identifiers join automatically. Equal labels alone never merge nodes. Shared metadata must agree wherever a term is defined. Move reusable term declarations into `settings.yml` if several patterns rely on them.
- To add a new type, add its title, description, ID and default pattern under `families` in `settings.yml` and give it a matching catalog folder. To add an external namespace, review its prefix and source once in settings. New layouts or interactions are developer work.

## Review and publishing

The automated checks cover file names, duplicate fields, term declarations, triple syntax, term roles, default entries and dependency errors. Reviewers own intended meaning, domain and range, inferences, term status and consistency with the released OWL. Review changes to the workflow and renderer separately from routine content changes. The renderer and build scripts are shared. Keep one authoritative source for each pattern and snapshot it with each release.

The address bar on the website records the explicit pattern IDs. To link to a combination, select the patterns and copy the URL. `design-patterns/#M3+S1` opens the measurement with number and unit plus the location record. It follows the current catalog, so retain the release commit for exact historical reproducibility.

## Build locally

From the repository root, follow the build and test commands in [the maintainer guide](../README.md). The integrated page builds into `dist/design-patterns/index.html`. A separate offline copy can be generated with `python patterns/build.py --out preview.html`. The page uses the bundled Dagre layout engine and its Graphlib dependency with the MIT notice in `app/DAGRE-LICENSE.txt`.
