const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadPricing, roundFraction } = require('./helpers/pricing.cjs');

const files = ['leased-line-data.js', 'leased-line-pricing.js'];
const source = require('./fixtures/leased-line-source.json');
const sandbox = vm.createContext({ window: {} });
for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox);
const catalog = sandbox.window.KDOL_LEASED_LINE;
const engine = sandbox.window.KDOL_LEASED_LINE_PRICING;
const options = overrides => ({ ...engine.defaults(), setupFee: 1000000, ...overrides });
const quote = overrides => engine.quote(options(overrides));
const shortQuote = overrides => quote({ billingMode: 'short', startDate: '2026-11-01', endDate: '2026-11-15', ...overrides });

test('all 240 source cells remain exact and each period quotes VAT 10% once', () => {
    assert.equal(source.rows.length, 30);
    assert.equal(catalog.plans.length, 30);
    for (const row of source.rows) {
        for (const [i, months] of [1, 3, 6, 12].entries()) {
            for (const [kind, column] of [['international', 1], ['domestic', 2]]) {
                const price = row[i * 2 + column];
                assert.equal(engine.channelPrice(row[0], kind, months).amount, price);
                const result = quote({ mode: kind, internationalMbps: row[0], domesticMbps: row[0], months });
                assert.equal(result.valid, true);
                const beforeVat = BigInt(price) + (months === 1 ? 1000000n : 0n);
                const expected = Number((beforeVat * 110n + 50n) / 100n);
                assert.equal(result.subtotal, Number(beforeVat));
                assert.equal(result.total, expected);
                assert.equal(result.subtotal + result.tax, result.total);
                assert.equal(result.vat, 10);
            }
        }
    }
    assert.equal(engine.channelPrice(900, 'domestic', 1).amount, 36065000);
    assert.equal(engine.channelPrice(1000, 'domestic', 1).amount, 35715000);
});

test('custom speeds interpolate within their exact period and scale beyond 2500 Mbps', () => {
    assert.equal(engine.channelPrice(15, 'international', 1).amount, (7245000 + 12751000) / 2);
    assert.equal(engine.channelPrice(15, 'international', 3).amount, (21082950 + 37105410) / 2);
    assert.equal(engine.channelPrice(950, 'domestic', 1).amount, 35890000);
    assert.equal(engine.channelPrice(1.5, 'domestic', 1).amount, 734000);
    assert.equal(engine.channelPrice(3000, 'domestic', 1).amount, 85714800);
    assert.equal(engine.channelPrice(3000, 'international', 12).amount, 7020009360);
    assert.equal(engine.channelPrice(15, 'international', 1).method, 'interpolated');
    assert.equal(engine.channelPrice(3000, 'domestic', 1).method, 'extrapolated');
});

test('combined channels use the bundled domestic rate exactly at 100/300 Mbps and ratio 40 boundaries', () => {
    const bundled = (internationalMbps, domesticMbps) => quote({ mode: 'combined', months: 3, internationalMbps, domesticMbps }).channels[1];
    assert.equal(bundled(1, 100).method, 'bundled');
    assert.equal(bundled(1, 100).amount, 9000000);
    assert.equal(bundled(2.5, 100.01).method, 'interpolated');
    assert.equal(bundled(2.525, 101).method, 'bundled');
    assert.equal(bundled(7.5, 300).method, 'bundled');
    assert.equal(bundled(7.49, 300).method, 'table');
    assert.equal(bundled(100, 300.01).method, 'interpolated');
});

test('combined period prices apply the source international price plus domestic Mbps times months', () => {
    const monthly = quote({ mode: 'combined', internationalMbps: 10, domesticMbps: 100, commitment: 3 });
    assert.equal(monthly.channelTotal, 10245000);
    assert.equal(monthly.total, 11269500);
    const quarterly = quote({ mode: 'combined', internationalMbps: 10, domesticMbps: 100, months: 3 });
    assert.equal(quarterly.channelTotal, 30082950);
    assert.equal(quarterly.total, 33091245);
    const separate = quote({ mode: 'combined', internationalMbps: 10, domesticMbps: 400, months: 3 });
    assert.equal(separate.channelTotal, 21082950 + 52065720);
});

test('additional IPs recur for every paid month and IPv4 changes price only from block five', () => {
    for (const months of [1, 3, 6, 12]) {
        for (const [blocks, amount] of [[0, 0], [1, 500000], [4, 2000000], [5, 2800000], [6, 3600000]]) {
            const result = quote({ months, ipv4Blocks: blocks, ipv6Subnets: 2 });
            assert.equal(result.valid, true);
            assert.equal(result.ipv4Monthly, amount);
            assert.equal(result.ipv6Monthly, 200000);
            assert.equal(result.ipTotal, (amount + 200000) * months);
            assert.equal(result.total, Math.round((result.channelTotal + result.ipTotal + result.setupFee) * 110 / 100));
        }
    }
    assert.equal(quote({ includedIp: 'ipv4' }).total, quote({ includedIp: 'ipv6' }).total);
});

test('setup is charged once only without a three-month package or commitment', () => {
    assert.equal(engine.quote(engine.defaults()).valid, false);
    for (const setupFee of catalog.setupFees) {
        const result = quote({ setupFee });
        assert.equal(result.setupIncluded, false);
        assert.equal(result.setupFee, setupFee);
        assert.equal(result.subtotal, 7245000 + setupFee);
    }
    for (const commitment of [3, 6, 12]) {
        const result = quote({ months: 1, commitment, setupFee: '' });
        assert.equal(result.valid, true);
        assert.equal(result.setupFee, 0);
    }
    for (const months of [3, 6, 12]) {
        const result = quote({ months, commitment: 0, setupFee: '' });
        assert.equal(result.valid, true);
        assert.equal(result.setupFee, 0);
    }
    assert.equal(quote({ setupFee: 0 }).valid, false);
});

test('invalid input suppresses totals and fixed VAT cannot inherit another service tax rate', () => {
    for (const invalid of [
        { mode: 'unknown' }, { months: 0 }, { months: 13 }, { months: 2.5 }, { months: '' }, { commitment: -1 }, { commitment: '' },
        { includedIp: 'both' }, { internationalMbps: 0 }, { internationalMbps: '' },
        { internationalMbps: NaN }, { internationalMbps: Infinity }, { internationalMbps: 1e30 },
        { ipv4Blocks: -1 }, { ipv4Blocks: 1.5 }, { ipv4Blocks: '' }, { ipv6Subnets: Infinity },
        { ipv6Subnets: 0.2 }, { ipv4Blocks: Number.MAX_SAFE_INTEGER }, { setupFee: '' }, { setupFee: 500000 }
    ]) {
        const result = quote(invalid);
        assert.equal(result.valid, false, JSON.stringify(invalid));
        assert.equal(result.total, undefined);
    }
    assert.equal(quote({ mode: 'domestic', domesticMbps: '' }).valid, false);
    assert.equal(quote({ mode: 'combined', domesticMbps: -1 }).valid, false);
    assert.equal(quote({ mode: 'domestic', internationalMbps: '' }).valid, true);
    assert.equal(quote({ vat: 8 }).vat, 10);
    assert.equal(quote({ vat: 0 }).total, quote().total);
});

test('Leased Line is inserted directly after Internet, without duplicates on reload or server entries', async () => {
    const records = {
        categories: [{ id: 'brcd', name: 'Băng rộng cố định' }],
        services: [
            { id: 'internet', category_id: 'brcd', name: 'Internet', sort_order: 10 },
            { id: 'mytv', category_id: 'brcd', name: 'MyTV', sort_order: 20 },
            { id: 'camera', category_id: 'brcd', name: 'Camera', sort_order: 30 }
        ],
        plans: []
    };
    const client = { from(table) { return { select() { return { data: records[table], order: async () => ({ data: records[table] }) }; } }; } };
    const { state } = loadPricing(client, files);
    for (let i = 0; i < 2; i++) {
        await state.fetchData();
        assert.equal(state.categories[0].services[1].id, 'leased-line');
        assert.equal(state.categories[0].services[1].name, 'Internet Leased Line');
        assert.equal(state.categories[0].services.filter(service => service.id === 'leased-line').length, 1);
    }
    records.services.push({ id: 'leased-line', category_id: 'brcd', name: 'Old label', sort_order: 99 });
    await state.fetchData();
    assert.equal(state.categories[0].services[1].name, 'Internet Leased Line');
    assert.equal(state.categories[0].services.filter(service => service.id === 'leased-line').length, 1);
    state.leasedLineOptions.mode = 'combined';
    state.leasedLineQuery = '1000';
    state.selectService(state.leasedLineCatalog.service);
    assert.equal(state.leasedLineOptions.mode, 'international');
    assert.equal(state.leasedLineOptions.setupFee, '');
    assert.equal(state.leasedLineQuery, '');
});

test('table choices retain combined mode, search supports thousands separators, and quote copy matches totals', async () => {
    const { state, copied } = loadPricing({}, files);
    state.leasedLineOptions.mode = 'combined';
    state.selectLeasedLineSpeed('domestic', 100);
    state.selectLeasedLineSpeed('international', 10);
    assert.equal(state.leasedLineOptions.mode, 'combined');
    state.leasedLineOptions.months = 3;
    state.leasedLineOptions.ipv4Blocks = 5;
    state.leasedLineOptions.ipv6Subnets = 1;
    state.vatRate = 8;
    const result = state.leasedLineQuote;
    assert.equal(result.subtotal, 30082950 + 2900000 * 3);
    assert.equal(result.total, 42661245);
    await state.executeLeasedLineCopy();
    assert.ok(copied().includes('30.000đ/Mbps/tháng'));
    assert.ok(copied().includes('21.082.950 đ chưa VAT / 23.191.245 đ gồm VAT 10%'));
    assert.ok(copied().includes('9.000.000 đ chưa VAT / 9.900.000 đ gồm VAT 10%'));
    assert.ok(copied().includes('2.800.000 đ/tháng × 3 = 8.400.000 đ'));
    assert.ok(copied().includes('8.400.000 đ chưa VAT / 9.240.000 đ gồm VAT 10%'));
    assert.ok(copied().includes('300.000 đ chưa VAT / 330.000 đ gồm VAT 10%'));
    assert.ok(copied().includes('Cộng trước VAT: 38.782.950 đ'));
    assert.ok(copied().includes('VAT 10%: 3.878.295 đ'));
    assert.ok(copied().includes('Tổng thanh toán đã gồm VAT 10%: 42.661.245 đ'));
    assert.ok(copied().includes('Hòa mạng: đã bao gồm'));
    const previousCopy = copied();
    state.leasedLineOptions.domesticMbps = '';
    await state.executeLeasedLineCopy();
    assert.equal(copied(), previousCopy);
    state.leasedLineQuery = '1.000';
    assert.equal(state.leasedLineRows.length, 1);
    assert.equal(state.leasedLineRows[0].speedMbps, 1000);
    state.leasedLineQuery = 'xyz';
    assert.equal(state.leasedLineRows.length, 0);
});

test('display prices and copied setup fees always pair source values with VAT 10%', async () => {
    const { state, copied } = loadPricing({}, files);
    state.vatRate = 8;
    for (const row of source.rows) {
        for (const amount of row.slice(1)) {
            const expected = Number((BigInt(amount) * 110n + 50n) / 100n);
            assert.equal(state.leasedLineWithVat(amount), expected);
        }
    }
    assert.equal(state.leasedLineWithVat(1000.49), 1101);
    assert.equal(state.formatLeasedLineVatPair(500000), '500.000 đ chưa VAT / 550.000 đ gồm VAT 10%');
    state.leasedLineOptions.setupFee = 1000000;
    await state.executeLeasedLineCopy();
    assert.ok(copied().includes('Hòa mạng: 1.000.000 đ chưa VAT / 1.100.000 đ gồm VAT 10%, thu một lần.'));
});

test('short-rental tier boundaries use cumulative daily rates, with independent exact money references', () => {
    const calendars = [['2026-02', 28], ['2028-02', 29], ['2026-11', 30], ['2026-01', 31]];
    for (const [month, calendarDays] of calendars) {
        for (const days of [1, 2, 3, 10, 11, 14, 15, 27]) {
            // First fourteen days are hundredths of the monthly tariff; later days use D.
            const hundredths = BigInt(Math.min(days, 2) * 10 + Math.max(0, Math.min(days - 2, 8)) * 5 + Math.max(0, Math.min(days - 10, 4)) * 4);
            const numerator = hundredths * BigInt(calendarDays) + BigInt(Math.max(0, days - 14)) * 100n;
            const denominator = 100n * BigInt(calendarDays);
            for (const row of source.rows) {
                for (const [mode, column] of [['international', 1], ['domestic', 2]]) {
                    const result = shortQuote({ mode, internationalMbps: row[0], domesticMbps: row[0], startDate: month + '-01', endDate: month + '-' + String(days).padStart(2, '0') });
                    assert.equal(result.valid, true);
                    assert.equal(result.rental.days, days);
                    assert.equal(result.rental.denominator, calendarDays);
                    assert.equal(result.channels[0].monthlyAmount, row[column]);
                    const beforeVat = BigInt(row[column]) * numerator + 1000000n * denominator;
                    assert.equal(result.subtotal, Number(roundFraction(beforeVat, denominator)));
                    assert.equal(result.total, Number(roundFraction(beforeVat * 110n, denominator * 100n)));
                    assert.equal(result.tax + result.subtotal, result.total);
                }
            }
        }
    }
    const fifteen = shortQuote();
    assert.equal(fifteen.subtotal, 6747700);
    assert.equal(fifteen.total, 7422470);
    assert.equal(fifteen.shortTiers.map(tier => tier.days).join(','), '2,8,4,1');
    assert.equal(fifteen.shortTiers.map(tier => tier.denominator).join(','), '10,20,25,30');
    assert.ok(shortQuote({ endDate: '2026-11-29' }).channelTotal > 7245000, 'do not cap the cumulative tariff at one monthly fee');
});

test('cross-month rentals count both endpoints and always use 30 for the final tier', () => {
    const result = shortQuote({ startDate: '2026-05-22', endDate: '2026-06-05' });
    assert.equal(result.valid, true);
    assert.equal(result.rental.days, 15);
    assert.equal(result.rental.crossMonth, true);
    assert.equal(result.rental.denominator, 30);
    assert.equal(result.total, 7422470);
    const sameFebruary = shortQuote({ startDate: '2026-02-01', endDate: '2026-02-15' });
    assert.equal(sameFebruary.rental.denominator, 28);
    const crossingFebruary = shortQuote({ startDate: '2026-02-20', endDate: '2026-03-06' });
    assert.equal(crossingFebruary.rental.days, 15);
    assert.equal(crossingFebruary.rental.denominator, 30);
    assert.equal(shortQuote({ startDate: '2026-12-30', endDate: '2027-01-01' }).rental.days, 3);
    assert.equal(shortQuote({ startDate: '2026-11-02', endDate: '2026-11-02' }).rental.days, 1);
    assert.equal(shortQuote({ startDate: '2026-01-02', endDate: '2026-01-31' }).rental.days, 30);
    assert.equal(shortQuote({ startDate: '2026-11-20', endDate: '2026-12-18' }).rental.days, 29);
});

test('short rentals reject invalid dates, full calendar months and cross-month periods of 30 days or more', () => {
    for (const invalid of [
        { startDate: '' }, { endDate: '' }, { startDate: null }, { startDate: '23/11/2026' },
        { startDate: '2026-02-29' }, { endDate: '2026-11-31' }, { startDate: '0000-01-01' },
        { startDate: '2026-11-16' }, { startDate: '2026-11-01', endDate: '2026-11-30' },
        { startDate: '2026-01-01', endDate: '2026-01-31' },
        { startDate: '2026-02-01', endDate: '2026-02-28' },
        { startDate: '2028-02-01', endDate: '2028-02-29' },
        { startDate: '2026-11-20', endDate: '2026-12-19' },
        { startDate: '2026-01-31', endDate: '2026-03-01' },
        { billingMode: 'unknown' }
    ]) {
        const result = shortQuote(invalid);
        assert.equal(result.valid, false, JSON.stringify(invalid));
        assert.equal(result.total, undefined);
    }
});

test('short rentals use monthly prices and always charge one setup fee despite hidden monthly commitments', () => {
    const result = shortQuote({ months: 12, commitment: 12, endDate: '2026-11-03', setupFee: 2000000 });
    assert.equal(result.valid, true);
    assert.equal(result.months, 1);
    assert.equal(result.commitment, 0);
    assert.equal(result.channelMonthlyTotal, 7245000);
    assert.equal(result.channelTotal, 1811250);
    assert.equal(result.setupIncluded, false);
    assert.equal(result.setupFee, 2000000);
    assert.equal(result.total, 4192375);
    assert.equal(shortQuote({ months: 12, commitment: 12, setupFee: '' }).valid, false);
    const combined = shortQuote({ mode: 'combined', months: 6, endDate: '2026-11-03' });
    assert.equal(combined.channelMonthlyTotal, 10245000);
    assert.equal(combined.channels[1].monthlyAmount, 3000000);
    assert.equal(combined.total, 3917375);
    const interpolated = shortQuote({ internationalMbps: 15, endDate: '2026-11-02' });
    assert.equal(interpolated.channels[0].method, 'interpolated');
    assert.equal(interpolated.channels[0].monthlyAmount, 9998000);
    assert.equal(interpolated.channelTotal, 1999600);
});

test('IP bought with a monthly package is quoted separately during a short rental and restored on return', () => {
    const saved = options({ months: 3, ipv4Blocks: 5, ipv6Subnets: 1 });
    const original = engine.quote(saved);
    const short = engine.quote({ ...saved, billingMode: 'short', startDate: '2026-11-01', endDate: '2026-11-02' });
    assert.equal(short.valid, true);
    assert.equal(short.additionalIpSeparate, true);
    assert.equal(short.ipv4Blocks, 0);
    assert.equal(short.ipv6Subnets, 0);
    assert.equal(short.ipTotal, 0);
    assert.equal(short.total, 2693900);
    const restored = engine.quote({ ...saved, billingMode: 'monthly' });
    assert.equal(restored.ipTotal, 8700000);
    assert.equal(restored.total, original.total);
});

test('short-rental UI state and copied quote reflect dates, tiers, VAT, setup and separate IP', async () => {
    const { state, copied } = loadPricing({}, files);
    Object.assign(state.leasedLineOptions, { billingMode: 'short', months: 12, commitment: 12, startDate: '2026-05-22', endDate: '2026-06-05', setupFee: 1000000, ipv4Blocks: 5 });
    assert.equal(state.leasedLineSetupIncluded, false);
    assert.equal(state.leasedLineTableMonths, 1);
    assert.equal(state.leasedLineTermLabel, '15 ngày');
    await state.executeLeasedLineCopy();
    const text = copied();
    assert.ok(text.includes('22/05/2026 – 05/06/2026, 15 ngày'));
    assert.ok(text.includes('Ngày 1–2: 2 ngày × 1/10'));
    assert.ok(text.includes('Ngày 3–10: 8 ngày × 1/20'));
    assert.ok(text.includes('Ngày 11–14: 4 ngày × 1/25'));
    assert.ok(text.includes('Ngày 15: 1 ngày × 1/30'));
    assert.ok(text.includes('Không áp CKTM phân cấp'));
    assert.ok(text.includes('IP mua thêm báo riêng, chưa nằm trong tổng thanh toán'));
    assert.ok(text.includes('Hòa mạng: 1.000.000 đ chưa VAT / 1.100.000 đ gồm VAT 10%'));
    assert.ok(text.includes('Cộng trước VAT: 6.747.700 đ'));
    assert.ok(text.includes('Tổng thanh toán đã gồm VAT 10%: 7.422.470 đ'));
    assert.ok(!text.includes('Kỳ thanh toán: 12 tháng'));
    state.leasedLineOptions.endDate = '';
    assert.equal(state.leasedLineShortPeriod.valid, false);
    assert.equal(state.leasedLineQuote.valid, false);
    assert.equal(state.leasedLineTermLabel, 'ngắn ngày');
    await state.executeLeasedLineCopy();
    assert.equal(copied(), text);
    state.resetLeasedLineOptions();
    assert.equal(state.leasedLineOptions.billingMode, 'monthly');
    assert.equal(state.leasedLineOptions.startDate, '');
});

test('all twelve monthly periods preserve published packages and derive other periods from the monthly tariff', () => {
    for (const row of source.rows) {
        for (let months = 1; months <= 12; months++) {
            const publishedIndex = [1, 3, 6, 12].indexOf(months);
            for (const [mode, column] of [['international', 1], ['domestic', 2]]) {
                const expectedPrice = publishedIndex >= 0 ? row[publishedIndex * 2 + column] : row[column] * months;
                const price = engine.channelPrice(row[0], mode, months);
                assert.equal(price.amount, expectedPrice);
                assert.equal(price.derivedPeriod, publishedIndex < 0);
                const result = quote({ mode, months, domesticMbps: row[0], internationalMbps: row[0] });
                assert.equal(result.valid, true);
                const expectedSubtotal = BigInt(expectedPrice) + (months < 3 ? 1000000n : 0n);
                assert.equal(result.subtotal, Number(expectedSubtotal));
                assert.equal(result.total, Number(roundFraction(expectedSubtotal * 110n, 100n)));
            }
        }
    }
    assert.equal(engine.channelPrice(15, 'international', 5).amount, 49990000);
    assert.equal(engine.channelPrice(3000, 'domestic', 8).amount, 685718400);
});

test('derived periods apply their exact month count to combined channels, IP and one-time setup', () => {
    const combined = quote({ mode: 'combined', months: 5, ipv4Blocks: 5, ipv6Subnets: 1 });
    assert.equal(combined.channelTotal, 51225000);
    assert.equal(combined.ipTotal, 14500000);
    assert.equal(combined.setupFee, 0);
    assert.equal(combined.total, 72297500);
    assert.equal(quote({ months: 2 }).total, 17039000);
    assert.equal(quote({ months: 2, commitment: 3 }).total, 15939000);
    assert.equal(quote({ months: 4 }).setupFee, 0);
});

test('table and copied quotes show derived-period amounts and restore published or short-rental prices', async () => {
    const { state, copied } = loadPricing({}, files);
    state.leasedLineOptions.months = 7;
    assert.equal(state.leasedLineIsDerivedPeriod, true);
    const row = state.leasedLineRows.find(plan => plan.speedMbps === 10);
    assert.equal(row.displayPrices.international, 50715000);
    assert.equal(row.displayPrices.domestic, 12397000);
    await state.executeLeasedLineCopy();
    assert.ok(copied().includes('Kỳ thanh toán: 7 tháng'));
    assert.ok(copied().includes('50.715.000 đ chưa VAT / 55.786.500 đ gồm VAT 10%'));
    assert.ok(copied().includes('Quy đổi giá tháng × 7'));
    state.leasedLineOptions.months = 3;
    assert.equal(state.leasedLineIsDerivedPeriod, false);
    assert.equal(state.leasedLineRows.find(plan => plan.speedMbps === 10).displayPrices.international, 21082950);
    state.leasedLineOptions.months = 11;
    state.leasedLineOptions.billingMode = 'short';
    assert.equal(state.leasedLineIsDerivedPeriod, false);
    assert.equal(state.leasedLineTableMonths, 1);
    assert.equal(state.leasedLineRows.find(plan => plan.speedMbps === 10).displayPrices.international, 7245000);
});
