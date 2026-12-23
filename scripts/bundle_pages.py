"""Drive every download and search result from one reviewed selection."""
from .sync_bundles import CONTENT, parse, require, load_release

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
    for p in rows:
        p['pin'] = data['pins'][p['parts'][2]] if p['kind']=='external' else None
    seed = {key:data[key] for key in ('version','sources','prefixes')}
    seed['sources'] = dict(seed['sources'], Archive22='CCO 2.2')
    seed['index'] = dict(data['index'], Archive22=proposal['index']['Archive22'])
    seed['profiles'] = [{k:p[k] for k in ('id','kind','name','parts','keywords')} for p in rows]
    return dict(bundle_data=seed,bundle_rows=rows,bundle_ids={p['id'] for p in rows},bundle_icons=proposal['icons'],
                bundle_preview=preview,bundle_links={r['id']:r for r in data['published']},
                bundle_old=old,bundle_maps=any(p['pin'] for p in rows),
                bundle_extracts=any(p['kind']=='extract' for p in rows),
                older_releases=[r for r in releases['releases'] if r['version'] not in ('3.0','2.2')])
