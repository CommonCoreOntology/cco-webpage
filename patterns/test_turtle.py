"""Check exported RDF independently of the editor's SVG and display options."""
import json
import subprocess
import unittest

from rdflib import BNode, Graph, Literal, Namespace, OWL, RDF, RDFS, XSD

from build import ROOT, catalog
from export_turtle import documents


class TurtleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        compiled = catalog()
        cls.data = compiled['composer']
        cls.blocks = {r['id']: r for r in compiled['blocks']}
        cls.prefixes = compiled['namespaces']
        cls.ns = {k: Namespace(v) for k, v in cls.prefixes.items()}
        cls.docs = documents(cls.data, ['00', '01', '10', '11'])

    def parse(self, key, profile='11'):
        return Graph().parse(data=self.docs[profile][key], format='turtle')

    def test_all_patterns_and_profiles(self):
        header = ''.join(f'@prefix {k}: <{ns}> .\n' for k, ns in self.prefixes.items())
        for profile, docs in self.docs.items():
            self.assertEqual(set(docs), set(self.blocks) | {'salt'})
            projection = {k: v[0] for bit, settings in zip(profile, self.data['profiles'].values())
                          if bit == '1' for k, v in settings['terms'].items()}
            for key in docs:
                with self.subTest(pattern=key, profile=profile):
                    result = self.parse(key, profile)
                    self.assertTrue(len(result))
                    if key == 'salt' or self.blocks[key]['family'] == 'modal':
                        continue
                    # Resolve dependencies using the Python catalog. Flat recipes
                    # must match exactly after removing presentation labels.
                    pending, ids = [key], set()
                    while pending:
                        name = pending.pop()
                        if name not in ids:
                            ids.add(name)
                            pending.extend(self.blocks[name]['requires'])
                    flat = [' '.join(projection.get(x, x) for x in row)+' .\n'
                            for name in ids for row in self.blocks[name]['triples']]
                    expected = Graph().parse(data=header+''.join(flat), format='turtle')
                    result.remove((None, RDFS.label, None))
                    self.assertEqual(set(result), set(expected))

    def test_anonymous_person(self):
        g = self.parse('U1')
        c, u, b = self.ns['cco'], self.ns['ur'], self.ns['bfo']
        restriction, = list(g.subjects(OWL.onProperty, c.ont00001982))
        self.assertIn((u.heroText, RDF.type, restriction), g)
        self.assertFalse(list(g.objects(u.heroText, c.ont00001982)))
        filler = g.value(restriction, OWL.allValuesFrom)
        self.assertIsInstance(filler, BNode)
        parts = set(g.items(g.value(filler, OWL.intersectionOf)))
        self.assertEqual(len(parts), 5)
        self.assertIn(c.ont00001262, parts)
        self.assertEqual({(g.value(p, OWL.onProperty), q, v) for p in parts
                          for q in (OWL.hasValue, OWL.someValuesFrom) for v in g.objects(p, q)},
                         {(b['0000196'], OWL.someValuesFrom, u.SuperStrength),
                          (b['0000196'], OWL.someValuesFrom, u.Flight),
                          (c.ont00001917, OWL.someValuesFrom, u.Comic),
                          (b['0000171'], OWL.hasValue, u.earth)})
        self.assertFalse(list(g.subjects(RDF.type, c.ont00001262)))
        self.assertFalse(list(g.subjects(RDF.type, filler)))

    def test_nested_and_shared_expressions(self):
        g, u = self.parse('U2'), self.ns['ur']
        world, = [g.value(r, OWL.allValuesFrom) for r in g.objects(u.worldText, RDF.type)
                  if (r, RDF.type, OWL.Restriction) in g]
        self.assertIsInstance(world, BNode)
        self.assertTrue(list(g.subjects(OWL.someValuesFrom, world)))
        g = self.parse('U5')
        car_class, = g.objects(None, OWL.allValuesFrom)
        self.assertIn((u.car, RDF.type, car_class), g)
        instant, = self.parse('U8').objects(None, OWL.hasValue)
        self.assertEqual(instant.datatype, XSD.dateTime)

    def test_salt_and_projection(self):
        c, e, b, m = (self.ns[k] for k in ('cco','ex','bfo','m'))
        g = self.parse('salt')
        self.assertIn((e.crystal, RDF.type, b['0000040']), g)
        self.assertEqual(g.value(e.report, c.ont00002090), Literal('2.80', datatype=XSD.decimal))
        self.assertEqual(g.value(e.report, c.ont00002089), c.ont00001478)
        self.assertIn((e.report, RDF.type, m.MeasurementValueReport), self.parse('salt', '00'))
        self.assertNotIn((e.report, RDF.type, m.MeasurementValueReport), g)

    def test_composition_edits_and_literal_escaping(self):
        js = r"""
const E = require('./app/composer.js')(JSON.parse(require('node:fs').readFileSync(0,'utf8')));
const s = E.read('#G20+G19');
const seed = E.create('salt', true);
const key = E.candidates(seed).find(x => x.code==='BE01' && x.matches[1].includes('ex:crystal')).key;
const custom = E.bind(seed, key, ['+Sample "A" \\ Å', 'ex:crystal']);
const walk = E.add(E.create('U1', true), 'U1.1');
const overview = E.read('#A306');
const result = [s, E.remove(E.remove(s,'G19'),'G5'), seed, custom, E.read(E.save(custom)),
                walk, overview, {...overview,types:true,fullExample:true}].map(E.turtle);
process.stdout.write(JSON.stringify(result));
"""
        job = subprocess.run(['node','-e',js], cwd=ROOT, input=json.dumps(self.data).encode(),
                             stdout=subprocess.PIPE, check=True)
        docs = json.loads(job.stdout)
        self.assertEqual(docs[3], docs[4])
        self.assertEqual(docs[6], docs[7])
        both, after, seed, custom, _, walk, *_ = (Graph().parse(data=d, format='turtle') for d in docs)
        ex, b = self.ns['ex'], self.ns['bfo']
        self.assertTrue(set(after) < set(both))
        self.assertEqual(set(after), set(self.parse('G20')))
        self.assertIn((ex.crystal, RDF.type, b['0000040']), seed)
        self.assertIn((ex.local_1_0, RDFS.label, Literal('Sample "A" \\ Å')), custom)
        self.assertIn((ex.local_1_0, b['0000197'], ex.crystal), custom)
        self.assertTrue(list(walk.subjects(RDFS.subClassOf, self.ns['cco'].ont00001262)))
