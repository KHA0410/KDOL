const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadPricing, roundFraction } = require('./helpers/pricing.cjs');

const files = ['cloud-data.js', 'cloud-pricing.js'];
const sandbox = vm.createContext({ window: {} });
for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox);
const catalog = sandbox.window.KDOL_CLOUD;
const engine = sandbox.window.KDOL_CLOUD_PRICING;
const quote = (id, overrides = {}) => engine.quote({ ...engine.defaults(id), ...overrides });

test('catalog contains all six groups, 20 products, 104 configurations and exact source prices', () => {
    assert.equal(catalog.service.category_id, 'cntt');
    assert.equal(catalog.groups.length, 6);
    assert.equal(catalog.products.length, 20);
    // Independently transcribed monthly package prices from PDF pages 4, 5, 7, 19, 21, 23, 27–28, 30–40.
    const expected = {
        smartcloud: [125000,269000,379000,549000,759000,839000,1120000,1660000,1690000,2400000,3380000,4350000,6300000,8320000],
        vpc: [3290000], 'advanced-smc': [729600,1349000,1673200], 'advanced-vpc': [1406000],
        gpu: [8900000,23900000],
        k8s: [498400,2244200,8313600,15928300,3624000,13371500,25599000,6355200,23096600,1577800,5582400],
        'advanced-k8s': [888000,1740480,3333960,6308880,12181260],
        apm: [3900000,5600000,6500000,7500000,8700000,10300000,13200000,16300000,21200000,25200000,31700000],
        mongodb: [498400,2234400,7315200,26536200,3601500,12312000,5846400,20783400,2438400,8845400,1200500,4104000,1948800,6927800],
        redis: [498400,2438400,8845400,1200500,4104000,1948800,6927800],
        postgresql: [498400,2438400,8845400,1200500,4104000,1948800,6927800],
        mysql: [498400,2438400,8845400,1200500,4104000,1948800,6927800],
        opensearch: [498400,2438400,8845400,1200500,4104000,1948800,6927800],
        kafka: [498400,2234400,6955200,24773700,3234000,11232000,5486400,19020900,2318400,8257900,1078000,3744000,1828800,6340300]
    };
    for (const [id, prices] of Object.entries(expected)) {
        const product = engine.product(id);
        assert.deepEqual(Array.from(product.plans, plan => plan.price), prices, id);
        assert.equal(new Set(product.plans.map(plan => plan.id)).size, product.plans.length);
        for (const plan of product.plans) for (const [key] of product.columns) assert.notEqual(plan[key], undefined, `${id} ${plan.name} ${key}`);
    }
    assert.equal(catalog.products.reduce((sum, product) => sum + product.plans.length, 0), 104);
    assert.equal(engine.product('apm').plans[7].metrics, 60000);
    assert.equal(engine.product('advanced-k8s').columns.some(([key]) => key === 'ip'), false);
    assert.equal(engine.product('vpc').plans[0].internalBandwidth, 1000);
    for (const product of catalog.products) assert.equal(quote(product.id).valid, true, `${product.id} default quote`);
});

test('every fixed package uses its service discount boundaries and VAT only after summing the period', () => {
    const snapshot = JSON.stringify(catalog);
    const profiles = { standard: [0,3,3,4,4,6,6], platform: [0,3,3,5,5,7,7], advanced: [0,3,3,4,4,5,5] };
    const platformIds = ['k8s','mongodb','redis','postgresql','mysql','opensearch','kafka'];
    for (const product of catalog.products.filter(product => product.kind === 'package')) {
        const profile = platformIds.includes(product.id) ? profiles.platform : ['advanced-k8s','apm'].includes(product.id) ? profiles.advanced : profiles.standard;
        for (const plan of product.plans) {
            for (const [i, months] of [5,6,11,12,23,24,36].entries()) for (const vat of ['',0,8,10]) {
                const result = quote(product.id, { planId: plan.id, months, quantity: 3, vat });
                const price = BigInt(plan.price) * 3n * BigInt(months);
                const net = price * BigInt(100 - profile[i]);
                assert.equal(result.valid, true, result.error);
                assert.equal(result.discount, profile[i], product.id);
                assert.equal(result.subtotal, roundFraction(net, 100n));
                assert.equal(result.total, roundFraction(net * BigInt(100 + Number(vat)), 10000n));
                assert.equal(result.vat, vat === '' ? null : vat);
            }
        }
    }
    assert.equal(JSON.stringify(catalog), snapshot);
});

test('all 20 storage tiers use exact units and one rate across the requested capacity', () => {
    const expected = {
        backup: [[100,1000,2200],[1100,5000,2100],[5100,10000,2000],[10100,null,1900]],
        object: [[50,1000,900],[1050,5000,850],[5050,10000,800],[10050,null,750]],
        'advanced-object': [[50,1000,3000],[1050,5000,2800],[5050,10000,2600],[10050,null,2400]],
        file: [[50,1000,1500],[1050,5000,1390],[5050,10000,1290],[10050,null,1090]],
        box: [[50,250,460],[300,500,435],[550,1000,415],[1000,null,390]]
    };
    for (const [id, tiers] of Object.entries(expected)) {
        assert.deepEqual(Array.from(engine.product(id).tiers, tier => [tier.min,tier.max,tier.price]), tiers);
        for (const [min,max,price] of tiers) {
            for (const quantity of [min,max ?? min * 2]) {
                if (id === 'box' && quantity === 1000) continue;
                const result = quote(id, { quantity });
                assert.equal(result.valid, true, result.error);
                assert.equal(result.baseMonthly, quantity * price);
                assert.equal(result.subtotal, quantity * price * (id === 'box' ? 6 : 1));
            }
        }
    }
    assert.equal(quote('backup', { quantity: 1050 }).valid, false);
    assert.equal(quote('object', { quantity: 1001 }).valid, false);
    assert.equal(quote('object', { quantity: 0 }).valid, false);
    assert.equal(quote('object', { quantity: 50.5 }).valid, false);
    assert.equal(quote('box', { quantity: 950 }).unitPrice, 415);
    assert.equal(quote('box', { quantity: 1000 }).valid, false);
    assert.match(quote('box', { quantity: 1000 }).error, /415đ.*390đ/);
    assert.equal(quote('box', { quantity: 1050 }).unitPrice, 390);
});

test('File Storage contract and Cloud Box prepayment have separate minimums', () => {
    assert.equal(quote('file', { months: 1, contractMonths: 6 }).valid, true);
    assert.equal(quote('file', { months: 6, contractMonths: 6 }).discount, 3);
    assert.equal(quote('file', { contractMonths: 5 }).valid, false);
    assert.equal(quote('file', { months: 12, contractMonths: 6 }).valid, false);
    assert.equal(quote('file', { months: 12, contractMonths: 12 }).discount, 4);
    assert.equal(quote('box', { months: 5 }).valid, false);
    assert.equal(quote('box', { months: 6 }).discount, 0);
    assert.equal(quote('box', { months: 11 }).discount, 0);
    assert.equal(quote('box', { months: 12 }).discount, 4);
    assert.equal(quote('box', { months: 24 }).discount, 6);
    assert.equal(quote('advanced-object', { months: 24 }).discount, 5);
});

test('Container Registry supports GB billing without inventing a minimum block or prematurely rounding', () => {
    assert.equal(quote('ecr', { quantity: 0.25 }).baseMonthly, 625);
    const result = quote('ecr', { quantity: 0.3333, months: 24, vat: 8 });
    const net = 2500n * 3333n * 24n * 93n;
    assert.equal(result.discount, 7);
    assert.equal(result.total, roundFraction(net * 108n, 10000n * 10000n));
    for (const quantity of [0,-1,'',null,Infinity]) assert.equal(quote('ecr', { quantity }).valid, false);
});

test('additional resources are totals for the entire configuration and use service-specific prices', () => {
    const productIds = ['smartcloud','vpc','advanced-smc','advanced-vpc','gpu','k8s','advanced-k8s','apm','mongodb','redis','postgresql','mysql','opensearch','kafka'];
    for (const id of productIds) {
        const product = engine.product(id), addon = product.addons.find(addon => addon.id === 'cpu' || addon.id === 'account');
        const result = quote(id, { months: 12, quantity: 2, addons: { [addon.id]: 3 } });
        const base = BigInt(product.plans[0].price) * 2n * 12n * BigInt(100 - result.discount);
        const additional = BigInt(addon.price) * 3n * 12n;
        assert.equal(result.valid, true, result.error);
        assert.equal(result.addonMonthly, addon.price * 3);
        assert.equal(result.subtotal, roundFraction(base + additional * 100n, 100n));
    }
    const mongo = quote('mongodb', { planId: 'mongo.ci.large-3n' });
    assert.equal(mongo.baseMonthly, 2234400);
    assert.match(mongo.config, /Số node: 3/);
    assert.equal(quote('kafka', { planId: 'kafka.ci.large-3n' }).baseMonthly, 2234400);
    assert.equal(quote('smartcloud', { addons: { domestic: 2, international: 3 } }).addonMonthly, 472000);
});

test('VPC alone offers Load Balancers with their own published long-period discounts', () => {
    const result = quote('vpc', { months: 12, addons: { 'lb-small': 2, 'lb-medium': 1, cpu: 1 } });
    assert.equal(result.valid, true, result.error);
    assert.equal(result.addonMonthly, 1865000);
    assert.equal(result.subtotal, (3290000 + 1800000) * 12 * 96 / 100 + 65000 * 12);
    assert.equal(result.addons[1].discount, 4);
    assert.equal(quote('smartcloud', { addons: { 'lb-small': 1 } }).valid, false);
    assert.equal(quote('advanced-vpc', { addons: { 'lb-small': 1 } }).valid, false);
    assert.equal(quote('lb-small').valid, false);
});

test('ambiguous HDD never contributes a guessed price and incomplete add-on fields block copying', () => {
    assert.equal(quote('smartcloud', { addons: { hdd: 0 } }).valid, true);
    assert.equal(quote('smartcloud', { addons: { hdd: 1 } }).valid, false);
    assert.match(quote('smartcloud', { addons: { hdd: 1 } }).error, /3.000đ.*1.300đ/);
    for (const count of ['',null,-1,1.5,NaN,Infinity,true]) assert.equal(quote('gpu', { addons: { a30: count } }).valid, false);
    assert.equal(engine.quoteText(quote('smartcloud', { addons: { hdd: 1 } }), String), '');
});

test('invalid or unsafe inputs never yield a payable amount', () => {
    const invalid = [{ months: '' },{ months: null },{ months: 1.5 },{ months: 0 },{ months: true },
        { quantity: '' },{ quantity: true },{ quantity: null },{ quantity: Infinity },{ quantity: 0 },{ quantity: 1.5 },
        { vat: 5 },{ vat: true },{ planId: 'missing' },{ addons: [] },{ addons: { nope: 2 } },
        { months: Number.MAX_SAFE_INTEGER },{ quantity: Number.MAX_SAFE_INTEGER },{ addons: { cpu: Number.MAX_SAFE_INTEGER } }];
    for (const overrides of invalid) assert.equal(quote('smartcloud', overrides).valid, false, JSON.stringify(overrides));
});

test('trial rules preserve eligible configurations, volume limits and reclamation timing', () => {
    assert.match(engine.trial(engine.product('smartcloud'), 'smc-06'), /7 ngày.*14 ngày/);
    assert.match(engine.trial(engine.product('smartcloud'), 'smc-07'), /Không áp dụng/);
    assert.match(engine.trial(engine.product('gpu'), 'a30_gpu01'), /Không áp dụng/);
    assert.match(engine.trial(engine.product('k8s'), 'k8s.ci.large'), /7 ngày.*5 ngày/);
    assert.match(engine.trial(engine.product('apm'), 'apm00'), /7 ngày.*5 ngày/);
    assert.match(engine.trial(engine.product('box')), /14 ngày.*10 GB.*1 lần\/khách hàng.*7 ngày/);
    assert.match(engine.trial(engine.product('file')), /7 ngày.*100 GB/);
    assert.match(engine.trial(engine.product('ecr')), /7 ngày.*5 GB/);
    assert.match(engine.trial(engine.product('vpc')), /không nêu/);
});

test('UI selection clears incompatible add-ons, preserves explicitly chosen VAT and resets on reopening', () => {
    const { state } = loadPricing({}, files);
    state.selectService({ id: 'cloud' });
    assert.equal(state.cloudOptions.productId, 'smartcloud');
    assert.equal(state.cloudRows.length, 14);
    state.cloudOptions.addons.cpu = 2;
    state.cloudOptions.vat = '10';
    state.selectCloudGroup('storage');
    assert.equal(state.cloudOptions.productId, 'backup');
    assert.equal(Object.keys(state.cloudOptions.addons).length, 0);
    assert.equal(state.cloudOptions.vat, '10');
    state.selectCloudProduct('box');
    assert.equal(state.cloudOptions.months, 6);
    assert.equal(state.cloudQuote.valid, true);
    state.selectCloudProduct('file');
    assert.equal(state.cloudOptions.contractMonths, 6);
    assert.equal(state.cloudOptions.months, 1);
    state.selectCloudGroup('database');
    state.cloudQuery = '-3n';
    assert.equal(state.cloudRows.length, 7);
    state.selectCloudProduct('redis');
    assert.equal(state.cloudQuery, '');
    assert.equal(state.cloudRows.length, 7);
    state.selectService({ id: 'cloud' });
    assert.equal(state.cloudOptions.vat, '');
    assert.equal(state.cloudOptions.productId, 'smartcloud');
});

test('copied quotes include configuration, resource quantities, discount scope, contract and VAT basis', () => {
    const { state, copied } = loadPricing({}, files);
    state.selectService({ id: 'cloud' });
    state.selectCloudProduct('mongodb');
    Object.assign(state.cloudOptions, { planId: 'mongo.ci.large-3n', months: 12, vat: 8, addons: { cpu: 2 } });
    state.executeCloudCopy();
    assert.match(copied(), /Số node: 3.*vCPU\/node: 2/);
    assert.match(copied(), /vCPU bổ sung: 2 vCPU/);
    assert.match(copied(), /tính nguyên đơn giá/);
    assert.match(copied(), /gói chính: 5%/);
    assert.match(copied(), /VAT 8% \(mức đã chọn\)/);
    assert.match(copied(), /208\/TB-ĐHKD/);
    state.selectCloudProduct('file');
    state.cloudOptions.vat = '';
    state.executeCloudCopy();
    assert.match(copied(), /hợp đồng 6 tháng/);
    assert.match(copied(), /chưa bao gồm VAT/);
    const previous = copied();
    state.cloudOptions.quantity = 1;
    state.executeCloudCopy();
    assert.equal(copied(), previous);
});

test('fetchData adds one VNPT Cloud entry to CNTT, including when the server already knows the service', async () => {
    for (const hasCloud of [false,true]) {
        const data = {
            categories: [{ id: 'brcd', name: 'Băng rộng cố định' },{ id: 'cntt', name: 'Công nghệ thông tin' }],
            services: [{ id: 'internet', category_id: 'brcd', name: 'Internet', sort_order: 1 }, ...(hasCloud ? [{ id: 'cloud', category_id: 'brcd', name: 'Old cloud' }] : [])],
            plans: []
        };
        const client = { from: table => ({ select: () => Object.assign(Promise.resolve({ data: data[table] }), { order: () => Promise.resolve({ data: data[table] }) }) }) };
        const { state } = loadPricing(client, files);
        await state.fetchData();
        const cloud = state.categories.flatMap(category => category.services).filter(service => service.id === 'cloud');
        assert.equal(cloud.length, 1);
        assert.equal(cloud[0].category_id, 'cntt');
        assert.equal(state.categories.find(category => category.id === 'cntt').services.some(service => service.id === 'cloud'), true);
    }
});
