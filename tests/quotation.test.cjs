const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const core = require('../quotation-core.js');
const template = require('../quotation-template.js');
const catalog = require('../quotation-catalog.js');
const { readPlans } = require('./helpers/pricing.cjs');

function validQuote() {
    return { ...core.defaults(), salesUnit: 'TRUNG TÂM KINH DOANH', unitCode: 'KD', quoteNumber: '123', date: '2026-11-30', subject: 'Internet doanh nghiệp',
        customerName: 'Công ty Ánh Dương', customerAddress: '123 Nguyễn Huệ, TP. Hồ Chí Minh', taxCode: '0312345678',
        installationAddresses: 'Địa chỉ thứ nhất\nĐịa chỉ thứ hai', recipientName: 'Nguyễn Văn An', recipientPhone: '0901234567', recipientEmail: 'khach@example.com',
        contactName: 'Trần Thị Bình', contactPhone: '0912345678', contactEmail: 'binh@vnpt.vn', directorName: 'Lê Văn Cường',
        lines: [{ ...core.blankLine(), description: 'FiberEco – 12 tháng', wired: true, unitPrice: 200000, quantity: 12 }] };
}

test('shared reference and date rules reach the quotation header and annex in preview and Word', () => {
    const form = { ...validQuote(), quoteNumber: '7', date: '2026-03-05' };
    for (const output of [core.preview(form, template), core.documentEntries(form, template)['word/document.xml']]) {
        const plain = output.replace(/<[^>]*>/g, '');
        assert.equal((plain.match(/07\/BG-VNPT\.TPHCM-KD/g) || []).length, 2);
        assert.match(plain, /ngày 05 tháng 3 năm 2026/);
    }
    assert.equal(form.quoteNumber, '7');
});

test('quotation native parts meet the guide with the requested signature spacing and independent annex numbering', () => {
    const result = spawnSync('python', ['scripts/verify-quotation-formatting.py'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).passed, true);
});

test('archive copies are editable and invalid counts cannot be exported', () => {
    const form = { ...validQuote(), archiveCopies: 3 };
    for (const output of [core.preview(form, template), core.documentEntries(form, template)['word/document.xml']]) {
        assert.ok(output.replace(/<[^>]*>/g, '').includes('Trần Thị Bình (3b).'));
    }
    for (const archiveCopies of ['', 0, -1, 1.5, Infinity]) {
        const changed = { ...form, archiveCopies };
        assert.ok(core.validate(changed).some(error => error.field === 'archiveCopies'));
        assert.throws(() => core.documentEntries(changed, template));
    }
});

test('VAT totals retain included prices without taxing them twice, and group mixed rates', () => {
    const quote = validQuote();
    quote.lines = [
        { ...core.blankLine(), quantity: 3, unitPrice: 108001, taxRate: 8, priceBasis: 'included' },
        { ...core.blankLine(), quantity: 2, unitPrice: 100000, taxRate: 10 },
        { ...core.blankLine(), quantity: 1, unitPrice: 50000, taxRate: 0 }
    ];
    assert.deepEqual(core.totals(quote), { net: 550003, tax: 44000, gross: 594003, taxes: [{ rate: 0, amount: 0 }, { rate: 8, amount: 24000 }, { rate: 10, amount: 20000 }] });
    for (const bad of ['', -1, Infinity, NaN]) assert.equal(core.calculateLine({ ...quote.lines[0], unitPrice: bad }), null);
    assert.equal(core.calculateLine({ ...quote.lines[0], quantity: 0 }), null);
    assert.equal(core.calculateLine({ ...quote.lines[0], quantity: 1e20 }), null);
});

test('export filenames retain Vietnamese names, avoid duplicate extensions and reject unusable file names', () => {
    assert.equal(core.safeFilename(' Báo giá khách hàng.docx ', 'default'), 'Báo giá khách hàng');
    assert.equal(core.safeFilename('Báo giá.pdf.docx', 'default'), 'Báo giá');
    assert.equal(core.safeFilename('KH/12:2026?', 'default'), 'KH_12_2026_');
    assert.equal(core.safeFilename('... ', 'default.pdf'), 'default');
    assert.equal(core.safeFilename('', 'default'), 'default');
    assert.equal(core.safeFilename('CON', 'default'), '_CON');
    assert.equal(core.safeFilename('a'.repeat(200), 'default').length, 150);
});

test('pricing grids have explicit one-point black rules in Word and printable HTML', () => {
    const form = validQuote();
    const xml = core.documentEntries(form, template)['word/document.xml'];
    const table = [...xml.matchAll(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g)][1][0];
    const borders = [...table.matchAll(/<w:(?:top|left|bottom|right|insideH|insideV)\b[^>]*w:val="single"[^>]*\/>/g)];
    assert.ok(borders.length > 30);
    for (const [border] of borders) {
        assert.ok(border.includes('w:sz="8"'));
        assert.ok(border.includes('w:color="000000"'));
    }
    const html = core.preview(form, template);
    assert.ok(html.includes('border-top:1pt solid #000'));
    assert.ok(html.includes('border-width:max(1pt,calc(1px / var(--kdol-preview-zoom,1)))'));
});

test('quotation defaults to CSKH and its editable document code follows the header and annex', () => {
    assert.equal(core.defaults().unitCode, 'CSKH');
    assert.equal(core.defaults().documentCode, 'BG');
    const form = { ...validQuote(), unitCode: 'CSKH', documentCode: '/BC' };
    for (const output of [core.preview(form, template), core.documentEntries(form, template)['word/document.xml']]) {
        const plain = output.replace(/<[^>]*>/g, '');
        assert.equal((plain.match(/123\/BC-VNPT\.TPHCM-CSKH/g) || []).length, 2);
        assert.equal(plain.includes('/BG-VNPT'), false);
        assert.equal(plain.includes('//BC'), false);
    }
    assert.ok(core.validate({ ...form, documentCode: ' / ' }).some(error => error.field === 'documentCode'));
    form.documentCode = '<B&C>';
    for (const output of [core.preview(form, template), core.documentEntries(form, template)['word/document.xml']]) assert.ok(output.includes('&lt;B&amp;C&gt;'));
    delete form.documentCode;
    assert.ok(core.preview(form, template).includes('>BG</span>'));
});

test('long sales-unit names wrap after TRUNG TÂM without compressing the text', () => {
    const form = validQuote();
    form.salesUnit = 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG';
    const html = core.preview(form, template);
    const xml = core.documentEntries(form, template)['word/document.xml'];
    assert.ok(xml.includes('TRUNG TÂM</w:t><w:br/><w:t xml:space="preserve">CHĂM SÓC KHÁCH HÀNG'));
    assert.ok(html.includes('TRUNG TÂM<br>CHĂM SÓC KHÁCH HÀNG'));
    assert.equal(xml.includes('<w:fitText'), false);
    assert.equal(html.includes('transform:scaleX'), false);
    assert.ok(xml.includes(form.salesUnit));
    form.salesUnit = 'CSKH';
    assert.equal(core.documentEntries(form, template)['word/document.xml'].includes('<w:fitText'), false);
});

test('archive unit and officer can be edited separately from the sales contact in preview and Word', () => {
    const form = validQuote();
    const outputs = () => [core.preview(form, template), core.documentEntries(form, template)['word/document.xml']];
    for (const output of outputs()) assert.ok(output.replace(/<[^>]*>/g, '').includes('Lưu: TH, KDOL, Trần Thị Bình (1b).'));
    form.archiveUnit = 'CSKH & KD';
    form.archiveOfficer = 'Lê Hoàng Phúc';
    for (const output of outputs()) {
        const text = output.replace(/<[^>]*>/g, '');
        assert.ok(text.includes('Lưu: CSKH &amp; KD, Lê Hoàng Phúc (1b).'));
        assert.equal(text.includes('Lưu: VT,'), false);
        assert.ok(text.includes('Trần Thị Bình – 0912345678'));
        assert.equal(text.includes('Lưu: TH, KDOL'), false);
    }
    assert.ok(core.validate({ ...form, archiveUnit: ' ' }).some(error => error.field === 'archiveUnit'));
});

test('quotation signature uses editable delegation and signer title on separate lines', () => {
    const form = { ...validQuote(), directorUnit: 'TT CSKH' };
    const outputs = () => [core.preview(form, template), core.documentEntries(form, template)['word/document.xml']];
    for (const output of outputs()) {
        const text = output.replace(/<[^>]*>/g, '');
        assert.ok(text.includes('TUQ. GIÁM ĐỐC TT CSKH'));
        assert.ok(text.indexOf('PHÓ GIÁM ĐỐC') > text.indexOf('TUQ. GIÁM ĐỐC'));
        assert.ok(text.indexOf('PHÓ GIÁM ĐỐC') < text.indexOf(form.directorName));
        assert.ok(text.includes(form.directorName));
    }
    form.signingPrefix = 'KT.';
    form.signerTitle = 'TRƯỞNG PHÒNG & PHỤ TRÁCH';
    for (const output of outputs()) {
        const text = output.replace(/<[^>]*>/g, '');
        assert.ok(text.includes('KT. GIÁM ĐỐC TT CSKH'));
        assert.ok(text.includes('TRƯỞNG PHÒNG &amp; PHỤ TRÁCH'));
        assert.equal(text.includes('TUQ.'), false);
    }
    form.signingPrefix = '';
    assert.deepEqual(core.validate(form), []);
    assert.equal(core.documentEntries(form, template)['word/document.xml'].includes('TUQ.'), false);
    assert.ok(core.validate({ ...form, signerTitle: ' ' }).some(error => error.field === 'signerTitle'));
});

test('export blocks missing required customer details, wired addresses and nationwide references', () => {
    const quote = validQuote();
    assert.deepEqual(core.validate(quote), []);
    quote.installationAddresses = '';
    assert.ok(core.validate(quote).some(error => error.field === 'installationAddresses'));
    quote.framework = true;
    assert.equal(core.validate(quote).some(error => error.field === 'installationAddresses'), false);
    quote.territory = 'toàn quốc';
    assert.ok(core.validate(quote).some(error => error.field === 'nationwideReference'));
    quote.nationwideReference = 'Văn bản triển khai đa điểm 123';
    quote.customerName = '';
    assert.throws(() => core.documentEntries(quote, template), /kính gửi/);
    for (const date of ['', '2026-02-30', '2026-99-99']) {
        quote.date = date;
        assert.ok(core.validate(quote).some(error => error.field === 'date'));
    }
});

test('unit prices display whole dong while quantities and VAT retain their calculation precision', () => {
    const quote = validQuote();
    quote.lines = [{ ...core.blankLine(), description: 'Dịch vụ', quantity: 2.5, unitPrice: 645000, taxRate: 10, priceBasis: 'included' }];
    assert.deepEqual(core.totals(quote), { net: 1465909, tax: 146591, gross: 1612500, taxes: [{ rate: 10, amount: 146591 }] });
    for (const output of [core.preview(quote, template), core.documentEntries(quote, template)['word/document.xml']]) {
        assert.ok(output.includes('586.364'));
        assert.ok(output.includes('1.465.909'));
        assert.ok(output.includes('2,5'));
        assert.equal(output.includes('586.363,64'), false);
    }
    const html = core.preview(quote, template);
    const xml = core.documentEntries(quote, template)['word/document.xml'];
    assert.ok(html.includes('data-quote-row="0"'));
    assert.ok(html.includes('data-quote-field="unitPrice"'));
    assert.ok(html.includes('data-quote-field="customerName"'));
    assert.equal(xml.includes('data-quote-'), false);
    assert.equal(xml.includes('quote-preview-active'), false);
});

test('HTML and DOCX keep mandatory clauses, escape customer content and attach multiple addresses', () => {
    const quote = validQuote();
    quote.customerName = 'A & B <script>alert(1)</script> {{total}} __KDOL_ROWS__';
    quote.lines[0].description = 'Dịch vụ <b>không phải HTML</b>\nDòng thứ hai {{customerName}}';
    quote.extraNotes = 'Không gồm thiết bị < & >';
    const html = core.preview(quote, template);
    const xml = core.documentEntries(quote, template)['word/document.xml'];
    for (const output of [html, xml]) {
        assert.ok(output.replace(/<[^>]*>/g, '').includes('Báo giá có giá trị pháp lý là báo giá được xác thực bởi chữ ký và đóng dấu bởi đơn vị có chức năng bán hàng của VNPT. Quý khách hàng vui lòng không chấp nhận các báo giá không được xác thực.'));
        assert.ok(output.includes('ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG'));
        assert.ok(output.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
        assert.ok(output.includes('{{total}} __KDOL_ROWS__'));
        assert.ok(output.includes('Dòng thứ hai {{customerName}}'));
        assert.equal(output.includes('HƯỚNG DẪN SỬ DỤNG MẪU'), false);
    }
    assert.equal(xml.includes('FF0000'), false);
    assert.ok(xml.includes('<w:br/>'));
    assert.ok(xml.includes('w:left="1701"'));
    assert.ok(xml.includes('w:right="850"'));
    assert.ok(xml.includes('w:top="1134"'));
    assert.ok(xml.includes('<w:tblHeader'));
});

test('installation opt-out removes the whole row and annex from preview/PDF and Word without losing saved addresses', () => {
    const quote = validQuote();
    const addresses = quote.installationAddresses;
    assert.equal(quote.omitInstallationAddress, false);
    quote.omitInstallationAddress = true;
    for (const output of [core.preview(quote, template), core.documentEntries(quote, template)['word/document.xml']]) {
        const text = output.replace(/<[^>]*>/g, '');
        assert.equal(text.includes('Địa chỉ lắp đặt / sử dụng'), false);
        assert.equal(text.includes('ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG'), false);
        assert.equal(text.includes('Địa chỉ thứ nhất'), false);
        assert.ok(text.includes(quote.customerName));
        assert.ok(text.includes(quote.taxCode));
        assert.ok(text.includes('Địa chỉ giao dịch'));
    }
    assert.equal(quote.installationAddresses, addresses);
    quote.installationAddresses = '';
    assert.equal(core.validate(quote).some(error => error.field === 'installationAddresses'), false);
    quote.omitInstallationAddress = false;
    assert.ok(core.validate(quote).some(error => error.field === 'installationAddresses'));
    quote.installationAddresses = addresses;
    for (const output of [core.preview(quote, template), core.documentEntries(quote, template)['word/document.xml']]) {
        assert.ok(output.replace(/<[^>]*>/g, '').includes('Địa chỉ lắp đặt / sử dụng'));
        assert.ok(output.includes('ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG'));
    }
});

test('native DOCX ZIP has correct CRC and parseable XML, expanded price rows and no editor add-ins', () => {
    const quote = validQuote();
    quote.lines.push({ ...core.blankLine(), description: 'Phí khởi tạo', unitPrice: 272727 });
    const bytes = core.zip(core.documentEntries(quote, template));
    assert.equal(Buffer.from(bytes).readUInt32LE(0), 0x04034b50);
    const script = `import io,sys,zipfile,xml.etree.ElementTree as E
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert z.testzip() is None
assert len(z.namelist())==7
for name in z.namelist(): E.fromstring(z.read(name))
n={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
r=E.fromstring(z.read('word/document.xml'))
t=r.find('w:body',n).findall('w:tbl',n)[1]
assert len(t.findall('w:tr',n))==5
assert all(len(row.findall('w:tc',n))==7 for row in t.findall('w:tr',n)[:-1])
assert b'{{' not in z.read('word/document.xml')
print('DOCX package verified')`;
    const result = spawnSync('python', ['-c', script], { input: bytes, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
});

test('package chooser applies current local corrections and excludes all discontinued MyTV components', () => {
    const sandbox = { window: {} };
    vm.createContext(sandbox);
    for (const file of ['internet-data.js', 'internet-business-data.js', 'mytv-data.js', 'invoice-data.js', 'pos-data.js', 'bhxh-data.js', 'cloud-data.js', 'cloud-pricing.js', 'leased-line-data.js', 'econtract-data.js', 'hkd-data.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox);
    }
    const plans = catalog.build(readPlans(['internet', 'invoice']), sandbox.window);
    assert.ok(plans.length > 300);
    assert.ok(plans.every(plan => Number.isFinite(plan.unitPrice)));
    assert.equal(plans.some(plan => /HomeTV_B|Home Cam Sành|Home Cam Mật/.test(plan.label)), false);
    for (const region of ['Nội thành', 'Ngoại thành']) {
        for (const [name, price] of [['Home Slay', 200000], ['Home Slay_M', 210000], ['Home Slay_F', 215000]]) {
            const plan = plans.find(plan => plan.label.startsWith(name + ' (') && plan.label.includes(region) && /1 tháng$/.test(plan.label));
            assert.ok(plan, `${name}: ${region}`);
            assert.equal(plan.unitPrice, price);
            if (name === 'Home Slay_M') {
                assert.match(plan.note, /1 Mesh/);
                assert.doesNotMatch(plan.note, /MyTV|hoặc/i);
            }
        }
    }
    assert.equal(plans.some(plan => plan.service === 'Truyền hình MyTV' && /^MyTV S\d? –/.test(plan.label)), false);
    assert.ok(plans.some(plan => plan.label.includes('HomeTV 1')));
    assert.ok(plans.some(plan => plan.label.includes('Home Slay_F')));
    assert.ok(plans.some(plan => plan.label.includes('MyTV Flexi 1')));
    const invoice = plans.find(plan => plan.label.includes('Hóa đơn') && /300\b/.test(plan.label));
    assert.ok(invoice);
    const canh = plans.find(plan => /Home Cam Canh.*Ngoại thành.*1 tháng$/.test(plan.label));
    assert.equal(canh.unitPrice, 195000);
    assert.equal(canh.priceBasis, 'included');
    assert.equal(canh.wired, true);
    const cloud = plans.find(plan => plan.service === 'VNPT Cloud' && /SmartCloud cơ bản – SMC 01/.test(plan.label));
    assert.equal(cloud.unitPrice, 125000);
    assert.equal(cloud.priceBasis, 'excluded');
    const leased = plans.find(plan => plan.label === 'Leased Line Quốc tế 1 Mbps – 1 tháng');
    assert.equal(leased.unitPrice, 2680000);
    assert.equal(leased.wired, true);
    assert.ok(plans.some(plan => plan.label === 'eContract SaaS – E50'));
    assert.ok(plans.some(plan => plan.service === 'Combo hộ kinh doanh'));
    const transmission = readPlans(['invoice']).find(plan => plan.plan_group === 'invoice_nt');
    const transmissionPlan = plans.find(plan => plan.label.includes(transmission.duration_text));
    assert.equal(transmissionPlan.unitPrice, Number(transmission.price));
});
