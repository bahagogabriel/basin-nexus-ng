"""Validate the deployable release, independently of the historical S23 fixtures."""
import gzip
import hashlib
import json
import re
from pathlib import Path
from shapely.geometry import LineString, Point, shape
from shapely import prepare

root = Path(__file__).resolve().parents[1]
web = root / 'web'
expected = {'index.html', 'atlas.css', 'atlas.js'}

def load(prefix, count):
    names = [prefix + str(i) + '.bin' for i in range(count)]
    expected.update(names)
    raw = gzip.decompress(b''.join((web / name).read_bytes() for name in names))
    if prefix in ('r', 'f'):
        assert hashlib.sha256(raw).hexdigest() == fingerprints[prefix], prefix
    return json.loads(raw)

fingerprints = {'r': '6b005efab1e355db68ff09c0abe4a34272f92a875d5d07619a259aebce2c94df', 'f': '04bd6c7e3f1835bafd46a6631fe4de096e225cede405bc8f6c6742942128e548'}
rivers, clips = load('r', 4), load('f', 3)
locations, data, geo = load('u', 2), load('d', 1), load('g', 1)
assert {f.name for f in web.iterdir()} == expected
assert len(rivers) == 693 and sum(bool(f[0]) for f in rivers) == 68
assert len(clips) == len(locations) == len(data['cards']) == len(geo['c']) == 20
assert len({t[0] for group in clips for t in group}) == 463
assert all(f[3] for f in rivers)
boundaries = json.loads((root/'site/data/catchments.geojson').read_text())['features']
assert not re.search(r'@|https?://|unresolved|no map match|ambiguous', json.dumps(data), re.I)
for i, card in enumerate(data['cards']):
    assert card['id'] == boundaries[i]['properties']['id']
    polygon = shape(boundaries[i]['geometry']).buffer(.00002)
    prepare(polygon)
    assert clips[i] and len(set(t[0] for t in clips[i])) == len(clips[i])
    for row, length, paths in clips[i]:
        assert 0 <= row < len(rivers) and paths and length >= 0
        for path in paths:
            assert len(path) >= 4 and len(path) % 2 == 0
            assert polygon.covers(LineString([(x/1e5, y/1e5) for x,y in zip(path[::2],path[1::2])]))
    assert set('cmepw') <= set(t[0] for t in card['rows'])
    for theme, topic, uid, refs in card['rows']:
        assert refs and topic.lower() != 'river' and theme in 'cmepwg'
        assert all(data['docs'][j] and loc for j,loc in refs)
        if uid:
            info = locations[i][uid]
            assert info[4] and polygon.covers(Point(*(v/1e5 for v in info[3])))
print('20 catchments • all clips, evidence references and representative positions checked')
