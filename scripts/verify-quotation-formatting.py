"""Audit exported quotation properties against the supplied VNPT format guide.

Usage: python scripts/verify-quotation-formatting.py [original-business-form.docx]
The optional source checks retained business clauses, not typography.
No Word installation, rendering process or network access is needed.
"""
from pathlib import Path
from zipfile import ZipFile
import json
import subprocess
import sys
import xml.etree.ElementTree as ET
import document_format as fmt

ROOT = Path(__file__).resolve().parent.parent
W, NS = fmt.W, fmt.NS


def attribute(node, path, name='val'):
    found = node.find(path, NS)
    assert found is not None, f'Missing property: {path}'
    return found.get(f'{{{W}}}{name}')


def text(node):
    return ''.join(part.text or '' for part in node.findall('.//w:t', NS))


def verify(source=None):
    program = """
const c=require('./quotation-core.js'),t=require('./quotation-template.js');
const f={...c.defaults(),unitCode:'CSKH',quoteNumber:'7',date:'2026-03-05',subject:'Internet doanh nghiệp',
customerName:'Công ty Ánh Dương',customerAddress:'123 Nguyễn Huệ, TP. Hồ Chí Minh',taxCode:'0312345678',
recipientName:'Nguyễn Văn An',recipientPhone:'0901234567',recipientEmail:'an@example.com',
contactName:'Trần Thị Bình',contactPhone:'0912345678',contactEmail:'binh@vnpt.vn',directorUnit:'TT CSKH',directorName:'Lê Văn Cường',
installationAddresses:'Địa chỉ 1\\nĐịa chỉ 2',lines:[{...c.blankLine(),description:'Internet',unitPrice:100000}]};
process.stdout.write(JSON.stringify({entries:c.documentEntries(f,t),html:c.preview(f,t),withoutAnnex:c.documentEntries({...f,omitInstallationAddress:true},t),format:t.formatStandard}));
"""
    output = json.loads(subprocess.check_output(['node', '-e', program], cwd=ROOT).decode('utf-8'))
    entries = output['entries']
    root = ET.fromstring(entries['word/document.xml'])
    paragraphs = root.findall('.//w:p', NS)
    checks = 0

    def paragraph(prefix):
        return next(p for p in paragraphs if text(p).startswith(prefix))

    def role(prefix, name):
        nonlocal checks
        p = paragraph(prefix)
        expected = fmt.RULES['roles'][name]
        for run in p.findall('w:r', NS):
            if not text(run).strip():
                continue
            assert expected['sizeRangePt'][0] <= int(attribute(run, 'w:rPr/w:sz')) / 2 <= expected['sizeRangePt'][1]
            assert attribute(run, 'w:rPr/w:rFonts', 'ascii') == 'Times New Roman'
            for flag, prop in [('bold', 'b'), ('italic', 'i')]:
                if flag in expected:
                    assert attribute(run, 'w:rPr/w:' + prop) == ('1' if expected[flag] else '0'), (name, flag)
            checks += 1
        return p

    assert output['format'] == fmt.RULES['id']
    for section in root.findall('.//w:sectPr', NS):
        assert attribute(section, 'w:pgSz', 'w') == fmt.twips(210)
        assert attribute(section, 'w:pgSz', 'h') == fmt.twips(297)
        for side, mm in fmt.RULES['marginsMm'].items():
            assert attribute(section, 'w:pgMar', side) == fmt.twips(mm)
            checks += 1
    for prefix, name in [('VIỄN THÔNG TP.', 'parentOrganization'), ('TRUNG TÂM', 'issuingOrganization'),
                         ('CỘNG HOÀ', 'nationalTitle'), ('Độc lập', 'nationalMotto'),
                         ('Số:', 'documentReference'), ('TP. Hồ Chí Minh,', 'placeAndDate'),
                         ('BẢNG BÁO GIÁ', 'documentTitle'), ('Về việc cung cấp', 'documentSubject'),
                         ('-   Kính gửi', 'recipient'), ('Nơi nhận:', 'recipientsHeading'),
                         ('- Lưu:', 'recipientList'), ('TUQ.', 'signingAuthority'),
                         ('PHÓ GIÁM ĐỐC', 'signerTitle'), ('Lê Văn Cường', 'signerName'),
                         ('Phụ lục', 'appendixHeading'), ('ĐỊA CHỈ LẮP ĐẶT', 'appendixTitle'),
                         ('Kèm theo báo giá', 'appendixReference')]:
        role(prefix, name)
    for prefix in ['VIỄN THÔNG TP.', 'TRUNG TÂM', 'CỘNG HOÀ', 'Độc lập']:
        assert attribute(paragraph(prefix), 'w:pPr/w:spacing', 'line') == '240'
    # The user explicitly chose 65 pt instead of the guide's 45–50 mm gap.
    assert attribute(paragraph('Lê Văn Cường'), 'w:pPr/w:spacing', 'before') == str(65 * 20)
    for p in root.findall('w:body/w:p', NS):
        if text(p).startswith(('VNPT TP.HCM', '-Báo giá')):
            assert int(attribute(p, 'w:pPr/w:spacing', 'after')) >= 120
            assert attribute(p, 'w:pPr/w:jc') == 'both'
    assert len(root.findall('.//w:pBdr/w:bottom', NS)) == 3
    assert not any(n.get(f'{{{W}}}val') not in ['none', '0'] for n in root.findall('.//w:rPr/w:u', NS))
    sections = root.findall('.//w:sectPr', NS)
    assert len(sections) == 2
    assert sections[0].find('w:titlePg', NS) is not None
    assert attribute(sections[1], 'w:titlePg') == '0'
    assert all(attribute(s, 'w:pgNumType', 'start') == '1' for s in sections)
    assert ' PAGE ' in entries['word/header-kdol.xml']
    assert ' PAGE ' not in entries['word/header-kdol-first.xml']
    assert 'ngày 05 tháng 3 năm 2026 của TRUNG TÂM' in text(paragraph('Kèm theo báo giá'))
    assert '(1b).' in text(paragraph('- Lưu:'))
    signature_row = root.findall('w:body/w:tbl', NS)[-1].find('w:tr', NS)
    assert signature_row.find('w:trPr/w:cantSplit', NS) is not None
    assert list(signature_row).index(signature_row.find('w:trPr', NS)) < list(signature_row).index(signature_row.find('w:tc', NS))
    blocks = list(root.find('w:body', NS))
    signature = root.findall('w:body/w:tbl', NS)[-1]
    closing_notes = blocks[blocks.index(signature) - 2:blocks.index(signature)]
    assert all(text(p).startswith('-Báo giá') and attribute(p, 'w:pPr/w:keepNext') == '1' for p in closing_notes)
    assert '<section class="quote-closing">' in output['html']
    assert '.quote-closing,.quote-signature{break-inside:avoid}' in output['html']
    without = ET.fromstring(output['withoutAnnex']['word/document.xml'])
    assert len(without.findall('.//w:sectPr', NS)) == 1
    for xml in entries.values():
        ET.fromstring(xml)
    if source:
        with ZipFile(source) as archive:
            original = text(ET.fromstring(archive.read('word/document.xml')))
        for clause in ['Báo giá có giá trị pháp lý', 'Quý khách hàng vui lòng không chấp nhận các báo giá không được xác thực.']:
            assert clause in original and clause in text(root)
    print(json.dumps({'passed': True, 'format': output['format'], 'styledRunsChecked': checks, 'nativeSections': len(sections)}, ensure_ascii=False))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    verify(sys.argv[1] if len(sys.argv) > 1 else None)
