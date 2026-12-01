const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const format = require('../document-format.js');

test('guide rules allow only the documented page, font and paragraph ranges', () => {
    const profile = format.profile();
    assert.equal(profile.page.paper, 'A4');
    assert.ok(Object.isFrozen(profile.roles.signerName));
    assert.deepEqual(profile.marginsMm, { top: 20, right: 15, bottom: 20, left: 30 });
    assert.equal(format.profile({ marginsMm: { left: 35 }, body: { firstLineMm: 12.7, lineSpacing: 1.5 } }).marginsMm.left, 35);
    for (const overrides of [{ page: { paper: 'Letter' } }, { marginsMm: { left: 25 } }, { font: { family: 'Arial' } },
        { roles: { signerName: { italic: true } } }, { body: { lineSpacing: 2 } }, { signature: { clearanceMm: 30 } }, { pageNumber: { position: 'bottom-right' } }]) {
        assert.throws(() => format.profile(overrides));
    }
    assert.equal(profile.source.decisionNumber, null);
    assert.equal(profile.scannedCopy.appliesTo, 'scanned-copies-only');
});

test('document reference helpers follow the guide without mutating user inputs', () => {
    assert.equal(format.documentNumber('7'), '07');
    assert.equal(format.documentNumber('12'), '12');
    assert.equal(format.documentNumber(''), '');
    assert.equal(format.documentNumber('A-12'), 'A-12');
    assert.deepEqual(format.documentDate('2026-01-05'), { year: '2026', month: '01', day: '05' });
    assert.deepEqual(format.documentDate('2026-02-09'), { year: '2026', month: '02', day: '09' });
    assert.deepEqual(format.documentDate('2026-03-05'), { year: '2026', month: '3', day: '05' });
    assert.deepEqual(format.documentDate('2026-12-01'), { year: '2026', month: '12', day: '01' });
    assert.deepEqual(format.documentDate('2026-02-30'), { year: '', month: '', day: '' });
});

test('browser and native builders read the same rules; legacy templates keep explicit compatibility policies', () => {
    const browser = {};
    browser.window = browser;
    vm.createContext(browser);
    for (const file of ['document-format-rules.js', 'document-format.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), browser);
    assert.deepEqual(JSON.parse(JSON.stringify(browser.KDOL_DOCUMENT_FORMAT.rules)), format.rules);
    browser.KDOL_QUOTATION = require('../quotation-core.js');
    browser.KDOL_QUOTE_TEMPLATE = require('../quotation-template.js');
    browser.KDOL_PAYMENT_NOTICE = require('../payment-notice-core.js');
    browser.KDOL_PAYMENT_NOTICE_TEMPLATE = require('../payment-notice-template.js');
    browser.KDOL_PAYMENT_PROPOSAL = require('../payment-proposal-core.js');
    browser.KDOL_PAYMENT_PROPOSAL_TEMPLATE = require('../payment-proposal-template.js');
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'document-types.js'), 'utf8'), browser);
    const types = browser.KDOL_DOCUMENT_TYPES;
    assert.ok(types.every(type => type.format.standardId === format.rules.id));
    assert.equal(types[0].format.policy, 'standard');
    assert.equal(types[0].format.geometryIssues.length, 0);
    assert.ok(types.slice(1).every(type => type.format.policy === 'preserve-source'));
    assert.ok(types[1].format.geometryIssues.some(issue => issue.includes('A4')));
    assert.equal(types[1].paper, 'Letter');
    assert.throws(() => format.registerDocumentType({ id: 'new', model: {}, template: types[1].template }), /chưa được chuẩn hóa/);
});

test('a new standard template gets A4, role styles, signature clearance and a header that hides the first page number', () => {
    const program = `from scripts.document_format import prepare_template,NS,W
import xml.etree.ElementTree as E,json
doc='<w:document xmlns:w="'+W+'"><w:body>'+''.join('<w:p><w:r><w:t>'+text+'</w:t></w:r></w:p>' for text in ['Country','Motto','Issuer','Title','Body','Authority','Position','Name','Recipients','Archive'])+'<w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr></w:body></w:document>'
entries={'word/document.xml':doc,'word/styles.xml':'<w:styles xmlns:w="'+W+'"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"/></w:styles>','word/_rels/document.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>','[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'}
roles={name:['w:body/w:p['+str(index)+']'] for index,name in [(1,'nationalTitle'),(2,'nationalMotto'),(3,'issuingOrganization'),(4,'documentTitle'),(6,'signingAuthority'),(7,'signerTitle'),(8,'signerName'),(9,'recipientsHeading'),(10,'recipientList')]}
result=prepare_template(entries,roles)
assert entries['word/document.xml']==doc
root=E.fromstring(result['entries']['word/document.xml']);section=root.find('.//w:sectPr',NS)
assert section.find('w:pgSz',NS).get('{'+W+'}w')=='11906'
assert section.find('w:pgMar',NS).get('{'+W+'}left')=='1701'
assert section.find('w:titlePg',NS) is not None
assert len(section.findall('w:headerReference',NS))==2
paragraphs=root.find('w:body',NS).findall('w:p',NS)
assert paragraphs[4].find('w:pPr/w:spacing',NS).get('{'+W+'}after')=='120'
assert paragraphs[4].find('w:pPr/w:ind',NS).get('{'+W+'}firstLine')=='567'
assert paragraphs[7].find('w:pPr/w:spacing',NS).get('{'+W+'}before')=='2551'
assert paragraphs[7].find('w:r/w:rPr/w:i',NS).get('{'+W+'}val')=='0'
assert paragraphs[7].find('w:r/w:rPr/w:b',NS).get('{'+W+'}val')=='1'
assert paragraphs[9].find('w:r/w:rPr/w:sz',NS).get('{'+W+'}val')=='22'
assert ' PAGE ' in result['entries']['word/header-kdol.xml']
assert ' PAGE ' not in result['entries']['word/header-kdol-first.xml']
for xml in result['entries'].values(): E.fromstring(xml)
print(json.dumps(result))`;
    const result = spawnSync('python', ['-c', program], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    assert.equal(result.status, 0, result.stderr);
    const template = JSON.parse(result.stdout);
    const type = format.registerDocumentType({ id: 'new-standard', model: {}, template });
    assert.equal(type.format.policy, 'standard');
    assert.equal(type.paper, 'A4');
    assert.deepEqual(type.format.geometryIssues, []);
    assert.ok(template.css.includes('@page:first{@top-center{content:none}}'));
    assert.ok(template.css.includes('margin-top:45mm'));
});
