const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tracuufiber/data.json'), 'utf8'));
const context = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(root, 'tracuufiber/search.js'), 'utf8'), context);
const engine = context.window.KDOL_FIBER_LIBRARY;

test('public library retains source coverage and exports descriptive fields only', () => {
    assert.equal(catalog.sourceRecordCount, 1193);
    assert.equal(catalog.records.length, 1193);
    for (const record of catalog.records) {
        assert.deepEqual(Object.keys(record).sort(), ['download', 'ipType', 'name', 'referenceSpeed', 'technology', 'upload']);
        assert.ok(record.name.length);
        assert.ok(!/(?:ID\s*\d+|N?F\d+T\d+P\d+|DN\d+)/i.test(record.name), record.name);
        assert.ok(!record.name.startsWith('NL_'), record.name);
    }
    const text = JSON.stringify(catalog);
    for (const field of ['tocdo_id', 'ma_td', 'anonKey', 'sourcePath']) assert.ok(!text.includes(`"${field}"`));
    assert.ok(catalog.records.some(row => row.download === null && row.upload === null));
    assert.ok(catalog.records.some(row => row.download === 0));
    assert.ok(catalog.records.some(row => row.ipType === 'unknown'));
});

test('name queries ignore accents and letter-number spacing and retain distinct configurations', () => {
    const names = query => engine.search(catalog.records, query).map(row => row.name).join('|');
    assert.equal(names('HOME1'), names(' home 1 '));
    assert.ok(engine.search(catalog.records, 'Home1').some(row => row.name === 'HOME 1'));
    assert.equal(names('FiberXtra2 IP tinh'), names('fiberxtra 2 IP Tĩnh'));
    assert.ok(engine.search(catalog.records, 'FiberXtra2').length > 1);
    assert.equal(engine.search(catalog.records, 'khong-co-goi-nay-xyz').length, 0);
    assert.equal(engine.search(catalog.records, '   ').length, catalog.records.length);
});

test('numeric name parts preserve decimal configurations and avoid matching different plan numbers', () => {
    const records = [
        { name: 'Home 1', ipType: 'dynamic' }, { name: 'Home 10', ipType: 'dynamic' },
        { name: 'FiberXtra1.5', ipType: 'dynamic' }, { name: 'FiberXtra15', ipType: 'dynamic' }
    ];
    assert.equal(engine.search(records, 'home1').map(row => row.name).join('|'), 'Home 1');
    assert.equal(engine.search(records, 'xtra1.5').map(row => row.name).join('|'), 'FiberXtra1.5');
    assert.equal(engine.search(records, 'xtra15').map(row => row.name).join('|'), 'FiberXtra15');
});

test('IP filtering uses the source flag and preserves the public data', () => {
    const before = JSON.stringify(catalog);
    for (const ip of ['static', 'dynamic', 'unknown']) {
        const matches = engine.search(catalog.records, 'Fiber', ip);
        assert.ok(matches.length > 0, ip);
        assert.ok(matches.every(row => row.ipType === ip));
    }
    assert.equal(JSON.stringify(catalog), before);
});

test('standalone route has no link on the main UI or dependency on pricing data', () => {
    for (const file of ['index.html', 'bao-gia.html']) {
        assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('tracuufiber'));
    }
    const page = fs.readFileSync(path.join(root, 'tracuufiber/index.html'), 'utf8');
    assert.ok(page.includes('name="robots" content="noindex, nofollow"'));
    assert.ok(!/supabase|data-source\.js|internet-data\.js/.test(page));
});

test('every configuration belongs to exactly one group and the default list follows the agreed group order', () => {
    assert.equal(engine.groups.length, 8);
    const grouped = engine.groups.map(group => engine.search(catalog.records, '', '', group.id));
    assert.equal(grouped.reduce((sum, rows) => sum + rows.length, 0), catalog.records.length);
    assert.equal(new Set(grouped.flat()).size, catalog.records.length);
    const order = engine.groups.map(group => group.id);
    const all = engine.search(catalog.records, '');
    assert.equal(engine.classify(all[0]), 'home');
    assert.ok(all.every((record, index) => index === 0 || order.indexOf(engine.classify(record)) >= order.indexOf(engine.classify(all[index - 1]))));
    const cases = [
        ['HOME 1', 'home'], ['HomeX', 'home'], ['FiberXtra2 + MyTV', 'xtra'],
        ['Fiber60Eco+', 'eco'], ['100Eco+', 'eco'], ['FiberVIP100', 'vip'],
        ['Fiber150Vip+', 'vip'], ['FiberM1', 'special'], ['FiberIoT30', 'special'],
        ['FiberOffice', 'special'], ['F1', 'fiber'], ['FTTH10', 'fiber'],
        ['F_VNPost', 'program'], ['INT-VTCI12', 'program'], ['Edu - F7', 'program'],
        ['Mail Secure', 'other'], ['Test tỉnh khác', 'other']
    ];
    for (const [name, expected] of cases) assert.equal(engine.classify({ name }), expected, name);
});

test('group, IP, service and query filters combine while service labels require explicit source names', () => {
    const matches = engine.search(catalog.records, 'FiberXtra2', 'static', 'xtra', 'mytv');
    assert.ok(matches.length > 0);
    assert.ok(matches.every(row => row.ipType === 'static' && engine.classify(row) === 'xtra' && engine.services(row).includes('mytv')));
    const safe = engine.search(catalog.records, '', '', 'home', 'familysafe');
    assert.equal(safe.length, 3);
    assert.ok(safe.every(row => row.name.includes('FamilySafe')));
    assert.equal(engine.search(catalog.records, 'FiberXtra2', '', 'home').length, 0);
    assert.equal(engine.services({ name: 'Home 1_FS_2026' }).length, 0);
    assert.equal(engine.services({ name: 'Home 1_GRN' }).length, 0);
    assert.equal(engine.services({ name: 'Home 1_M' }).length, 0);
});
