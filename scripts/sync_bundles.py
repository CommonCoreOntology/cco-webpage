"""Verify the CCO release catalog and its assets before updating the offline site input."""
import argparse
from datetime import date
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from zipfile import ZipFile, BadZipFile

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
TARGET = CONTENT / 'bundle-release.json'
BASE = 'https://github.com/CommonCoreOntology/CommonCoreOntologies/releases/download/v3.0/'
CATALOG = 'CCO-3.0-catalog.json'
SHA = re.compile('[a-f0-9]{64}')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(raw):
    return sha256(raw).hexdigest()


def unique(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), 'Duplicate JSON key')
    return obj


def parse(raw):
    return json.loads(raw, object_pairs_hook=unique)


def checked_catalog(data):
    """Check the exact release contract both at sync time and in offline builds."""
    require(data['version'] == '3.0' and data['default'] == 'Core' and data['schema'] == 1,
            'Expected the CCO 3.0 catalog with Core first')
    require(date.fromisoformat(data['date']).isoformat() == data['date'], 'Invalid release date')
    preview = parse((CONTENT/'bundle-preview.json').read_bytes())
    known = {p['id']:p for p in preview['profiles']}
    ids = [p['id'] for p in data['profiles']]
    require(ids and ids[0] == 'Core' and len(ids) == len(set(ids)) and set(ids) <= known.keys(),
            'Missing Core, duplicate or unsupported bundle')
    require([r['id'] for r in data['published']] == ids, 'Profile and release rows disagree')
    parts = set()
    for p,record in zip(data['profiles'], data['published']):
        key = p['id']
        expected = known[key]
        require(p['kind'] == expected['kind'] and p['icon'] in preview['icons'] and
                p['parts'] == expected['parts'] == record['closure'], 'Unexpected components for '+key)
        require(all(isinstance(p[f], str) and p[f].strip() for f in ('name','note','task','keywords')),
                'Missing text for '+key)
        if p['kind'] == 'external':
            source = p['parts'][2]
            require(data['pins'][source] == preview['pins'][source], 'Review the new publisher pin for '+source)
        parts.update(p['parts'])
        stem = 'CCO-3.0-'+key
        require(record['version']=='3.0' and record['state']=='approved' and record['maintainer'].strip(),
                'Unapproved release row '+key)
        require(record['filename']==stem+'.zip' and record['url']==BASE+stem+'.zip' and
                record['manifest']==BASE+stem+'.manifest.json', 'Unexpected asset URL for '+key)
        require(SHA.fullmatch(record['sha256']) and SHA.fullmatch(record['manifestSHA256']),
                'Missing digest for '+key)
    require(parts == data['index'].keys() and parts <= data['sources'].keys(), 'Search coverage mismatch')
    require(isinstance(data['prefixes'], dict), 'Missing search prefixes')
    for part, rows in data['index'].items():
        require(rows and all(len(row)==5 and all(isinstance(s,str) for s in row[:3]) and
                isinstance(row[3],list) and all(isinstance(s,str) for s in row[3]) and row[4] in (0,1)
                for row in rows), 'Invalid search records for '+part)
    return data


def asset(name, directory, limit):
    # All names have already been matched against the expected tag and fixed URL format.
    if directory:
        path = directory / name
        require(path.is_file() and not path.is_symlink(), 'Missing local asset '+name)
        with path.open('rb') as f:
            raw = f.read(limit+1)
    else:
        with urlopen(Request(BASE+name, headers={'User-Agent':'CCO website release sync'}), timeout=90) as response:
            require(response.status == 200 and urlsplit(response.geturl()).scheme == 'https', 'Expected HTTPS')
            raw = response.read(limit+1)
    require(0 < len(raw) <= limit, 'Empty or oversized asset '+name)
    return raw


def verify(expected, directory=None):
    require(SHA.fullmatch(expected), 'Provide the catalog SHA-256 from the reviewed release export')
    raw = asset(CATALOG, directory, 16_000_000)
    require(digest(raw) == expected, 'Catalog SHA-256 mismatch')
    data = checked_catalog(parse(raw))
    reference = None
    for row in data['published']:
        key = row['id']
        side = asset(row['manifest'].split('/')[-1], directory, 2_000_000)
        require(digest(side) == row['manifestSHA256'], 'Manifest SHA-256 mismatch for '+key)
        manifest = parse(side)
        require(all(row[k]==manifest[k] for k in
                    ('id','version','url','filename','manifest','sha256','maintainer','closure','state')),
                'Catalog differs from manifest for '+key)
        require(manifest['tests']=='passed' and manifest['build']=='candidate' and
                manifest['date']==data['date'] and
                manifest['testedDigest']==manifest['approvedDigest']==row['sha256'],
                'Missing approval for tested bytes of '+key)
        package = asset(row['filename'], directory, 128_000_000)
        require(digest(package)==row['sha256'], 'Package SHA-256 mismatch for '+key)
        files = manifest['files']
        with ZipFile(BytesIO(package)) as z:
            names = z.namelist()
            require(len(set(n.casefold() for n in names)) == len(names) and set(names) == files.keys() and
                    sum(item.file_size for item in z.infolist()) <= 512_000_000,
                    'Unexpected ZIP inventory for '+key)
            for name in names:
                require(all(re.fullmatch('[a-zA-Z0-9_][a-zA-Z0-9_.+-]*',s) for s in name.split('/')) and
                        (z.getinfo(name).external_attr >> 16) & 0o170000 != 0o120000 and
                        digest(z.read(name)) == files[name], 'Unexpected ZIP member in '+key)
        shared = {n:h for n,h in files.items() if n in ('AllCoreOntology.ttl','CommonCoreOntologiesMerged.ttl')
                  or n.startswith('modules/')}
        require(len(shared)==14 and 'modules/bfo-core.ttl' in shared and
                {'AllCoreOntology.ttl','CommonCoreOntologiesMerged.ttl'} <= shared.keys(), 'Missing Core files')
        if reference is None:
            reference = shared
        require(shared == reference, 'Different Core in '+key)
    return raw


def store(raw, target):
    # Keep the original bytes and their digest together in one atomic, reviewable snapshot.
    data = b'{"sha256":"'+digest(raw).encode()+b'","catalog":\n'+raw+b'\n}\n'
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as f:
        path = Path(f.name)
        try:
            f.write(data)
            f.close()
            os.replace(path, target)
        finally:
            path.unlink(missing_ok=True)


def load_release(path=TARGET):
    if not path.is_file():
        raise ValueError('The CCO 3.0 release requires a verified bundle catalog. Run scripts/sync_bundles.py.')
    envelope = path.read_bytes()
    header, _, payload = envelope.partition(b'\n')
    require(header.startswith(b'{"sha256":"') and envelope.endswith(b'\n}\n') and
            header == b'{"sha256":"'+digest(payload[:-3]).encode()+b'","catalog":',
            'Catalog snapshot was modified. Repeat the release sync.')
    return checked_catalog(parse(payload[:-3]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sha256', required=True, help='Reviewed SHA-256 of '+CATALOG)
    parser.add_argument('--assets', type=Path, help='Verify the export directory offline without signing off on publication')
    parser.add_argument('--check', action='store_true', help='Verify without writing a snapshot')
    parser.add_argument('--output', type=Path, help='Write to a rehearsal path instead of the live snapshot')
    args = parser.parse_args()
    try:
        if args.output:
            require(args.output.resolve() != TARGET.resolve(), 'Use the online sync to change the live snapshot')
        raw = verify(args.sha256, args.assets)
        print('Verified',len(parse(raw)['published']),'CCO 3.0 bundles, including Core.')
        if not args.check and (args.output or not args.assets):
            target = args.output or TARGET
            store(raw,target)
            print('Wrote',target)
        else:
            print('Verification only. No website changes.')
    except (OSError, ValueError, KeyError, IndexError, TypeError, BadZipFile) as e:
        parser.exit(1, 'Release sync stopped. '+str(e)+'\n')


if __name__ == '__main__':
    main()
