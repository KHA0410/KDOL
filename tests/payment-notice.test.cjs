const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const shared = require('../quotation-core.js');
const notice = require('../payment-notice-core.js');
const template = require('../payment-notice-template.js');

function validNotice() {
    const form = notice.defaults();
    return { ...form, documentNumber: '125', date: '2026-11-30', serviceName: 'Internet', customerName: 'CÔNG TY ÁNH DƯƠNG',
        customerAddress: '123 Nguyễn Huệ, TP. Hồ Chí Minh', taxCode: '0312345678', contractNumber: 'HD-2026-125', paymentCode: 'user_125',
        customerPaymentPhone: '0901234567', contactName: 'Nguyễn Văn An', contactPhone: '0912345678', contactEmail: 'an.hcm@vnpt.vn', eofficeNumber: 'EO-125',
        lines: [{ ...form.lines[0], description: 'Home 1 – 3 tháng', unitPrice: 645000 }] };
}

test('notice preview and Word share the common date and document number rules', () => {
    const form = { ...validNotice(), documentNumber: '7', date: '2026-03-05' };
    for (const output of [notice.preview(form, template), notice.documentEntries(form, template)['word/document.xml']]) {
        const plain = output.replace(/<[^>]*>/g, '');
        assert.match(plain, /07\s*\/TB/);
        assert.match(plain, /ngày 05 tháng 3 năm 2026/);
    }
    assert.equal(form.documentNumber, '7');
});

test('payment model retains source banking and signature defaults and requires only payment fields', () => {
    const form = validNotice();
    assert.equal(notice.bankDetails.bankAccount, '1058561111');
    assert.equal(notice.bankDetails.beneficiaryTaxCode, '0300954529');
    assert.equal(form.bankAccount, undefined);
    assert.equal(form.signingAuthority, 'TUQ. GIÁM ĐỐC TT CSKH');
    assert.equal(form.signerTitle, 'PHÓ GIÁM ĐỐC');
    assert.equal(form.signerName, 'Nguyễn Đặng Anh Tuấn');
    assert.deepEqual(notice.validate(form), []);
    for (const field of ['customerName', 'contractNumber', 'paymentCode', 'customerPaymentPhone', 'contactEmail']) {
        const changed = { ...form, [field]: '' };
        assert.ok(notice.validate(changed).some(error => error.field === field), field);
        assert.throws(() => notice.documentEntries(changed, template));
    }
    for (const date of ['', '2026-02-30', '2026-13-01']) assert.ok(notice.validate({ ...form, date }).some(error => error.field === 'date'));
    assert.ok(notice.validate({ ...form, lines: [] }).some(error => error.field === 'lines'));
});

test('preview/PDF and Word always use fixed banking details even if editable form data contains overrides', () => {
    const form = validNotice();
    for (const key of Object.keys(notice.bankDetails)) form[key] = 'BANK_OVERRIDE_' + key;
    assert.ok(Object.isFrozen(notice.bankDetails));
    assert.deepEqual(notice.validate(form), []);
    for (const output of [notice.preview(form, template), notice.documentEntries(form, template)['word/document.xml']]) {
        const plain = output.replace(/<[^>]*>/g, '');
        for (const expected of Object.values(notice.bankDetails)) assert.ok(plain.includes(expected), expected);
        assert.equal(output.includes('BANK_OVERRIDE_'), false);
    }
});

test('Vietnamese money wording handles exact thousands, odd dong, tens, zero groups and large amounts', () => {
    const cases = [
        [0, 'Không đồng chẵn'], [15, 'Mười lăm đồng chẵn'], [21, 'Hai mươi mốt đồng chẵn'], [105, 'Một trăm lẻ năm đồng chẵn'],
        [1001, 'Một nghìn không trăm lẻ một đồng chẵn'], [645000, 'Sáu trăm bốn mươi lăm nghìn đồng chẵn'],
        [1000001, 'Một triệu không trăm lẻ một đồng chẵn'], [1000000000, 'Một tỷ đồng chẵn']
    ];
    for (const [number, words] of cases) assert.equal(notice.amountInWords(number), words);
    for (const number of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.equal(notice.amountInWords(number), '');
});

test('notice totals include VAT once and automatically populate every occurrence of the total and words', () => {
    const form = validNotice();
    form.lines.push({ ...shared.blankLine(), description: 'Phí dịch vụ bổ sung', quantity: 2, unitPrice: 100000, taxRate: 8 });
    assert.equal(shared.totals(form).gross, 861000);
    for (const output of [notice.preview(form, template), notice.documentEntries(form, template)['word/document.xml']]) {
        const plain = output.replace(/<[^>]*>/g, '');
        assert.ok(plain.includes('861.000'));
        assert.ok(plain.includes('Tám trăm sáu mươi mốt nghìn đồng chẵn'));
        assert.ok(plain.includes('645.000'));
        assert.ok(plain.includes('216.000'));
        assert.ok(plain.includes('user_125'));
        assert.ok(plain.includes('1058561111'));
        assert.equal(plain.includes('nghìn đồng chẵn nghìn đồng chẵn'), false);
        assert.equal(output.includes('{{'), false);
    }
    form.customAmountWords = true;
    assert.ok(notice.validate(form).some(error => error.field === 'amountWords'));
    form.amountWords = 'Nội dung bằng chữ đã đối chiếu';
    assert.ok(notice.preview(form, template).includes(form.amountWords));
    assert.ok(notice.documentEntries(form, template)['word/document.xml'].includes(form.amountWords));
});

test('preview exposes field targets once, escapes input and uses original Letter paper geometry', () => {
    const form = validNotice();
    form.customerName = 'A & B <script>alert(1)</script> {{total}}';
    const html = notice.preview(form, template);
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(html.includes('{{total}}'));
    assert.equal((html.match(/data-quote-field="contactName"/g) || []).length, 1);
    assert.ok(html.includes('data-quote-row="0"'));
    assert.ok(html.includes('data-quote-field="amountWords"'));
    assert.ok(html.includes('size:612pt 792pt'));
    assert.ok(html.includes('85.05pt'));
    assert.ok(notice.filename(form).startsWith('Thong_bao_thanh_toan_125_'));
});

test('native DOCX retains styled contact drawings and includes valid relationships without custom XML metadata', () => {
    const form = validNotice();
    const entries = notice.documentEntries(form, template);
    const xml = entries['word/document.xml'];
    assert.equal((xml.match(/Nguyễn Văn An/g) || []).length, 11); // 10 drawing fallbacks + archive line.
    assert.equal(xml.includes('data-quote-'), false);
    const script = `import io,sys,zipfile,xml.etree.ElementTree as E,re
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert z.testzip() is None
for name in z.namelist(): E.fromstring(z.read(name))
assert not any(name.startswith(('customXml/','docProps/')) for name in z.namelist())
r=E.fromstring(z.read('word/document.xml'))
n={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
assert len(r.findall('.//w:txbxContent',n))==10
namespaces={prefix for _,(prefix,uri) in E.iterparse(io.BytesIO(z.read('word/document.xml')),events=['start-ns'])}
for node in r.iter():
    requires=node.get('Requires','')
    assert all(prefix in namespaces for prefix in requires.split())
for rel in E.fromstring(z.read('word/_rels/document.xml.rels')):
    assert 'customXml' not in rel.get('Type','')
    assert 'word/'+rel.get('Target') in z.namelist()
assert b'{{' not in z.read('word/document.xml')
print('Payment notice DOCX verified')`;
    const result = spawnSync('python', ['-c', script], { input: shared.zip(entries), encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
});
