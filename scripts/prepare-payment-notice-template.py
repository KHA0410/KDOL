"""Prepare MAU_TBCK_2026_NEW.docx without changing its Word formatting.

Usage: python scripts/prepare-payment-notice-template.py <original.docx>
The source is read only. Only editable text is replaced; drawings and their
fallbacks remain in the native DOCX. No document commands or add-ins are run.
"""
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import json
import importlib.util
import re
import sys
import xml.etree.ElementTree as ET

spec = importlib.util.spec_from_file_location('quotation_template', Path(__file__).with_name('prepare-quotation-template.py'))
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)
NS, W = renderer.NS, renderer.W
configure_styles, document_css = renderer.configure_styles, renderer.document_css
paragraph_html, replace_text, table_html, text = renderer.paragraph_html, renderer.replace_text, renderer.table_html, renderer.text


def xml_with_namespaces(root, namespaces):
    xml = ET.tostring(root, encoding='unicode')
    declared = set(re.findall(r'xmlns(?::([\w]+))?=', xml.split('>', 1)[0]))
    missing = ''.join(f' xmlns:{prefix}="{uri}"' for prefix, uri in namespaces.items() if prefix and prefix not in declared)
    return xml.replace('>', missing + '>', 1)


def render_body(root):
    body = deepcopy(root.find('w:body', NS))
    # Word stores drawing and VML alternatives together; the HTML preview displays
    # the first text box once rather than duplicating all compatibility fallbacks.
    for parent in list(body.iter()):
        for child in list(parent):
            if child.tag != f'{{{W}}}p':
                continue
            boxes = child.findall('.//w:txbxContent', NS)
            if boxes:
                position = list(parent).index(child)
                parent.remove(child)
                for index, paragraph in enumerate(boxes[0].findall('w:p', NS)):
                    parent.insert(position + index, deepcopy(paragraph))
    output = []
    for node in body:
        if node.tag == f'{{{W}}}p':
            output.append(paragraph_html(node))
        elif node.tag == f'{{{W}}}tbl':
            output.append(table_html(node))
        elif node.tag == 'PAYMENT_LINES':
            output.append('<div class="document-payment-lines">{{LINES}}</div>')
    return ''.join(output)


def prepare(source):
    with ZipFile(source) as archive:
        original = archive.read('word/document.xml')
        namespaces = {prefix: uri for _, (prefix, uri) in ET.iterparse(BytesIO(original), events=['start-ns'])}
        for prefix, uri in namespaces.items():
            if prefix and not re.fullmatch(r'ns\d+', prefix):
                ET.register_namespace(prefix, uri)
        root = ET.fromstring(original)
        body = root.find('w:body', NS)
        nodes = list(body)
        styles = archive.read('word/styles.xml').decode('utf-8')
        configure_styles(styles)
        header_rows = nodes[0].findall('w:tr', NS)
        number = header_rows[1].findall('w:tc', NS)[0].find('w:p', NS)
        date = header_rows[1].findall('w:tc', NS)[1].find('w:p', NS)
        replace_text(number, '…', '{{documentNumber}}')
        replace_text(date, 'ngày 02', 'ngày {{day}}')
        replace_text(date, '11', '{{month}}')
        replace_text(date, '2026', '{{year}}')
        replacements = {
            3: [('…', '{{serviceName}}')],
            5: [('CÔNG TY CỔ PHẦN …', '{{customerName}}')],
            6: [('…', '{{customerAddress}}')],
            7: [('…', '{{taxCode}}')],
            8: [('…', '{{contractNumber}}')],
            9: [('…', '{{serviceName}}')],
            11: [('…', '{{total}}')],
            12: [('… nghìn đồng chẵn', '{{amountWords}}')],
            13: [('…', '{{total}}')],
            15: [('VNPT THÀNH PHỐ HỒ CHÍ MINH', '{{beneficiaryName}}')],
            16: [('0300954529', '{{beneficiaryTaxCode}}')],
            17: [('1058561111', '{{bankAccount}}')],
            18: [('Ngân Hàng TMCP Ngoại Thương Việt Nam (VCB) CN TP.Hồ Chí Minh', '{{bankName}}')],
            19: [('[mã thanh toán | username]', '{{paymentCode}}'), ('[SĐT KH phụtráchthanhtoán]', '{{customerPaymentPhone}}')],
        }
        for index, fields in replacements.items():
            for old, new in fields:
                replace_text(nodes[index], old, new)
        line = deepcopy(nodes[10])
        replace_text(line, 'gói …:', 'gói {{description}}:')
        replace_text(line, '… đồng', '{{amount}} đồng')
        body.remove(nodes[10])
        body.insert(10, ET.Element('PAYMENT_LINES'))
        footer = nodes[22].find('w:tr', NS).findall('w:tc', NS)
        left, right = footer[0].findall('w:p', NS), footer[1].findall('w:p', NS)
        replace_text(left[2], '…', '{{archiveOfficer}}')
        replace_text(left[5], '……..', '{{eofficeNumber}}')
        replace_text(right[0], text(right[0]), '{{signingAuthority}}')
        replace_text(right[1], 'PHÓ GIÁM ĐỐC', '{{signerTitle}}')
        replace_text(right[-1], 'Nguyễn Đặng Anh Tuấn', '{{signerName}}')
        for textbox in footer[0].findall('.//w:txbxContent', NS):
            paragraphs = textbox.findall('w:p', NS)
            for paragraph, field in zip(paragraphs[:3], ['contactName', 'contactPhone', 'contactEmail']):
                current = text(paragraph)
                editable = current.split(':', 1)[1].strip()
                replace_text(paragraph, editable, '{{' + field + '}}')
        xml = xml_with_namespaces(root, namespaces).replace('<PAYMENT_LINES />', '{{LINES}}')
        allowed = {name for name in archive.namelist() if name.startswith('word/') and name.endswith('.xml') and not name.startswith('word/_rels/')}
        entries = {name: archive.read(name).decode('utf-8') for name in sorted(allowed)}
        entries['word/document.xml'] = xml
        entries['_rels/.rels'] = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
        rels = ET.fromstring(archive.read('word/_rels/document.xml.rels'))
        for relationship in list(rels):
            if 'customXml' in relationship.get('Type', '') or relationship.get('TargetMode') == 'External':
                rels.remove(relationship)
        entries['word/_rels/document.xml.rels'] = ET.tostring(rels, encoding='unicode')
        types = ET.fromstring(archive.read('[Content_Types].xml'))
        for item in list(types):
            path = item.get('PartName')
            if path and path.lstrip('/') not in entries:
                types.remove(item)
        entries['[Content_Types].xml'] = ET.tostring(types, encoding='unicode')
        result = {
            'source': Path(source).name, 'entries': entries, 'css': document_css(root, styles),
            'html': render_body(root), 'lineXml': xml_with_namespaces(line, namespaces), 'lineHtml': paragraph_html(line),
        }
        output = Path(__file__).resolve().parent.parent / 'payment-notice-template.js'
        output.write_text('/* Generated from MAU_TBCK_2026_NEW.docx; see scripts/prepare-payment-notice-template.py. */\n(function(root) { const template = ' + json.dumps(result, ensure_ascii=False) + '; if (typeof module === "object" && module.exports) module.exports = template; else root.KDOL_PAYMENT_NOTICE_TEMPLATE = template; })(globalThis);\n', encoding='utf-8')
        print(f'Prepared {output.name}: {output.stat().st_size} bytes')


if __name__ == '__main__':
    prepare(sys.argv[1])
