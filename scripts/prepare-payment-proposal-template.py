"""Prepare the supplied payment deferral proposal, retaining native Word formatting.

Usage: python scripts/prepare-payment-proposal-template.py <original.docx>
The source is read only; document contents are treated solely as template data.
"""
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import importlib.util
import json
import re
import sys
import xml.etree.ElementTree as ET

spec = importlib.util.spec_from_file_location('notice_template', Path(__file__).with_name('prepare-payment-notice-template.py'))
notice = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notice)
renderer = notice.renderer
NS, W = renderer.NS, renderer.W


def append_value(paragraph, field):
    """Use the last existing text run so its original style remains intact."""
    target = paragraph.findall('.//w:t', NS)[-1]
    content = target.text or ''
    target.text = content + ('' if content.endswith((' ', '\t')) else ' ') + '{{' + field + '}}'
    target.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')


def render_table(original):
    # Apply table borders to preview cells. The native XML remains untouched.
    table = deepcopy(original)
    rows = table.findall('w:tr', NS)
    for row_index, row in enumerate(rows):
        cells = row.findall('w:tc', NS)
        for column, cell in enumerate(cells):
            properties = cell.find('w:tcPr', NS)
            borders = properties.find('w:tcBorders', NS)
            if borders is None:
                borders = ET.SubElement(properties, f'{{{W}}}tcBorders')
            for side, fallback in [('top', 'insideH' if row_index else 'top'), ('bottom', 'insideH' if row_index < len(rows) - 1 else 'bottom'),
                                   ('left', 'insideV' if column else 'left'), ('right', 'insideV' if column < len(cells) - 1 else 'right')]:
                inherited = table.find('w:tblPr/w:tblBorders/w:' + fallback, NS)
                if borders.find('w:' + side, NS) is None and inherited is not None:
                    border = deepcopy(inherited)
                    border.tag = f'{{{W}}}{side}'
                    borders.append(border)
    markup = renderer.table_html(table)
    for row in rows:
        rules = []
        height = renderer.value(row, 'w:trPr/w:trHeight')
        if height:
            rules.append(f'height:{int(height) / 20:g}pt')
        if row.find('w:trPr/w:cantSplit', NS) is not None:
            rules.append('break-inside:avoid')
        markup = markup.replace('<tr>', '<tr style="' + ';'.join(rules) + '">', 1)
    return markup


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
        renderer.configure_styles(styles)
        header_rows = nodes[0].findall('w:tr', NS)
        unit = header_rows[0].findall('w:tc', NS)[0].findall('w:p', NS)[1]
        renderer.replace_text(unit, 'TỔ / CỬA HÀNG', '{{salesUnit}}')
        number, date = [cell.find('w:p', NS) for cell in header_rows[1].findall('w:tc', NS)]
        renderer.replace_text(number, '….', '{{documentNumber}}')
        renderer.replace_text(number, 'tổ/CH', '{{unitCode}}')
        for old, new in [('18', '{{day}}'), ('11', '{{month}}'), ('2026', '{{year}}')]:
            renderer.replace_text(date, old, new)
        for index, old, field in [
            (12, '..', 'customerName'), (13, '..', 'taxCode'), (14, '..', 'installationAddresses'),
            (15, '..', 'servicePackage'), (16, '..', 'transactionCode'), (19, '…', 'reason'),
            (20, '....', 'amount'), (21, '....../....../........', 'installationDate'),
            (22, '....../....../........', 'paymentDate'),
        ]:
            prefix = ' ' if index in [14, 19] else ''
            renderer.replace_text(nodes[index], old, prefix + '{{' + field + '}}')
        append_value(nodes[23], 'customerPaymentContact')
        append_value(nodes[24], 'salesResponsible')
        footer = nodes[28].find('w:tr', NS).findall('w:tc', NS)
        left, right = footer[0].findall('w:p', NS), footer[1].findall('w:p', NS)
        renderer.replace_text(left[2], '…,', '{{archiveUnit}},')
        renderer.replace_text(left[2], '…', '{{archiveOfficer}}')
        append_value(left[5], 'eofficeNumber')
        renderer.replace_text(right[0], 'TỔ TRƯỞNG / CHT', '{{signerTitle}}')
        renderer.replace_text(right[-1], 'Họ tên', '{{signerName}}')
        xml = notice.xml_with_namespaces(root, namespaces)
        entries = {name: archive.read(name).decode('utf-8') for name in sorted(archive.namelist()) if name.startswith('word/') and name.endswith('.xml') and not name.startswith('word/_rels/')}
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
        markup = ''.join(renderer.paragraph_html(node) if node.tag == f'{{{W}}}p' else render_table(node) if node.tag == f'{{{W}}}tbl' else '' for node in body)
        # Reproduce the two floating header rules without copying drawing fallbacks
        # into HTML. Their original drawing XML remains in the Word file.
        for token, length, top, left_pos in [('{{salesUnit}}', 106.25, 17.05, 64.5), ('Độc lập - Tự do - Hạnh phúc', 145.35, 17, 55.35)]:
            paragraphs = re.findall(r'<p\b[^>]*>.*?</p>', markup)
            target = next(paragraph for paragraph in paragraphs if token in paragraph)
            decorated = target.replace('<p style="', '<p style="position:relative;', 1).replace('</p>', f'<span aria-hidden="true" style="position:absolute;left:{left_pos:g}pt;top:{top:g}pt;width:{length:g}pt;border-top:0.75pt solid #000"></span></p>')
            markup = markup.replace(target, decorated, 1)
        # Match the source's PAGE/NUMPAGES footer in browsers supporting paged
        # margin boxes; Word retains the original footer part and field codes.
        footer_css = '@page{@bottom-right{content:counter(page) "/" counter(pages);font-family:"Times New Roman";font-size:10pt;vertical-align:bottom;padding-bottom:24.4pt}}'
        result = {'source': Path(source).name, 'entries': entries, 'css': renderer.document_css(root, styles) + footer_css, 'html': markup}
        output = Path(__file__).resolve().parent.parent / 'payment-proposal-template.js'
        output.write_text('/* Generated from the supplied payment proposal; see scripts/prepare-payment-proposal-template.py. */\n(function(root) { const template = ' + json.dumps(result, ensure_ascii=False) + '; if (typeof module === "object" && module.exports) module.exports = template; else root.KDOL_PAYMENT_PROPOSAL_TEMPLATE = template; })(globalThis);\n', encoding='utf-8')
        print(f'Prepared {output.name}: {output.stat().st_size} bytes')


if __name__ == '__main__':
    prepare(sys.argv[1])
