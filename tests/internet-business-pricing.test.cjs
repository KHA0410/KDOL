const assert = require('node:assert/strict');
const test = require('node:test');
const source = require('./fixtures/internet-business-source.json');
const { loadPricing, roundFraction } = require('./helpers/pricing.cjs');

const columns = {
    xtra: { retail: ['H', 'I', 'J'], delegated: ['K', 'L', 'M'], health: ['N', 'P', 'Q'] },
    eco: { retail: ['K', 'L', 'M'], delegated: ['N', 'P', 'Q'], health: ['R', 'S', 'T'], mtl: ['U', 'V', 'W'] },
    wifi: { retail: ['H', 'I', 'J'], delegated: ['K', 'L', 'M'] },
    on: { retail: ['I', 'J', 'K'], health: ['L', 'M', 'N'] },
    multi: { retail: ['F', 'G', 'H'], delegated: ['I', 'J', 'K'] }
};
const periods = ['monthly', 'half', 'annual'];

test('switching from monthly to prepaid terms waives setup in totals, copied quotes and quick prices', () => {
    const app = loadPricing(), state = app.state;
    const plan = state.internetBusinessCatalog.plans.find(plan => plan.name === 'FiberXtra2');
    const sandbox = { KDOL_QUOTE_CATALOG: require('../quotation-catalog.js') };
    require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname, '../quick-price.js'), 'utf8'), sandbox);
    state.includeBusinessInternetSetup = true;
    for (const [period, total, setup] of [['monthly', 850000, true], ['half', 3300000, false], ['annual', 6600000, false], ['monthly', 850000, true]]) {
        state.businessInternetPeriod = period;
        assert.equal(state.businessInternetSetupFeeAvailable, setup);
        assert.equal(state.businessInternetSetupIncluded, setup);
        assert.equal(state.calculateBusinessInternetTotal(plan), total);
        state.executeBusinessInternetCopy(plan);
        assert.equal(app.copied().includes('lắp đặt '), setup);
        const offer = sandbox.KDOL_QUICK_PRICE.offers(state).find(offer => offer.name === plan.name);
        assert.equal(offer.total, total);
        assert.equal(offer.term.includes('gồm phí lắp'), setup);
        state.includeBusinessInternetSetup = false;
        const withoutSetup = sandbox.KDOL_QUICK_PRICE.offers(state).find(offer => offer.name === plan.name);
        assert.equal(withoutSetup.total, setup ? 550000 : total);
        if (!setup) assert.equal(withoutSetup.key, offer.key);
        state.includeBusinessInternetSetup = true;
    }
});

test('new Xtra1.5 prices include VAT exactly once, while Xtra2 keeps its existing prices and discounts', () => {
    const app = loadPricing(), state = app.state;
    const xtra15 = state.internetBusinessCatalog.plans.find(plan => plan.name === 'FiberXtra1.5');
    const xtra2 = state.internetBusinessCatalog.plans.find(plan => plan.name === 'FiberXtra2');
    assert.equal(xtra15.domesticMbps, 400);
    assert.equal(xtra15.ipv4, 'IP động');
    assert.equal(xtra15.internationalMbps, null);
    assert.equal(xtra15.technology, 'XGSPON');
    assert.equal(xtra2.domesticMbps, 500);
    assert.equal(xtra2.technology, 'XGSPON');
    assert.deepEqual(JSON.parse(JSON.stringify(xtra2.prices)), {
        retail: { monthly: 500000, half: 3000000, annual: 6000000 },
        delegated: { monthly: 375000, half: 2250000, annual: 4500000 },
        health: { monthly: 250000, half: 1500000, annual: 3000000 }
    });
    for (const scheme of ['retail', 'delegated', 'health', 'mtl']) {
        state.businessInternetScheme = scheme;
        for (const [period, gross] of [['monthly', 350000], ['half', 2100000], ['annual', 4200000]]) {
            state.businessInternetPeriod = period;
            assert.equal(state.getBusinessInternetScheme(xtra15), 'retail');
            assert.equal(state.calculateBusinessInternetTotal(xtra15), gross);
            state.executeBusinessInternetCopy(xtra15);
            assert.equal(app.copied().includes('Công nghệ: XGSPON'), false);
            assert.ok(app.copied().includes('IPv6: 01 subnet/56 LAN tĩnh'));
        }
    }
    const catalog = require('../quotation-catalog.js').build([], { KDOL_INTERNET_BUSINESS: state.internetBusinessCatalog });
    const choices = catalog.filter(plan => plan.label.startsWith('FiberXtra1.5 –'));
    assert.equal(choices.length, 3);
    const core = require('../quotation-core.js');
    assert.deepEqual(choices.map(plan => core.calculateLine(plan).gross), [350000, 2100000, 4200000]);
    assert.ok(choices.every(plan => plan.note.includes('subnet/56') && !plan.note.includes('XGSPON') && !plan.note.includes('Không áp dụng CKTM')));
    assert.ok(catalog.filter(plan => plan.label.startsWith('FiberXtra2 –')).every(plan => plan.note.includes('500 Mbps')));
});

function fraction(value) {
    const [mantissa, exponent = '0'] = String(value).toLowerCase().split('e');
    const decimal = mantissa.split('.')[1]?.length || 0;
    let n = BigInt(mantissa.replace('.', '')), d = 1n;
    const scale = decimal - Number(exponent);
    if (scale > 0) d = 10n ** BigInt(scale); else n *= 10n ** BigInt(-scale);
    return [n, d];
}

function sourcePrice(plan, scheme, period) {
    if (plan.name === 'FiberXtra1.5') return scheme === 'retail' ? { monthly: 350000, half: 2100000, annual: 4200000 }[period] / 1.1 : null;
    const col = columns[plan.family][scheme]?.[periods.indexOf(period)];
    return col ? source[col + plan.sourceRow] ?? null : null;
}

test('business catalog retains the 36 Excel configurations alongside the new Xtra image policy', () => {
    const { state } = loadPricing(), catalog = state.internetBusinessCatalog;
    assert.equal(catalog.plans.length, 37);
    assert.equal(new Set(catalog.plans.map(plan => plan.id)).size, 37);
    assert.equal(catalog.plans.filter(plan => plan.discontinued).length, 6);
    assert.equal(catalog.setupPrice, 272727);
    for (const plan of catalog.plans.filter(plan => plan.sourceRow !== null)) {
        assert.ok(plan.name === source['B' + plan.sourceRow].trim() || plan.sourceRow === 42);
        for (const [scheme, cols] of Object.entries(columns[plan.family])) for (const [i, period] of periods.entries()) {
            const price = source[cols[i] + plan.sourceRow];
            assert.equal(plan.prices[scheme][period], price === undefined ? null : Number(price));
        }
        const col = { xtra: 'D', eco: 'E', wifi: 'D', on: 'F', multi: 'C' }[plan.family];
        assert.equal(plan.latestSpeed, plan.name === 'FiberXtra2' ? '500' : source[col + plan.sourceRow]);
        assert.equal(plan.domesticMbps, Number(plan.latestSpeed.split('/')[0]));
        if (plan.latestSpeed.includes('/')) assert.equal(plan.internationalMbps, Number(plan.latestSpeed.split('/')[1]));
    }
    for (const ip of catalog.ipPlans) {
        assert.equal(ip.retail, Number(source['U' + ip.id]));
        assert.equal(ip.delegated, Number(source['V' + ip.id]));
    }
});

test('business totals and copied quotes use fixed VAT 10% independently of other services', () => {
    const app = loadPricing(), state = app.state;
    const snapshot = JSON.stringify(state.internetBusinessCatalog);
    state.includeInternetSetupFee = true; state.includeInternetCameraSetupFee = true;
    state.internetMonths = 12; state.vatRate = 8;
    let checked = 0;
    for (const plan of state.internetBusinessCatalog.plans.filter(plan => !plan.discontinued)) {
        for (const scheme of ['retail', 'delegated', 'health', 'mtl']) for (const period of periods) for (const vat of [8, 10]) for (const setup of [false, true]) {
            state.businessInternetScheme = scheme; state.businessInternetPeriod = period;
            state.vatRate = vat; state.includeBusinessInternetSetup = setup;
            assert.equal(state.businessInternetVat, 10);
            const effective = plan.currentPriceOnly ? 'retail' : scheme;
            const raw = sourcePrice(plan, effective, period);
            if (raw === null || (plan.sourceRow === 42 && period === 'monthly')) {
                assert.equal(state.getBusinessInternetBase(plan), null);
                assert.equal(state.calculateBusinessInternetTotal(plan), null);
                const previous = app.copied(); state.executeBusinessInternetCopy(plan); assert.equal(app.copied(), previous);
                continue;
            }
            const [n, d] = fraction(raw);
            const expected = roundFraction((n + (setup && period === 'monthly' ? 272727n * d : 0n)) * 110n, d * 100n);
            assert.equal(state.getBusinessInternetScheme(plan), effective);
            assert.equal(state.calculateBusinessInternetTotal(plan), expected, `${plan.name} ${scheme} ${period} VAT ${vat}`);
            state.executeBusinessInternetCopy(plan);
            assert.ok(app.copied().includes(plan.name));
            assert.ok(app.copied().includes(state.formatPrice(expected)));
            assert.ok(app.copied().includes('VAT 10%'));
            assert.ok(app.copied().includes(state.getBusinessInternetTermLabel(plan)));
            const schemeLabel = state.internetBusinessCatalog.schemes.find(item => item.id === effective).label;
            assert.ok(app.copied().includes('giá ' + schemeLabel));
            assert.equal(app.copied().includes('lắp đặt '), setup && period === 'monthly');
            checked++;
        }
    }
    assert.ok(checked > 500);
    assert.equal(JSON.stringify(state.internetBusinessCatalog), snapshot);
});

test('FiberEco1 always uses current price, FiberOn3 keeps source long-period prices, Fiber Pro cannot sell monthly', () => {
    const { state } = loadPricing();
    const eco1 = state.internetBusinessCatalog.plans.find(plan => plan.sourceRow === 17);
    assert.equal(state.businessInternetVat, 10);
    for (const scheme of ['retail', 'delegated', 'health', 'mtl']) {
        state.businessInternetScheme = scheme;
        for (const [period, price] of [['monthly', 352000], ['half', 2112000], ['annual', 4224000]]) {
            state.businessInternetPeriod = period;
            assert.equal(state.calculateBusinessInternetTotal(eco1), price);
        }
    }
    const on3 = state.internetBusinessCatalog.plans.find(plan => plan.sourceRow === 51);
    state.businessInternetScheme = 'retail';
    for (const [period, price] of [['monthly', 1900000], ['half', 16500000], ['annual', 33000000]]) {
        state.businessInternetPeriod = period; assert.equal(state.calculateBusinessInternetTotal(on3), price);
    }
    const pro = state.internetBusinessCatalog.plans.find(plan => plan.sourceRow === 42);
    state.businessInternetPeriod = 'monthly'; assert.equal(state.calculateBusinessInternetTotal(pro), null);
    state.businessInternetPeriod = 'half'; assert.equal(state.getBusinessInternetTermLabel(pro), '6 tháng'); assert.equal(state.calculateBusinessInternetTotal(pro), 8700000);
    state.businessInternetPeriod = 'annual'; assert.equal(state.getBusinessInternetTermLabel(pro), '13 tháng'); assert.equal(state.calculateBusinessInternetTotal(pro), 17400000);
});

test('business filtering hides six discontinued plans, blocks their quotes, and resets independently from family Internet', () => {
    const app = loadPricing(), state = app.state;
    assert.equal(state.activeInternetTab, 'home');
    assert.equal(state.businessInternetSections.flatMap(group => group.plans).length, 31);
    state.businessInternetQuery = 'fiberxtra';
    assert.equal(state.businessInternetSections.flatMap(group => group.plans).length, 6);
    state.businessInternetShowStopped = true;
    assert.equal(state.businessInternetSections.flatMap(group => group.plans).length, 7);
    for (const plan of state.internetBusinessCatalog.plans.filter(plan => plan.discontinued)) {
        state.executeBusinessInternetCopy(plan); assert.equal(app.copied(), '');
    }
    state.businessInternetQuery = ''; assert.equal(state.businessInternetSections.flatMap(group => group.plans).length, 37);
    state.internetMonths = 6; state.activeInternetRegion = 'nt';
    state.activeInternetTab = 'business'; state.businessInternetPeriod = 'annual';
    state.activeInternetTab = 'home'; assert.equal(state.internetMonths, 6); assert.equal(state.activeInternetRegion, 'nt');
    state.vatRate = 8; state.businessInternetScheme = 'health'; state.businessIpQuantities['4'] = 2;
    state.selectService({ id: 'internet' });
    assert.equal(state.activeInternetTab, 'home'); assert.equal(state.businessInternetPeriod, 'monthly');
    assert.equal(state.businessInternetScheme, 'retail'); assert.equal(state.businessInternetVat, 10);
    assert.equal(state.businessIpSubtotal, 0); assert.equal(state.businessInternetShowStopped, false);
});

test('static IP purchases are charged once at their independent tariff, with setup and VAT calculated at the end', () => {
    const app = loadPricing(), state = app.state;
    const plans = state.internetBusinessCatalog.plans.filter(plan => !plan.discontinued);
    const quantities = { '4': 2, '5': 1, '6': 1, '7': 1 };
    const snapshot = JSON.stringify(state.internetBusinessCatalog);
    for (const ipScheme of ['retail', 'delegated']) {
        state.businessIpScheme = ipScheme; state.businessIpQuantities = { ...quantities };
        const ip = ipScheme === 'retail' ? 3900000 : 3120000;
        assert.equal(state.businessIpSubtotal, ip);
        for (const plan of plans) for (const scheme of ['retail', 'delegated', 'health', 'mtl']) for (const period of periods) {
            state.businessInternetScheme = scheme; state.businessInternetPeriod = period;
            const raw = sourcePrice(plan, plan.currentPriceOnly ? 'retail' : scheme, period);
            if (raw === null || (plan.sourceRow === 42 && period === 'monthly')) continue;
            for (const vat of [8, 10]) for (const setup of [false, true]) {
                state.vatRate = vat; state.includeBusinessInternetSetup = setup;
                const [n, d] = fraction(raw);
                const expected = roundFraction((n + BigInt(ip + (setup && period === 'monthly' ? 272727 : 0)) * d) * 110n, d * 100n);
                assert.equal(state.calculateBusinessInternetTotal(plan), expected);
                state.executeBusinessInternetCopy(plan);
                assert.ok(app.copied().includes(state.formatPrice(expected)));
                assert.ok(app.copied().includes('IP mua thêm (' + (ipScheme === 'retail' ? 'hiện hành' : 'phân cấp') + ')'));
                for (const item of state.internetBusinessCatalog.ipPlans) assert.ok(app.copied().includes(quantities[item.id] + ' × ' + item.name));
            }
        }
    }
    assert.equal(JSON.stringify(state.internetBusinessCatalog), snapshot);
});

test('IP quantity buttons update totals and quotes, stop at zero and keep each IP option independent', () => {
    const app = loadPricing(), state = app.state;
    const plan = state.internetBusinessCatalog.plans.find(plan => plan.sourceRow === 8);
    for (const [step, quantity, total] of [[1, 1, 770000], [1, 2, 990000], [-1, 1, 770000], [-1, 0, 550000], [-1, 0, 550000]]) {
        state.adjustBusinessIpQuantity('4', step);
        assert.equal(state.businessIpQuantities['4'], quantity);
        assert.equal(state.calculateBusinessInternetTotal(plan), total);
        state.executeBusinessInternetCopy(plan);
        assert.ok(app.copied().includes(state.formatPrice(total)));
        if (quantity) assert.ok(app.copied().includes(quantity + ' × ' + state.internetBusinessCatalog.ipPlans[0].name));
        else assert.ok(!app.copied().includes('IP mua thêm'));
    }
    state.businessIpScheme = 'delegated'; state.businessIpQuantities['4'] = '3';
    state.adjustBusinessIpQuantity('4', 1);
    assert.equal(state.businessIpQuantities['4'], 4);
    assert.equal(state.calculateBusinessInternetTotal(plan), 1254000);
    state.adjustBusinessIpQuantity('7', 1);
    assert.equal(state.businessIpQuantities['4'], 4);
    assert.equal(state.businessIpQuantities['7'], 1);
    assert.equal(state.calculateBusinessInternetTotal(plan), 3014000);
});

test('invalid IP quantities block incomplete quotes, zero/blank means no add-on, and unsafe totals are rejected', () => {
    const app = loadPricing(), state = app.state, plan = state.internetBusinessCatalog.plans.find(plan => plan.sourceRow === 8);
    for (const id of ['4', '5', '6', '7']) for (const quantity of [-1, 0.5, 'abc', Infinity, Number.MAX_SAFE_INTEGER]) {
        state.businessIpQuantities = { '4': 0, '5': 0, '6': 0, '7': 0, [id]: quantity };
        assert.equal(state.businessIpSubtotal, null);
        assert.equal(state.calculateBusinessInternetTotal(plan), null);
        state.executeBusinessInternetCopy(plan); assert.equal(app.copied(), '');
    }
    state.businessIpQuantities = { '4': '', '5': ' ', '6': 0, '7': '0' };
    assert.equal(state.businessIpSubtotal, 0);
    assert.equal(state.calculateBusinessInternetTotal(plan), 550000);
    for (const vat of [NaN, Infinity, -1, 0, 9]) {
        state.vatRate = vat;
        assert.equal(state.businessInternetVat, 10);
        assert.equal(state.calculateBusinessInternetTotal(plan), 550000);
    }
});

test('copied quotes and quick price sheets omit Xtra limited bandwidth and retain real commitments', () => {
    const app = loadPricing(), state = app.state;
    const snapshot = JSON.stringify(state.internetBusinessCatalog);
    const xtra = state.internetBusinessCatalog.plans.find(plan => plan.name === 'FiberXtra2');
    const eco = state.internetBusinessCatalog.plans.find(plan => plan.name === 'FiberEco3');
    state.executeBusinessInternetCopy(xtra);
    assert.ok(!app.copied().includes('quốc tế'));
    state.executeBusinessInternetCopy(eco);
    assert.ok(app.copied().includes('quốc tế cam kết 6 Mbps'));

    const sandbox = { KDOL_QUOTE_CATALOG: require('../quotation-catalog.js') };
    require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname, '../quick-price.js'), 'utf8'), sandbox);
    const offers = sandbox.KDOL_QUICK_PRICE.offers({
        businessInternetSections: state.businessInternetSections,
        calculateBusinessInternetTotal: state.calculateBusinessInternetTotal,
        getBusinessInternetCommittedMbps: state.getBusinessInternetCommittedMbps,
        getBusinessInternetTermLabel: state.getBusinessInternetTermLabel,
        businessInternetScheme: state.businessInternetScheme,
        businessInternetPeriod: state.businessInternetPeriod,
        businessInternetVat: state.businessInternetVat,
        businessInternetSelectedScheme: state.businessInternetSelectedScheme,
        businessInternetSetupIncluded: state.businessInternetSetupIncluded,
        businessIpSubtotal: state.businessIpSubtotal
    });
    const xtraOffer = offers.find(offer => offer.name === 'FiberXtra2');
    const ecoOffer = offers.find(offer => offer.name === 'FiberEco3');
    assert.equal(xtraOffer.international, '—');
    assert.ok(!xtraOffer.detail.includes('quốc tế'));
    assert.equal(xtraOffer.total, state.calculateBusinessInternetTotal(xtra));
    assert.equal(ecoOffer.international, '6 Mbps');
    assert.ok(ecoOffer.detail.includes('6 Mbps quốc tế cam kết'));
    assert.equal(JSON.stringify(state.internetBusinessCatalog), snapshot);
});
