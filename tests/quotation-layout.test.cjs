const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const core = require('../quotation-core.js');
const template = require('../quotation-template.js');

// Controlled geometry covers page limits, zoom, scroll and an independent annex.
function previewGeometry(height, zoom = 1, annex = false, screenDecoration = 0) {
    const root = { dataset: { quoteLineSpacing: '1.5' } };
    const top = -240;
    const padding = 20 * 96 / 25.4;
    const paperWidth = 210 * 96 / 25.4;
    const body = {
        classList: { contains: () => false },
        getBoundingClientRect: () => ({ bottom: top + (padding + height.value * (root.dataset.quoteLineSpacing === '1.5' ? 1.5 : 1) + (root.dataset.quoteMeasuring ? 0 : screenDecoration) - 8) * zoom })
    };
    const appendix = { classList: { contains: name => name === 'quote-annex' }, getBoundingClientRect: () => ({ bottom: top + 6000 * zoom }) };
    const paper = { children: annex ? [body, appendix] : [body], getBoundingClientRect: () => ({ top, width: paperWidth * zoom }) };
    return {
        documentElement: root,
        querySelector: () => paper,
        defaultView: { getComputedStyle: node => node === paper ? { width: String(paperWidth), paddingTop: String(padding) } : { marginBottom: '8' } }
    };
}

const pageHeight = (297 - 20 - 20) * 96 / 25.4;

test('one-page quotations retain 1.0 even with a separate multi-page installation annex', () => {
    for (const zoom of [0.25, 0.46, 1, 2]) {
        const doc = previewGeometry({ value: pageHeight - 10 }, zoom, true);
        assert.equal(core.updatePreviewLineSpacing(doc, template), 1);
        assert.equal(doc.documentElement.dataset.quoteLineSpacing, '1');
    }
});

test('overflow selects 1.5 independently of zoom, and shortening restores 1.0', () => {
    for (const zoom of [0.25, 0.46, 1, 2]) {
        const height = { value: pageHeight + 20 };
        const doc = previewGeometry(height, zoom);
        assert.equal(core.updatePreviewLineSpacing(doc, template), 1.5);
        assert.equal(core.updatePreviewLineSpacing(doc, template), 1.5);
        height.value = pageHeight - 20;
        assert.equal(core.updatePreviewLineSpacing(doc, template), 1);
    }
});

test('subpixel rounding at the page boundary does not expand an otherwise fitting quotation', () => {
    assert.equal(core.updatePreviewLineSpacing(previewGeometry({ value: pageHeight + 0.5 }), template), 1);
    assert.equal(core.updatePreviewLineSpacing(previewGeometry({ value: pageHeight + 2 }), template), 1.5);
});

test('screen-only focus anchors and zoom border widths are excluded from print measurements', () => {
    const doc = previewGeometry({ value: pageHeight - 10 }, 0.25, false, 80);
    assert.equal(core.updatePreviewLineSpacing(doc, template), 1);
    assert.equal(doc.documentElement.dataset.quoteMeasuring, undefined);
    assert.ok(template.css.includes('html[data-quote-measuring] .quote-empty-anchor{display:none!important}'));
    assert.ok(template.css.includes('html[data-quote-measuring] .quote-price-table td{border-width:1pt!important}'));
});

test('Word 1.5 spacing changes only body styles and preserves headers, signature gap, annex and amounts', () => {
    const form = { ...core.defaults(), quoteNumber: '2810', subject: 'Internet doanh nghiệp',
        customerName: 'Công ty A', customerAddress: '9 Nguyễn Công Trứ, Phường Sài Gòn, TP. Hồ Chí Minh', taxCode: '0300424088',
        recipientName: 'Nguyễn Văn An', recipientPhone: '0901234567', recipientEmail: '',
        contactName: 'Lê Hoàng Phúc', contactPhone: '0912345678', contactEmail: 'phuc@vnpt.vn', directorName: 'Nguyễn Đặng Anh Tuấn',
        installationAddresses: 'Địa chỉ 1\nĐịa chỉ 2', lines: [{ ...core.blankLine(), description: 'Internet', unitPrice: 200000 }] };
    const single = core.documentEntries(form, template, { lineSpacing: 1 });
    const expanded = core.documentEntries(form, template, { lineSpacing: 1.5 });
    const program = `import json,sys,xml.etree.ElementTree as E
d=json.load(sys.stdin.buffer);n={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'};w='{'+n['w']+'}'
one,many=d['single'],d['expanded'];a=E.fromstring(one['word/document.xml']);b=E.fromstring(many['word/document.xml'])
count=0
for p in a.findall('.//w:p',n):
    s=p.find('w:pPr/w:pStyle',n)
    if s is not None and s.get(w+'val')=='KDOLBody':
        spacing=p.find('w:pPr/w:spacing',n)
        assert spacing.get(w+'line')=='240'
        spacing.set(w+'line','360');count+=1
assert count>=15,count
assert E.tostring(a)==E.tostring(b),'A non-body property changed'
styles=E.fromstring(one['word/styles.xml']);other=E.fromstring(many['word/styles.xml'])
style=next(s for s in styles.findall('w:style',n) if s.get(w+'styleId')=='KDOLBody')
style.find('w:pPr/w:spacing',n).set(w+'line','360')
assert E.tostring(styles)==E.tostring(other)
for key in one:
    E.fromstring(many[key])
    if key not in ['word/document.xml','word/styles.xml']:assert one[key]==many[key],key
signer=next(p for p in b.findall('.//w:p',n) if ''.join(p.itertext())=='Nguyễn Đặng Anh Tuấn')
assert signer.find('w:pPr/w:spacing',n).get(w+'before')=='1300'
print(count)`;
    const result = spawnSync('python', ['-c', program], { input: JSON.stringify({ single, expanded }), encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(Number(result.stdout) >= 15);
    assert.ok(core.preview(form, template).includes('data-quote-spacing="body"'));
    assert.ok(core.preview(form, template).includes('html[data-quote-line-spacing="1.5"] [data-quote-spacing="body"]'));
    assert.ok(template.wordLayout.singleLineHeightFactor > 1.14 && template.wordLayout.singleLineHeightFactor < 1.16);
    assert.ok(template.lineHtml.includes('line-height:calc(var(--kdol-auto-line-height,1) * 1)'));
    assert.ok(template.css.includes('line-height:calc(var(--kdol-auto-line-height,1) * 1.5)!important'));
});
