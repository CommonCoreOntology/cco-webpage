"""Drive every download, search result and map link from one reviewed selection."""
from .sync_bundles import CONTENT, parse, require, load_release

GROUPS = [
    ('extra', 'CCO extracts', 'Additional CCO terms outside the eleven modules.', [
        ('Measurement', ['UnitsOfMeasure']),
        ('Geography', ['LandUseAndSettlement','AdministrativeRegions','SpatialReferenceCatalog',
                       'SpecializedGeometryAndFrames']),
        ('Separate proposal', ['SpatialRelations']),
        ('Other domains', ['Barcode','FamilialRelations','ModalRelations']),
        ('Combined bundle', ['Standard'])]),
    ('maps', 'External mappings', 'Each mapping pairs CCO with a specific outside release.', [
        ('Measurement', ['QUDT','GistMeasurements']), ('Geography', ['GeoSPARQL','RCC8'])])
]
LABEL = {'Standard':'Legacy units and places','GistMeasurements':'gistCore','RCC8':'RCC8 in GeoSPARQL'}
NOTES = {'SpatialRelations':'Eight relations · Preview only',
         'UnitsOfMeasure':'Named units and classes for the Units of Measure module',
         'Standard':'Unit catalog, four geographic groups and the earlier map declaration',
         'QUDT':'Quantities, units and conversions', 'GistMeasurements':'Measurements as magnitudes',
         'GeoSPARQL':'Places and map geometry', 'RCC8':'Eight ways two areas can relate'}


def context(releases):
    current = releases['releases'][0]
    version = releases['latest']['version']
    require(version==current['version'] and version in ('2.2','3.0'), 'Unsupported website release')
    proposal = parse((CONTENT/'bundle-preview.json').read_bytes())
    preview = version=='2.2'
    data = proposal if preview else load_release()
    require(preview or data['date']==current['date'], 'Different release and bundle dates')
    require(not preview or not data['published'], 'No preview downloads')
    old = next(r for r in releases['releases'] if r['version']=='2.2')
    rows = list(data['profiles'])
    rows.insert(1,dict(id='Archive22',kind='archive',name='CCO 2.2',icon='core',
                       task=('Current release. ' if preview else '')+'Includes City, Park and named units in its modules.',
                       keywords='2.2 older archive previous',parts=['Archive22']))
    # The supplement is searchable only in the review preview. Keep it outside
    # the release profiles and publisher allowlist until a package is registered.
    if preview:
        supplement = parse((CONTENT/'spatial-relations-preview.json').read_bytes())
        key = supplement['id']
        require(key == 'SpatialRelations' and supplement['kind'] == 'supplement'
                and supplement['parts'] == [key] and key not in data['index']
                and all(p['id'] != key for p in rows), 'Invalid spatial preview')
        data['index'][key] = supplement.pop('terms')
        data['sources'][key] = supplement['name']
        rows.insert(next(i for i, p in enumerate(rows) if p['id'] == 'Barcode'), supplement)
    lookup = {p['id']:p for p in rows}
    for p in rows:
        pin = data['pins'][p['parts'][2]] if p['kind']=='external' else None
        p['pin'] = pin
        p['title'] = LABEL.get(p['id'],p['name'].removeprefix('CCO 3.0 + '))
        if pin:
            p['title'] += ' '+pin['version']
        p['subtitle'] = NOTES.get(p['id'],'')
    columns = []
    for style, title, description, groups in GROUPS:
        sections = [(label, [lookup[key] for key in ids if key in lookup]) for label,ids in groups]
        sections = [(label, group) for label,group in sections if group]
        if sections:
            columns.append((style,title,description,sections))
    seed = {key:data[key] for key in ('version','sources','prefixes')}
    seed['sources'] = dict(seed['sources'], Archive22='CCO 2.2')
    seed['index'] = dict(data['index'], Archive22=proposal['index']['Archive22'])
    seed['profiles'] = [{k:p[k] for k in ('id','kind','name','parts','keywords')} for p in rows]
    return dict(bundle_data=seed,bundle_rows=rows,bundle_ids=set(lookup),bundle_icons=proposal['icons'],
                bundle_preview=preview,bundle_links={r['id']:r for r in data['published']},
                bundle_columns=columns,bundle_old=old,bundle_maps=any(p['pin'] for p in rows),
                bundle_extracts=any(p['kind']=='extract' for p in rows),
                older_releases=[r for r in releases['releases'] if r['version'] not in ('3.0','2.2')])
