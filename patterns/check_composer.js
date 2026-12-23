'use strict';
const assert = require('node:assert/strict');
const E = require('./app/composer.js')(JSON.parse(require('node:fs').readFileSync(0, 'utf8')));
const restore = s => assert.deepEqual(E.read(E.save(s)), s);
for (const [id, recipe] of Object.entries(E.examples)) {
  const complete = E.read('#' + id);
  const steps = E.flat(complete.items);
  assert.deepEqual(steps, recipe.expanded, id);
  let guided = E.create(id, true);
  for (let i = 0; i < steps.length; i++) {
    const next = E.next(guided)[0];
    assert.ok(steps.includes(next), id + ' missing suggestion ' + next);
    guided = E.add(guided, next);
  }
  assert.deepEqual(E.statements(guided.items), E.statements(complete.items), id);
  restore(guided);
  for (const profile of ['00','01','10','11']) {
    const state = {...complete, profile, types:true};
    const g = E.graph(state);
    assert.equal(new Set(g.nodes.map(n => n.id)).size, g.nodes.length);
    for (const e of g.edges) {
      assert.ok(g.byId.has(e.from) && g.byId.has(e.to));
      assert.ok(!e.dashed && !/\b(some|all)\b/i.test(e.label));
      if (e.isType) {
        assert.equal(e.label, 'type');
        assert.equal(g.byId.get(e.from).kind, 'instance');
        assert.equal(g.byId.get(e.to).kind, 'class');
      }
      if (e.qual === 'only') assert.ok(g.byId.get(e.to).anonymous);
    }
    restore(state);
  }
  for (const key of complete.items) {
    const removed = E.remove(complete, key);
    assert.deepEqual(removed.items, complete.items.filter(k => !E.closure(k).includes(key)));
    restore(removed);
  }
}
// Keep bookmarks from the initial free-selection catalog working in either order.
const old = ['M1', 'M2', 'M3', 'M4', 'R1', 'P1', 'S1', 'S2'];
for (let n = 1; n < (1 << old.length); n++) {
  const subset = old.filter((_, i) => n & (1 << i));
  for (const ids of [subset, [...subset].reverse()]) {
    const s = E.read('#' + ids.join('+'));
    assert.deepEqual(s.items, [...new Set(ids.flatMap(id => E.closure(id)))]);
    restore(s);
  }
}
assert.equal(E.available(E.create('M1'), 'P1'), false);
const joined = E.read('#G20+G19');
assert.equal(E.graph(joined).nodes.filter(n => n.id === 'ex:gdcSpain').length, 1);
assert.ok(E.graph(E.remove(joined, 'G19')).byId.has('ex:gdcSpain'));
let salt = E.create('salt', true);
for (let i = 1; i <= 18; i++) {
  assert.ok(E.next(salt).includes('K' + i));
  salt = E.add(salt, 'K' + i);
  restore(salt);
}
const retained = E.graph(E.remove(salt, 'K9'));
assert.ok(retained.byId.has('2.80') && retained.byId.has('cco:ont00001478'));
assert.equal(retained.byId.has('ex:saltRepeat'), false);
assert.throws(() => E.read('#unknown'));

// Altitude depends on the site and Earth. The vertical reference belongs to
// the measurement. The material planet is distinct from the U1 story setting.
const altitude = {...E.read('#A306'), types:true};
const survey = E.graph(altitude);
const targets = (source, predicate) => survey.edges
  .filter(e => e.from === source && e.property === predicate).map(e => e.to).sort();
assert.equal(survey.byId.get('ex:opEarth').label, 'Earth');
assert.deepEqual(targets('ex:opEarth', 'a'), ['bfo:0000040']);
assert.deepEqual(targets('ex:opSeaLevel', 'a'), ['cco:ont00000722']);
assert.ok(!survey.byId.has('ur:earth') && !survey.byId.has('cco:ont00000787'));
assert.ok(targets('ex:opLowGround', 'owl:differentFrom').includes('ex:opHighGround'));
for (const side of ['Low', 'High']) {
  const id = 'ex:op' + side;
  assert.deepEqual(targets(id+'Altitude', 'a'), ['cco:ont00002101']);
  assert.deepEqual(targets(id+'Altitude', 'bfo:0000195'), ['ex:opEarth', id+'Ground']);
  assert.deepEqual(targets(id+'Reading', 'cco:ont00001966'), [id+'Altitude']);
  assert.deepEqual(targets(id+'Reading', 'cco:ont00001808'), [id+'Point','ex:opSeaLevel']);
  assert.deepEqual(targets(id+'Point', 'a'), ['bfo:0000147']);
  assert.deepEqual(targets(id+'Ground', 'cco:ont00001855'), [id+'Point']);
  assert.ok(!survey.byId.has(id+'Gap'));
}
const oldLayout = {'ex:opLowGap':{x:20,y:30}, 'cco:ont00000787':{x:-100,y:5},
                   'ex:opLowGround':{x:200,y:160}};
assert.deepEqual(E.read(E.save({...altitude,positions:oldLayout})).positions,
                 {'ex:opLowGround':oldLayout['ex:opLowGround']});
// A partial graph using a retired gap assertion cannot be silently reinterpreted.
const partial = {...altitude,walk:true,items:['A303','A304','A306.1','A306.5']};
restore(partial);
for (const n of [2,3,4,9,10,11]) {
  assert.throws(() => E.read(E.save({...partial,items:[...partial.items,'A306.'+n]})));
}
