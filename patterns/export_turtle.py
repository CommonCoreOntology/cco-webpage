"""Export the current catalog with the same Turtle serializer used by the website."""
import argparse
import csv
import io
import json
from pathlib import Path
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from rdflib import Graph

if __package__:
    from .build import ROOT, catalog
else:
    from build import ROOT, catalog


def documents(data, profiles=('11',)):
    """Evaluate all patterns in one Node process, with the catalog on stdin."""
    program = """
const E=require('./app/composer.js')(JSON.parse(require('node:fs').readFileSync(0,'utf8')));
const docs={};
for(const profile of process.argv.slice(1)){
  const output=docs[profile]={};
  for(const id of Object.keys(E.examples)){
    output[id]=E.turtle({...E.create(id),profile});
  }
  let state=E.create('salt',true,{profile});
  for(const id of Object.keys(E.salt.actions))state=E.add(state,id);
  output.salt=E.turtle(state);
}
process.stdout.write(JSON.stringify(docs));
"""
    job = subprocess.run(['node', '-e', program, *profiles], cwd=ROOT, check=True,
                         input=json.dumps(data).encode(), stdout=subprocess.PIPE)
    return json.loads(job.stdout)


def export(path):
    data = catalog()['composer']
    docs = documents(data)['11']
    entries = data['catalog']['examples']
    if set(docs) != set(entries) | {'salt'}:
        raise ValueError("Pattern inventory differs from the Turtle export")
    index = io.StringIO()
    rows = csv.writer(index)
    rows.writerow(['ID', 'Title', 'Family', 'File', 'Triples'])
    files = {}
    for key, text in docs.items():
        graph = Graph().parse(data=text, format='turtle')
        if not graph:
            raise ValueError('Empty pattern '+key)
        if key == 'salt':
            name = 'walkthrough/CCO-salt.ttl'
            title, family = 'Salt crystal (complete walkthrough)', 'grounding'
        else:
            title, family = entries[key]['title'], entries[key]['family']
            name = f'{family}/CCO-{key}.ttl'
        files[name] = text
        rows.writerow([key, title, data['catalog']['families'][family], name, len(graph)])
    files['index.csv'] = index.getvalue()
    files['README.txt'] = (
        'CCO Design Pattern Composer\n\n'
        'Each catalog file contains one complete pattern with its prerequisites. '
        'The walkthrough folder contains the salt crystal with all steps selected.\n'
        'These examples use the proposed CCO 3.0 measurement and geospatial terms. '
        'The example.org identifiers denote local examples. Names are RDF labels.\n'
        'Read files individually. Combining unrelated examples can give shared '
        'identifiers additional assertions. To compose compatible patterns, '
        'make your selections in the Composer and use Save TTL.\n'
        'https://commoncoreontology.github.io/cco-webpage/design-patterns/\n')
    with ZipFile(path, 'w') as archive:
        for name in sorted(files):
            archive.writestr(ZipInfo(name), files[name].encode('utf-8'), compress_type=ZIP_DEFLATED)
    print(f'Exported {len(entries)} patterns and the complete salt walkthrough to {path}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    export(parser.parse_args().archive)
