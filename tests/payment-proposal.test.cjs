const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const shared = require('../quotation-core.js');
const proposal = require('../payment-proposal-core.js');
const template = require('../payment-proposal-template.js');

function validProposal() {
    return { ...proposal.defaults(), documentNumber: '128', unitCode: 'CH01', salesUnit: 'CỬA HÀNG QUẬN 1', date: '2026-11-30',
        customerName: 'CÔNG TY ÁNH DƯƠNG', taxCode: '0312345678', installationAddresses: '123 Nguyễn Huệ, TP. Hồ Chí Minh',
        servicePackage: 'FiberEco – 3 tháng', transactionCode: 'GD-128', reason: 'Khách hàng thanh toán sau nghiệm thu lắp đặt.', amount: 645000,
        installationDate: '2026-12-01', paymentDate: '2026-12-08', customerPaymentContact: 'Nguyễn Văn An / 0901234567',
        salesResponsible: 'Trần Thị Bình / 0912345678', archiveOfficer: 'Trần Thị Bình', eofficeNumber: 'EO-128', signerName: 'Lê Văn Cường' };
}

test('proposal preview and Word share the common date and document number rules', () => {
    const form = { ...validProposal(), documentNumber: '7', date: '2026-03-05' };
    for (const output of [proposal.preview(form, template), proposal.documentEntries(form, template)['word/document.xml']]) {
        const plain = output.replace(/<[^>]*>/g, '');
        assert.match(plain, /07\/CSKH-CH01/);
        assert.match(plain, /ngày 05 tháng 3 năm 2026/);
    }
    assert.equal(form.documentNumber, '7');
});

test('proposal requires its own customer, deferral and signature fields without requiring quotation line items', () => {
    const form = validProposal();
    assert.deepEqual(proposal.validate(form), []);
    assert.equal(form.lines, undefined);
    assert.equal(form.signerTitle, 'TỔ TRƯỞNG / CHT');
    for (const field of ['salesUnit', 'unitCode', 'documentNumber', 'customerName', 'taxCode', 'installationAddresses', 'servicePackage', 'transactionCode', 'reason', 'customerPaymentContact', 'salesResponsible', 'signerName']) {
        const missing = { ...form, [field]: ' ' };
        assert.ok(proposal.validate(missing).some(error => error.field === field), field);
        assert.throws(() => proposal.documentEntries(missing, template));
    }
    for (const field of ['date', 'installationDate', 'paymentDate']) {
        for (const value of ['', '2026-02-30', '2026-13-01']) assert.ok(proposal.validate({ ...form, [field]: value }).some(error => error.field === field));
    }
    for (const amount of ['', ' ', -1, 0, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.ok(proposal.validate({ ...form, amount }).some(error => error.field === 'amount'));
    assert.deepEqual(proposal.validate({ ...form, amount: '645000' }), []);
});

test('proposal preview and Word retain the approval block and undertaking with localized amounts and dates', () => {
    const form = validProposal();
    for (const output of [proposal.preview(form, template), proposal.documentEntries(form, template)['word/document.xml']]) {
        const text = output.replace(/<[^>]*>/g, '');
        for (const expected of ['Ý kiến phê duyệt của Lãnh đạo Trung tâm CSKH', 'CSKH-CH01', '645.000 đồng.', '01/12/2026', '08/12/2026',
            'Nhân viên bán hàng sẽ chịu trách nhiệm xác nhận thông tin, theo dõi và đôn đốc khách hàng thanh toán đúng thời hạn cam kết',
            'TỔ TRƯỞNG / CHT', 'CỬA HÀNG QUẬN 1', form.reason, form.transactionCode, form.customerPaymentContact, form.salesResponsible, form.eofficeNumber, form.signerName]) assert.ok(text.includes(expected), expected);
        assert.equal(output.includes('{{'), false);
    }
    const html = proposal.preview(form, template);
    assert.ok(html.includes('size:595.35pt 842pt'));
    assert.ok(html.includes('padding:56.7pt 42.5pt 56.7pt 85.05pt'));
    assert.ok(html.includes('border-top:0.5pt solid #000'));
    assert.ok(html.includes('height:110.4pt'));
    assert.ok(html.includes('-webkit-text-size-adjust:100%'));
});

test('proposal escapes multiline customer content and exposes editable fields only in the preview', () => {
    const form = validProposal();
    form.reason = 'A & B <script>alert(1)</script> {{amount}}\nDòng thứ hai';
    const html = proposal.preview(form, template);
    const xml = proposal.documentEntries(form, template)['word/document.xml'];
    for (const output of [html, xml]) {
        assert.ok(output.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
        assert.ok(output.includes('{{amount}}'));
        assert.ok(output.includes('Dòng thứ hai'));
        assert.equal(output.includes('<script>alert'), false);
    }
    assert.ok(html.includes('data-quote-field="installationDate"'));
    assert.ok(html.includes('data-quote-field="paymentDate"'));
    assert.ok(html.includes('data-quote-field="amount"'));
    assert.ok(xml.includes('<w:br/>'));
    assert.equal(xml.includes('data-quote-field'), false);
    assert.equal(xml.includes('quote-preview-active'), false);
    assert.ok(proposal.filename(form).startsWith('To_trinh_hen_thanh_toan_128_'));
});

test('proposal exports a native DOCX with valid drawing namespaces, footer page fields and relationships', () => {
    const entries = proposal.documentEntries(validProposal(), template);
    const result = spawnSync('python', ['-c', `import io,sys,zipfile,xml.etree.ElementTree as E,posixpath
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert z.testzip() is None
for name in z.namelist(): E.fromstring(z.read(name))
assert not any(name.startswith(('customXml/','docProps/')) for name in z.namelist())
footer=z.read('word/footer1.xml')
assert b' PAGE ' in footer and b' NUMPAGES ' in footer
xml=z.read('word/document.xml')
namespaces={prefix for _,(prefix,uri) in E.iterparse(io.BytesIO(xml),events=['start-ns'])}
r=E.fromstring(xml)
for node in r.iter():
 assert all(prefix in namespaces for prefix in node.get('Requires','').split())
for rel in E.fromstring(z.read('word/_rels/document.xml.rels')):
 assert 'customXml' not in rel.get('Type','')
 assert posixpath.normpath('word/'+rel.get('Target')) in z.namelist()
assert b'{{' not in xml
print('Payment proposal DOCX verified')`], { input: shared.zip(entries), encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
});
