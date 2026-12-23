"""Website contract for the generated bundle preview, without network access."""
from html.parser import HTMLParser
from pathlib import Path
import sys
from unittest.mock import patch
from jinja2 import Environment, FileSystemLoader
import json
import re
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.bundle_pages import context
from scripts import sync_bundles as sync

TEMPLATES = ROOT / 'templates'
ENV = Environment(loader=FileSystemLoader(TEMPLATES), autoescape=True)

RELEASES = json.loads((ROOT / 'content/releases.json').read_text())
GEO = {'AdministrativeRegions':11, 'LandUseAndSettlement':5,
       'SpatialReferenceCatalog':7, 'SpecializedGeometryAndFrames':4}
SINGLE = set(GEO) | {'UnitsOfMeasure', 'Barcode', 'FamilialRelations', 'ModalRelations'}
MAPPINGS = {'QUDT':'QUDT', 'GistMeasurements':'Gist', 'GeoSPARQL':'GeoSPARQL', 'RCC8':'GeoSPARQL'}


class Links(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.rows, self.opened, self.urls, self.downloads, self.choices = [], [], [], [], []
        self.feed(text)

    def handle_starttag(self, tag, pairs):
        a = dict(pairs)
        if tag == 'details' and 'data-key' in a:
            self.rows.append(a['data-key'])
            if 'open' in a:
                self.opened.append(a['data-key'])
        if tag == 'a':
            self.urls.append(a['href'])
            if 'download' in a or 'bf-download' in a.get('class','').split():
                self.downloads.append(a['href'])
            if 'data-bundle' in a:
                self.choices.append((a['data-bundle'], a['href']))


class BundleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bundles = context(RELEASES)
        picker = ENV.get_template('cco-bundle-finder.html').render(**cls.bundles)
        cls.chooser = Links(picker)
        cls.search_js = re.search(r"<script>(.*?)</script>", picker, re.S)[1]
        cls.map = Links(ENV.get_template('ontology-map.html').render(**cls.bundles))
        cls.data = json.loads(re.search(r'id="cco-finder-data">([^<]+)</script>', picker)[1])
        cls.index = cls.data['index']
        cls.rows = {p['id']:p['parts'] for p in cls.data['profiles']}

    def test_default_and_archive(self):
        self.assertEqual(self.chooser.opened, ['Core'])
        self.assertEqual(self.chooser.rows[:2], ['Core','Archive22'])
        self.assertCountEqual(self.chooser.rows, self.rows.keys())
        self.assertEqual(self.rows['Core'], ['Core','BFO'])
        self.assertEqual(self.rows['Archive22'], ['Archive22'])
        for release in RELEASES['releases']:
            if release['version'] != self.data['version']:
                for entry in release['files']:
                    self.assertIn(entry['url'], self.chooser.urls)

    def test_exact_choices(self):
        if self.bundles['bundle_preview']:
            self.assertEqual(set(self.rows), SINGLE | set(MAPPINGS) | {'Standard','Core','Archive22','SpatialRelations'})
        else:
            assets = self.bundles['bundle_links']
            self.assertEqual(set(self.rows), set(assets) | {'Archive22'})
            self.assertCountEqual(self.chooser.downloads, [a['url'] for a in assets.values()])
        for k in (SINGLE | set(MAPPINGS)) & self.rows.keys():
            self.assertEqual(self.rows[k], ['Core', 'BFO', MAPPINGS.get(k,k)])
        if 'Standard' in self.rows:
            self.assertCountEqual(self.rows['Standard'], ['Core','BFO','UnitsOfMeasure',*GEO,'WKTCompatibility'])
        for parts in self.rows.values():
            for k in parts:
                self.assertTrue(self.index[k])

    def test_preview_identifiers(self):
        if not self.bundles['bundle_preview']:
            self.skipTest('These expectations belong to the 3.0 review period')
        core, archive = ({r[0]: r[1:] for r in self.index[part]} for part in ('Core', 'Archive22'))
        for old, new, label in [
            ('00787', '02101', 'Altitude'), ('00161', '02102', 'Coordinate System Axis'),
            ('00365', '02103', 'x-Axis'), ('00801', '02104', 'y-Axis'), ('00163', '02105', 'z-Axis')
        ]:
            former, replacement = 'cco:ont000'+old, 'cco:ont000'+new
            self.assertEqual(archive[former], [label, 'Class', [], 0])
            self.assertEqual(core[replacement], [label, 'Class', [], 0])
            self.assertNotIn(replacement, archive)
            self.assertNotIn(former, core)
        self.assertNotIn('cco:ont00002096', core)
        for key, label in [('cco:ont00002085', 'has qualitative ground'),
                           ('cco:ont00002086', 'is qualitative ground of')]:
            self.assertEqual(core[key][:2], [label, 'Relation'])
            self.assertFalse(core[key][-1])
            self.assertNotIn(key, archive)

    def test_separate_spatial_proposal(self):
        if not self.bundles['bundle_preview']:
            self.skipTest('These expectations belong to the 3.0 review period')
        registered = json.loads((ROOT/'content/bundle-preview.json').read_text())['profiles']
        self.assertEqual(len(registered), 14)
        self.assertNotIn('SpatialRelations', {r['id'] for r in registered})
        self.assertEqual(self.rows['SpatialRelations'], ['SpatialRelations'])
        self.assertIn('../extensions/#project-spatial-relations', self.chooser.urls)
        moved = {f'cco:ont{i:08}' for i in (1791,1796,1797,1827,1838,1909,1931,1989)}
        retained = {f'cco:ont{i:08}' for i in (1810,1855,1944)}
        records = self.index['SpatialRelations']
        self.assertEqual(len(records), 8)
        self.assertEqual({r[0] for r in records}, moved)
        self.assertTrue(all(r[2]=='Relation' and not r[4] for r in records))
        core = {r[0] for r in self.index['Core']}
        self.assertFalse(core & moved)
        self.assertTrue(retained <= core)
        archive = {r[0]: r for r in self.index['Archive22']}
        for r in records:
            self.assertEqual(archive[r[0]], r)
        # MRO has its own namespace. The eight source properties have distinct counterparts.
        self.assertTrue({k.replace('cco:', 'mro:') for k in moved} <=
                        {r[0] for r in self.index['ModalRelations']})

    @unittest.skipUnless(shutil.which("node"), "Node is required to run the search interface")
    def test_preview_search_results(self):
        if not self.bundles['bundle_preview']:
            self.skipTest('These expectations belong to the 3.0 review period')
        # Run the rendered picker so membership tests also exercise ranking and filtering.
        test = r"""
const assert = require('node:assert/strict');
const data = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const search = module.exports.setup(data);
// The picker opens the top result in each of its two panes independently.
const firstCCO = q => search(q).find(r => r.p.kind !== 'external');
const owners = id => search(id).filter(r => r.hits.some(t => t.id === id)).map(r => r.p.id);
for (const [id] of data.index.SpatialRelations)
  assert.deepEqual(owners(id), ['SpatialRelations', 'Archive22'], id);
for (const n of [2085, 2086, 2101, 2102, 2103, 2104, 2105])
  assert.deepEqual(owners('cco:ont0000' + n), ['Core'], String(n));
assert.deepEqual(owners('cco:ont00002096'), []);
for (const label of ['has qualitative ground', 'is qualitative ground of', 'Altitude', 'x-Axis']) {
  const first = firstCCO(label);
  assert.equal(first.p.id, 'Core', label);
  assert.equal(first.hits[0].name, label);
}
assert.equal(firstCCO('externally connects with').p.id, 'SpatialRelations');
"""
        subprocess.run(['node', '-e', self.search_js + '\n' + test],
                       input=json.dumps(self.data), check=True, text=True)

    def test_terms_stay_in_their_own_groups(self):
        ids = {k:{r[0] for r in rows} for k,rows in self.index.items()}
        if 'UnitsOfMeasure' in ids:
            self.assertEqual(len(ids['UnitsOfMeasure']), 174)
            self.assertEqual(sum(row[2]=='Individual' for row in self.index['UnitsOfMeasure']), 141)
        geo = GEO.keys() & ids.keys()
        for k in geo:
            self.assertEqual(len(ids[k]), GEO[k])
        self.assertEqual(len(set().union(*(ids[k] for k in geo))), sum(GEO[k] for k in geo))
        self.assertIn('cco:ont00000120', ids['Core'])  # Measurement Unit
        self.assertIn('bfo:0000144', ids['Core'])  # Process Profile is supplied by Event.
        self.assertFalse(ids['Core'] & ids['BFO'])
        for part in (GEO.keys() | {'UnitsOfMeasure'}) & ids.keys():
            self.assertFalse(ids['Core'] & ids[part])
        for key,term in [('AdministrativeRegions','00887'), ('LandUseAndSettlement','00400'),
                         ('UnitsOfMeasure','01525')]:
            if key in ids:
                self.assertIn('cco:ont000'+term, ids[key] & ids['Archive22'])

    def test_map_and_finder(self):
        self.assertIn('../downloads/#bundles', self.map.urls)
        self.assertIn('#modules', self.map.urls)
        self.assertIn('../ontology-map/#imports', self.chooser.urls)
        self.assertIn('../ontology-map/#modules', self.chooser.urls)
        self.assertIn('../extensions/', self.chooser.urls)
        expected = {'Old': '../downloads/#cco-2.2'}
        if 'UnitsOfMeasure' in self.rows:
            expected['UnitsOfMeasure'] = '../downloads/#cco-3.0/UnitsOfMeasure'
        self.assertCountEqual(self.map.choices, expected.items())
        self.assertFalse(self.map.rows)
        self.assertCountEqual(self.chooser.rows, self.rows)

    def test_review_period(self):
        if RELEASES['latest']['version'] != '2.2':
            self.assertTrue(self.chooser.downloads)
            return
        self.assertEqual(self.chooser.downloads+self.map.downloads, [])
        for url in self.map.urls+self.chooser.urls:
            self.assertNotRegex(url, r'(?i)(/download/v3[.]|CCO-3[.]0-|manifest[.]json|^assets/|^file:|^data:)')


class PublishedCatalog(unittest.TestCase):
    """In-memory test assets never leave the test process or go in website builds."""
    def setUp(self):
        from io import BytesIO
        from zipfile import ZipFile
        self.catalog = json.loads((ROOT/'content/bundle-preview.json').read_text())
        self.catalog.update(schema=1,date="2099-01-01",default="Core")
        del self.catalog['icons']
        del self.catalog['index']['Archive22']
        self.files = {}
        for p in self.catalog['profiles']:
            key = p['id']
            name = 'CCO-3.0-'+key
            package = BytesIO()
            members = ['AllCoreOntology.ttl', 'CommonCoreOntologiesMerged.ttl', 'modules/bfo-core.ttl']
            members.extend('modules/fixture%d.ttl'%i for i in range(11))
            with ZipFile(package, 'w') as z:
                for filename in members:
                    z.writestr(filename, b'fixture')
            self.files[name+'.zip'] = package.getvalue()
            h = sync.digest(package.getvalue())
            row = dict(id=key,version='3.0',url=sync.BASE+name+'.zip',filename=name+'.zip',
                       manifest=sync.BASE+name+'.manifest.json',sha256=h,maintainer='Fixture',
                       closure=p['parts'],state='approved')
            manifest = dict(row,date=self.catalog['date'],tests='passed',build='candidate',
                            testedDigest=h,approvedDigest=h,files={n:sync.digest(b'fixture') for n in members})
            side = self.files[name+'.manifest.json'] = json.dumps(manifest).encode()
            self.catalog['published'].append(dict(row,manifestSHA256=sync.digest(side)))
        self.release = dict(latest={'version':'3.0'}, releases=[
            dict(version='3.0',date=self.catalog['date']), *[r for r in RELEASES['releases'] if r['version']!='3.0']])

    def select(self, keys):
        for field in ('profiles','published'):
            self.catalog[field] = [r for r in self.catalog[field] if r['id'] in keys]
        active = {part for p in self.catalog['profiles'] for part in p['parts']}
        self.catalog['index'] = {k:v for k,v in self.catalog['index'].items() if k in active}

    def verify(self):
        raw = self.files[sync.CATALOG] = json.dumps(self.catalog).encode()
        with patch.object(sync,'asset',side_effect=lambda n,*args:self.files[n]):
            return sync.verify(sync.digest(raw))

    def render(self):
        data = json.loads(self.verify())
        with patch('scripts.bundle_pages.load_release',return_value=data):
            ctx = context(self.release)
        picker = Links(ENV.get_template('cco-bundle-finder.html').render(**ctx))
        tree = Links(ENV.get_template('ontology-map.html').render(**ctx))
        self.assertNotIn('SpatialRelations', picker.rows)
        self.assertNotIn('SpatialRelations', ctx['bundle_data']['index'])
        self.assertEqual(picker.opened,['Core'])
        self.assertEqual(picker.rows[:2],['Core','Archive22'])
        self.assertIn('../downloads/#bundles', tree.urls)
        self.assertFalse(tree.rows)
        self.assertCountEqual(picker.rows, [*ctx['bundle_links'], 'Archive22'])
        self.assertCountEqual([k for k, _ in tree.choices], (set(ctx['bundle_links']) & {'UnitsOfMeasure'}) | {'Old'})
        self.assertCountEqual(picker.downloads,[a['url'] for a in data['published']])
        return picker, tree

    def test_full_catalog(self):
        picker, _ = self.render()
        self.assertEqual(len(picker.downloads),14)

    def test_core_only(self):
        self.select({'Core'})
        picker, tree = self.render()
        self.assertEqual(picker.rows,['Core','Archive22'])
        self.assertFalse(any('/Standard' in u or '/UnitsOfMeasure' in u for u in tree.urls))

    def test_partial_catalog(self):
        self.select({'Core','UnitsOfMeasure','RCC8'})
        picker, _ = self.render()
        self.assertEqual(picker.rows,['Core','Archive22','UnitsOfMeasure','RCC8'])

    def test_missing_core_or_unapproved(self):
        self.select({'Core','QUDT'})
        self.catalog['published'][1]['state']='pending'
        with self.assertRaisesRegex(ValueError,'Unapproved'):
            self.verify()
        self.select({'QUDT'})
        with self.assertRaisesRegex(ValueError,'Missing Core'):
            self.verify()

    def test_foreign_url(self):
        self.select({'Core'})
        self.catalog['published'][0]['url'] = 'https://example.invalid/Core.zip'
        with self.assertRaisesRegex(ValueError,'asset URL'):
            self.verify()

    def test_replaced_files(self):
        self.select({'Core'})
        for name in ('CCO-3.0-Core.zip','CCO-3.0-Core.manifest.json'):
            with patch.dict(self.files,{name:b'changed'}):
                with self.assertRaisesRegex(ValueError,'SHA-256 mismatch'):
                    self.verify()
        with patch.object(sync,'asset',return_value=b'changed'):
            with self.assertRaisesRegex(ValueError,'Catalog SHA-256 mismatch'):
                sync.verify('0'*64)

    def test_snapshot_integrity(self):
        from tempfile import TemporaryDirectory
        self.select({'Core'})
        with TemporaryDirectory() as path:
            target = Path(path)/'bundle-release.json'
            sync.store(self.verify(),target)
            self.assertEqual(sync.load_release(target)['default'],'Core')
            target.write_bytes(target.read_bytes().replace(b'Core',b'Else'))
            with self.assertRaisesRegex(ValueError,'modified'):
                sync.load_release(target)
