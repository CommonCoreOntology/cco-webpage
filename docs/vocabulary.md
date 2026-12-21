# Vocabulary index for CCO 2.2

The [tagged release](https://github.com/CommonCoreOntology/CommonCoreOntologies/releases/tag/v2.2) supplies the English names, definitions, synonyms, symbols, acronyms, named links, examples and scope notes. The [merged file](https://github.com/CommonCoreOntology/CommonCoreOntologies/blob/v2.2/src/cco-merged/CommonCoreOntologiesMerged.ttl) matches the published merged release file byte for byte. Its SHA-256 is `a9453382b25b40781c181d6ba44981f228abb76d90d548846713adba9baadb42`. Each of the eleven module sources also matches the corresponding released module.

The CCO namespace contains 1,915 active terms. These comprise 1,400 classes, 350 named individuals, 137 object properties, four data properties and 24 annotation properties. Seven more data properties bear the explicit OWL deprecation flag. Module assignments use the [is curated in ontology](https://github.com/CommonCoreOntology/CommonCoreOntologies/blob/v2.2/src/cco-modules/ExtendedRelationOntology.ttl#L188) annotation. Each assigned module must declare the same term, label and definition. The [BFO import](https://github.com/CommonCoreOntology/CommonCoreOntologies/blob/v2.2/src/cco-imports/bfo-core.ttl) supplies 76 more terms. The CCO Event Ontology also curates Process Profile under a BFO identifier, bringing the BFO namespace group to 77 records.

The browser presents direct named superclasses, superproperties and asserted types of individuals. It includes named domains, ranges and inverse property links where available. It flags complex domain or range expressions on 31 properties. In 2.2, 18 properties have an anonymous domain, 18 have an anonymous range and five have both. The browser keeps these expressions separate from named links. Listing the members of a union as independent ranges would incorrectly require membership in all of them. See the source for complete OWL expressions and external superproperties. The browser shows no inferred hierarchy.

The release provides no English `skos:definition` for 346 entries, including 345 named individuals and [has altitude value](https://github.com/CommonCoreOntology/CommonCoreOntologies/blob/v2.2/src/cco-merged/CommonCoreOntologiesMerged.ttl#L2526-L2532). The browser marks these gaps and keeps the other metadata visible.

The term browser and site search preserve case for exact matches on SI unit symbols (`ont00001740`) and acronyms (`ont00001753`). The release has 28 such symbols and 89 acronym annotations. An exact symbol takes priority over an acronym, followed by ordinary text matches. For example, `kg` finds Kilogram Measurement Unit and `m` finds Meter Measurement Unit. Capital `M` matches the acronym for Mike Time Zone. Names, synonyms and IRIs remain searchable without regard to case.

## Links from the earlier directory

The [former website index](https://github.com/CommonCoreOntology/cco-webpage/blob/61a7d292584f3df17b85fd7869dc5db51beb1948/docs/classes-and-relations/index.html) supplies 1,699 exact identifier and slug pairs. Resolve IDs first, then use the exact keys in `legacy.json`. All ID and slug pairs were checked. The ID identifies the same resource even in the 35 cases where the current label differs. Of 1,699 identifiers, 1,584 are in the CCO and BFO index. The other 115 retain their earlier names, IRIs and any published definitions in `historical.json`. Of those, 114 are absent from the merged release. The Geospatial module still declares [GeoSPARQL as WKT](https://github.com/CommonCoreOntology/CommonCoreOntologies/blob/v2.2/src/cco-merged/CommonCoreOntologiesMerged.ttl#L2517-L2525) under an external IRI outside the index namespaces. Historical status alone does not imply deprecation.

Among those 115, the [v2.2 extension source files](https://github.com/CommonCoreOntology/CommonCoreOntologies/tree/v2.2/src/cco-extensions) use 22 IRIs in Barcode, 87 in Familial Relations and three in Modal Relation additions. Some of the names have changed since the earlier directory. The other three historical records are Center of Mass, Sensor Modality Function and GeoSPARQL as WKT.

## Rebuild

Run these commands with a local checkout of the tagged ontology repository. Python 3.12 and RDFLib 7.6.0 were used for the verified build.

```sh
python -m pip install rdflib==7.6.0
python scripts/extract_terms.py /path/to/CommonCoreOntologies/src content/terms.json
```

Use the original website checkout at the commit above and append `--legacy /path/to/cco-webpage/docs/classes-and-relations/index.html` to regenerate both migration files. Recheck any term removals, namespace changes and old links before replacing an index for a new release. Use the original CCO redistribution notice and the BFO attribution with the content.

## Release checks

Keep the display release, source IRI and vocabulary together. In `content/releases.json` the first release supplies `mergedSource`, an exact link to the tagged merged file. In `content/vocabulary.json` record that same URL as `source`, the release number, the digest of the merged Turtle file and the digest of the generated index. Check the merged download against the publisher’s checksum manifest and compare it byte for byte with the merged file in the source checkout before recording the values. On macOS, use `shasum -a 256` on the two files.

The site build fails when the release metadata and index differ. A separate check compares module names, CCO and BFO labels and the types of terms used by the composer with the browser data. These checks catch stale inputs. They cannot establish that a draft example follows from a particular OWL release.

When the repository layout changes, update the file paths in `scripts/extract_terms.py` and the tagged source link. Preserve historical records and all existing aliases. Review newly removed terms against the previous public index before publishing.
