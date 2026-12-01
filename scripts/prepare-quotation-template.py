"""Keep the quotation's business content, normalized to the shared VNPT format.

Usage: python scripts/prepare-quotation-template.py <path-to-original.docx>
The original file is read only. No macros, add-ins or document instructions are executed.
"""
from copy import deepcopy
from pathlib import Path
from zipfile import ZipFile
import html
import json
import re
import sys
import xml.etree.ElementTree as ET
import document_format as fmt

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
NS = {'w': W}
ET.register_namespace('w', W)
ET.register_namespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
PARAGRAPH_STYLES = {}
DEFAULT_STYLE = None


def configure_styles(styles):
    global PARAGRAPH_STYLES, DEFAULT_STYLE
    root = ET.fromstring(styles)
    PARAGRAPH_STYLES = {style.get(f'{{{W}}}styleId'): style for style in root.findall('w:style', NS)}
    DEFAULT_STYLE = next((key for key, style in PARAGRAPH_STYLES.items() if style.get(f'{{{W}}}type') == 'paragraph' and style.get(f'{{{W}}}default') == '1'), None)


def merge_properties(base, override):
    result = deepcopy(base) if base is not None else ET.Element(f'{{{W}}}pPr')
    if override is not None:
        result.attrib.update(override.attrib)
        for child in override:
            existing = result.find(child.tag)
            if existing is None:
                result.append(deepcopy(child))
            else:
                index = list(result).index(existing)
                result.remove(existing)
                result.insert(index, merge_properties(existing, child))
    return result


def inherited_properties(style_id, name, seen=None):
    seen = set() if seen is None else seen
    style = PARAGRAPH_STYLES.get(style_id)
    if style is None or style_id in seen:
        return None
    seen.add(style_id)
    parent = style.find('w:basedOn', NS)
    base = inherited_properties(parent.get(f'{{{W}}}val'), name, seen) if parent is not None else None
    return merge_properties(base, style.find('w:' + name, NS))


def text(node):
    return ''.join(part.text or '' for part in node.findall('.//w:t', NS))


def replace_text(paragraph, original, replacement):
    """Replace only placeholder characters; retain every run, style and tab."""
    nodes = paragraph.findall('.//w:t', NS)
    combined = ''.join(node.text or '' for node in nodes)
    if combined.count(original) != 1:
        raise ValueError(f'Expected one occurrence of {original!r}: {combined!r}')
    start = combined.index(original)
    end = start + len(original)
    position = 0
    inserted = False
    for node in nodes:
        content = node.text or ''
        next_position = position + len(content)
        if position < end and next_position > start:
            prefix = content[:max(0, start - position)]
            suffix = content[max(0, end - position):]
            node.text = prefix + (replacement if not inserted else '') + suffix
            node.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
            inserted = True
        position = next_position


def replace_placeholder(paragraph, replacement):
    placeholder = re.search(r'\[[^\]]*\]', text(paragraph))
    if placeholder is None:
        raise ValueError(f'No editable placeholder in {text(paragraph)!r}')
    replace_text(paragraph, placeholder.group(), replacement)


def append_text(paragraph, replacement):
    run = ET.SubElement(paragraph, f'{{{W}}}r')
    previous = paragraph.findall('w:r', NS)[:-1]
    properties = previous[-1].find('w:rPr', NS) if previous else None
    if properties is not None:
        run.append(deepcopy(properties))
    ET.SubElement(run, f'{{{W}}}t', {'{http://www.w3.org/XML/1998/namespace}space': 'preserve'}).text = replacement


def set_text(paragraph, value):
    run = paragraph.find('w:r', NS)
    properties = deepcopy(run.find('w:rPr', NS)) if run is not None else None
    for child in list(paragraph):
        if child.tag != f'{{{W}}}pPr':
            paragraph.remove(child)
    run = ET.SubElement(paragraph, f'{{{W}}}r')
    if properties is not None:
        run.append(properties)
    ET.SubElement(run, f'{{{W}}}t', {'{http://www.w3.org/XML/1998/namespace}space': 'preserve'}).text = value


def set_cell(cell, value):
    paragraphs = cell.findall('w:p', NS)
    set_text(paragraphs[0], value)
    for p in paragraphs[1:]:
        cell.remove(p)


def value(node, path, attr='val', default=None):
    child = node.find(path, NS)
    return child.get(f'{{{W}}}{attr}', default) if child is not None else default


def paragraph_html(p, nowrap=False):
    p = deepcopy(p)
    style_id = value(p, 'w:pPr/w:pStyle', default=DEFAULT_STYLE)
    inherited = inherited_properties(style_id, 'pPr')
    direct = p.find('w:pPr', NS)
    effective = merge_properties(inherited, direct)
    effective.tag = f'{{{W}}}pPr'
    if direct is not None:
        p.remove(direct)
    p.insert(0, effective)
    css = []
    if nowrap:
        css.append('white-space:nowrap')
    align = value(p, 'w:pPr/w:jc')
    if align:
        css.append('text-align:' + {'both': 'justify'}.get(align, align))
    for field, prop in [('before', 'margin-top'), ('after', 'margin-bottom')]:
        amount = value(p, 'w:pPr/w:spacing', field)
        if amount:
            css.append(f'{prop}:{int(amount) / 20:g}pt')
    indent = value(p, 'w:pPr/w:ind', 'left')
    if indent:
        css.append(f'margin-left:{int(indent) / 20:g}pt')
    right = value(p, 'w:pPr/w:ind', 'right')
    if right:
        css.append(f'margin-right:{int(right) / 20:g}pt')
    if not p.findall('w:r', NS):
        size = value(p, 'w:pPr/w:rPr/w:sz')
        if size:
            css.append(f'font-size:{int(size) / 2:g}pt')
    first = value(p, 'w:pPr/w:ind', 'firstLine')
    hanging = value(p, 'w:pPr/w:ind', 'hanging')
    if first or hanging:
        css.append(f'text-indent:{(int(first) if first else -int(hanging)) / 20:g}pt')
    line = value(p, 'w:pPr/w:spacing', 'line')
    rule = value(p, 'w:pPr/w:spacing', 'lineRule', 'auto')
    if line:
        # Word's "single" line uses font ascent/descent/leading, not simply 1em.
        # Other document templates retain their previous rendering via fallback 1.
        css.append(f'line-height:calc(var(--kdol-auto-line-height,1) * {int(line) / 240:g})' if rule == 'auto' else f'line-height:{int(line) / 20:g}pt')
    if p.find('w:pPr/w:keepNext', NS) is not None and value(p, 'w:pPr/w:keepNext', default='1') not in ['0', 'false', 'off']:
        css.append('break-after:avoid')
    if p.find('w:pPr/w:keepLines', NS) is not None and value(p, 'w:pPr/w:keepLines', default='1') not in ['0', 'false', 'off']:
        css.append('break-inside:avoid')
    if p.find('w:pPr/w:pageBreakBefore', NS) is not None and value(p, 'w:pPr/w:pageBreakBefore', default='1') not in ['0', 'false', 'off']:
        css.append('break-before:page')
    if value(p, 'w:pPr/w:widowControl') in ['0', 'false', 'off']:
        css.extend(['orphans:1', 'widows:1'])
    segments = ['']
    for run in p.findall('w:r', NS):
        style = []
        if value(run, 'w:rPr/w:b', default='1') not in ['0', 'false', 'off'] and run.find('w:rPr/w:b', NS) is not None:
            style.append('font-weight:bold')
        if value(run, 'w:rPr/w:i', default='1') not in ['0', 'false', 'off'] and run.find('w:rPr/w:i', NS) is not None:
            style.append('font-style:italic')
        underline = value(run, 'w:rPr/w:u')
        if underline and underline != 'none':
            style.append('text-decoration:underline')
        if run.find('w:rPr/w:caps', NS) is not None and value(run, 'w:rPr/w:caps', default='1') not in ['0', 'false', 'off']:
            style.append('text-transform:uppercase')
        vertical = value(run, 'w:rPr/w:vertAlign')
        if vertical in ['superscript', 'subscript']:
            style.extend(['vertical-align:' + ('super' if vertical == 'superscript' else 'sub'), 'font-size:65%'])
        size = value(run, 'w:rPr/w:sz')
        if size and vertical not in ['superscript', 'subscript']:
            style.append(f'font-size:{int(size) / 2:g}pt')
        letter_spacing = value(run, 'w:rPr/w:spacing')
        if letter_spacing:
            style.append(f'letter-spacing:{int(letter_spacing) / 20:g}pt')
        for child in run:
            if child.tag == f'{{{W}}}tab':
                segments.append('')
            elif child.tag in [f'{{{W}}}br', f'{{{W}}}cr']:
                segments[-1] += '<br>'
            elif child.tag == f'{{{W}}}t' and child.text:
                segments[-1] += f'<span style="{";".join(style)}">{html.escape(child.text)}</span>'
    if len(segments) > 1:
        stops = [int(tab.get(f'{{{W}}}pos')) for tab in p.findall('w:pPr/w:tabs/w:tab', NS)]
        start = int(indent or 0) + int(first or 0) - int(hanging or 0)
        rendered = ''
        for index, segment in enumerate(segments[:-1]):
            stop = stops[index] if index < len(stops) else start + 720
            width = (stop - start) / 20
            rendered += f'<span class="quote-tab-prefix" style="display:inline-block;width:{width:g}pt;text-indent:0;white-space:pre">{segment}</span>'
            start = stop
        rendered += segments[-1]
    else:
        rendered = segments[0]
    spacing_attribute = ' data-quote-spacing="body"' if style_id == 'KDOLBody' else ''
    return f'<p{spacing_attribute} style="{";".join(css)}">{rendered or "&nbsp;"}</p>'


def row_html(row, table):
    cells = []
    for cell in row.findall('w:tc', NS):
        css = []
        for side in ['top', 'right', 'bottom', 'left']:
            margin = value(cell, 'w:tcPr/w:tcMar/w:' + side, 'w')
            if margin is None:
                margin = value(table, 'w:tblPr/w:tblCellMar/w:' + side, 'w', '0')
            css.append(f'padding-{side}:{int(margin) / 20:g}pt')
            border = cell.find('w:tcPr/w:tcBorders/w:' + side, NS)
            if border is not None and border.get(f'{{{W}}}val') not in ['none', 'nil']:
                size = int(border.get(f'{{{W}}}sz', '4')) / 8
                css.append(f'border-{side}:{size:g}pt solid #000')
        fill = value(cell, 'w:tcPr/w:shd', 'fill')
        if fill and fill != 'auto':
            css.append('background-color:#' + fill)
        vertical = value(cell, 'w:tcPr/w:vAlign', default='top')
        css.append('vertical-align:' + {'center': 'middle'}.get(vertical, vertical))
        span = value(cell, 'w:tcPr/w:gridSpan', default='1')
        nowrap = cell.find('w:tcPr/w:noWrap', NS) is not None and value(cell, 'w:tcPr/w:noWrap', default='1') not in ['0', 'false', 'off']
        content = ''.join(paragraph_html(p, nowrap=nowrap) if p.tag == f'{{{W}}}p' else '{{' + p.tag[6:] + '}}' if p.tag in ['QUOTE_ISSUER_RULE', 'QUOTE_MOTTO_RULE'] else '' for p in cell)
        cells.append(f'<td colspan="{span}" style="{";".join(css)}">{content}</td>')
    return '<tr>' + ''.join(cells) + '</tr>'


def table_html(table, pricing=False):
    grid = [int(c.get(f'{{{W}}}w')) for c in table.findall('w:tblGrid/w:gridCol', NS)]
    cols = ''.join(f'<col style="width:{width / sum(grid) * 100:.4f}%">' for width in grid)
    rows = []
    bordered = value(table, 'w:tblPr/w:tblBorders/w:top') == 'single'
    for row in table:
        if row.tag == f'{{{W}}}tr':
            rows.append(row_html(row, table))
        elif row.tag in ['QUOTE_ROWS', 'QUOTE_TAXES']:
            rows.append('{{ROWS}}' if row.tag == 'QUOTE_ROWS' else '{{TAXES}}')
    cls = 'quote-price-table' if pricing else 'quote-layout-table'
    if pricing:
        body = '<thead>' + rows[0] + '</thead><tbody>' + ''.join(rows[1:]) + '</tbody>'
    else:
        body = '<tbody>' + ''.join(rows) + '</tbody>'
    table_style = ''
    width = value(table, 'w:tblPr/w:tblW', 'w')
    if width and int(width) > 0 and value(table, 'w:tblPr/w:tblW', 'type') == 'dxa':
        points = int(width) / 20
        table_style = f'width:{points:g}pt'
        if value(table, 'w:tblPr/w:jc') == 'center':
            table_style += f';margin-left:calc(50% - {points / 2:g}pt)'
    return f'<table class="{cls}" style="{table_style}" data-bordered="{str(bordered).lower()}"><colgroup>{cols}</colgroup>{body}</table>'


def document_css(root, styles):
    page = root.find('.//w:sectPr', NS)
    width = int(value(page, 'w:pgSz', 'w')) / 20
    height = int(value(page, 'w:pgSz', 'h')) / 20
    margins = [int(value(page, 'w:pgMar', side)) / 20 for side in ['top', 'right', 'bottom', 'left']]
    margin_css = ' '.join(f'{margin:g}pt' for margin in margins)
    defaults = ET.fromstring(styles).find('w:docDefaults/w:rPrDefault/w:rPr', NS)
    font = value(defaults, 'w:rFonts', 'ascii', 'Times New Roman')
    default_style = inherited_properties(DEFAULT_STYLE, 'rPr')
    default_size = value(default_style, 'w:sz', default='26') if default_style is not None else '26'
    size = int(value(defaults, 'w:sz', default=default_size)) / 2
    return (
        f'@page{{size:{width:g}pt {height:g}pt;margin:{margin_css}}}'
        # Mobile browsers must scale the whole paper, not inflate individual runs
        # independently of the exact line heights taken from Word.
        '*{box-sizing:border-box}html{background:#e5e7eb;-webkit-text-size-adjust:100%;text-size-adjust:100%}'
        f'body{{margin:0;color:#000;font-family:"{font}",Times,serif;font-size:{size:g}pt;line-height:1.15}}'
        f'.quote-paper{{width:{width:g}pt;min-height:{height:g}pt;margin:0 auto;background:#fff;padding:{margin_css}}}'
        'p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;orphans:2;widows:2}'
        'table{width:100%;border-collapse:collapse;table-layout:fixed}'
        'td{overflow-wrap:anywhere}thead{display:table-header-group}'
        # Keep the pricing grid visible even when mobile zoom would otherwise
        # round a thin collapsed border down to an invisible fraction of a pixel.
        '@media screen{.quote-price-table td{border-width:max(1pt,calc(1px / var(--kdol-preview-zoom,1)))!important}}'
        '.quote-annex{break-before:page;padding-top:0}.quote-annex h2{font-size:14pt;text-align:center;margin:0 0 12pt}'
        '.quote-annex p{margin:6pt 0}'
        '@media print{html{background:white}.quote-paper{width:auto;min-height:0;margin:0;padding:0}'
        'body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}'
    )


def prepare(source):
    with ZipFile(source) as archive:
        configure_styles(archive.read('word/styles.xml'))
        root = ET.fromstring(archive.read('word/document.xml'))
        body = root.find('w:body', NS)
        nodes = list(body)
        # Remove the template's editorial guidance from customer-facing exports.
        body.remove(nodes[0])
        body.remove(nodes[1])
        header = nodes[2].findall('w:tr', NS)
        sales_unit_cell = header[0].findall('w:tc', NS)[0]
        sales_unit = sales_unit_cell.findall('w:p', NS)[1]
        replace_placeholder(sales_unit, '{{salesUnit}}')
        number = header[1].findall('w:tc', NS)[0].find('w:p', NS)
        replace_text(number, '          ', ' {{quoteNumber}}')
        replace_text(number, '….', '{{unitCode}}')
        replace_text(number, '/BG-', '/{{documentCode}}-')
        date = header[1].findall('w:tc', NS)[1].find('w:p', NS)
        replace_text(date, 'ngày    tháng    năm', 'ngày {{day}} tháng {{month}} năm {{year}}')
        for index, replacement in {
            4: '{{subject}}', 5: '{{customerName}}', 10: '{{subject}}',
            14: '{{contactName}} – {{contactPhone}} – {{contactEmail}} – {{contactUnit}}',
            17: '{{extraNotes}}', 18: '{{validDays}}', 19: '{{territory}}',
        }.items():
            replace_placeholder(nodes[index], replacement)
        for index, key in [(6, 'customerAddress'), (7, 'installationSummary'), (8, 'taxCode')]:
            append_text(nodes[index], '{{' + key + '}}')
        for original, replacement in [('[ tên ]', '{{recipientName}}'), ('[ điện thoại ]', '{{recipientPhone}}'), ('[ email ]', '{{recipientEmail}}')]:
            replace_text(nodes[9], original, replacement)
        for paragraph in root.findall('.//w:p', NS):
            marker = re.search(r'\s*\(\s*\*\s*\)', text(paragraph))
            if marker:
                replace_text(paragraph, marker.group(), '')
        price_table = nodes[12]
        # Use explicit one-point black rules in native Word and printed PDF too.
        for border in price_table.findall('.//w:tblBorders/*', NS) + price_table.findall('.//w:tcBorders/*', NS):
            if border.get(f'{{{W}}}val') not in ['none', 'nil']:
                border.set(f'{{{W}}}sz', '8')
                border.set(f'{{{W}}}color', '000000')
        price_rows = price_table.findall('w:tr', NS)
        line_template = deepcopy(price_rows[1])
        for cell, key in zip(line_template.findall('w:tc', NS), ['index', 'description', 'unit', 'quantity', 'unitPrice', 'amount', 'note']):
            set_cell(cell, '{{' + key + '}}')
        tax_template = deepcopy(price_rows[3])
        tax_cells = tax_template.findall('w:tc', NS)
        replace_text(tax_cells[1].find('w:p', NS), '…', '{{rate}}')
        set_cell(tax_cells[5], '{{taxAmount}}')
        set_cell(price_rows[4].findall('w:tc', NS)[1], '{{total}}')
        for row in price_rows[1:4]:
            price_table.remove(row)
        # XML markers become complete rows, never user-supplied markup.
        price_table.insert(3, ET.Element('QUOTE_ROWS'))
        price_table.insert(4, ET.Element('QUOTE_TAXES'))
        signatures = nodes[21].find('w:tr', NS).findall('w:tc', NS)
        archive_line = signatures[0].findall('w:p', NS)[2]
        replace_text(archive_line, 'VT, ĐVBH', '{{archiveUnit}}')
        replace_placeholder(archive_line, '{{archiveOfficer}}')
        signer_paragraphs = signatures[1].findall('w:p', NS)
        # Add the user-requested second title line using the original heading's
        # centred, bold formatting, retaining all existing signature paragraphs.
        signer_title = deepcopy(signer_paragraphs[0])
        replace_text(signer_title, 'GIÁM ĐỐC', '{{signerTitle}}')
        replace_text(signer_title, '……', '')
        signatures[1].insert(list(signatures[1]).index(signer_paragraphs[1]), signer_title)
        replace_text(signer_paragraphs[0], 'GIÁM ĐỐC', '{{signingPrefix}}GIÁM ĐỐC')
        replace_text(signer_paragraphs[0], '……', ' {{directorUnit}}')
        replace_placeholder(signer_paragraphs[2], '{{directorName}}')
        # The source is a business form, not the authority for page typography.
        # Keep its fields/clauses while applying the supplied format guide.
        fmt.configure_page(root)
        for paragraph in body.findall('w:p', NS):
            fmt.apply_paragraph_role(paragraph, 'body')
        for tree in [root, line_template, tax_template]:
            for paragraph in tree.findall('.//w:tbl//w:p', NS) if tree is root else tree.findall('.//w:p', NS):
                fmt.apply_paragraph_role(paragraph, 'tableCell')
            for underline in tree.findall('.//w:rPr/w:u', NS):
                underline.set(f'{{{W}}}val', 'none')
        role_paragraphs = {
            'parentOrganization': [sales_unit_cell.findall('w:p', NS)[0]],
            'issuingOrganization': [sales_unit],
            'nationalTitle': [header[0].findall('w:tc', NS)[1].findall('w:p', NS)[0]],
            'nationalMotto': [header[0].findall('w:tc', NS)[1].findall('w:p', NS)[1]],
            'documentReference': [number], 'placeAndDate': [date],
            'documentTitle': [nodes[3]], 'documentSubject': [nodes[4]],
            'recipient': [nodes[i] for i in range(5, 10)],
            'sectionHeading': [nodes[13], nodes[15]],
            'recipientsHeading': [signatures[0].findall('w:p', NS)[0]],
            'recipientList': signatures[0].findall('w:p', NS)[1:],
            'signingAuthority': [signer_paragraphs[0]], 'signerTitle': [signer_title],
            'signerName': [signer_paragraphs[2]],
        }
        for role, paragraphs in role_paragraphs.items():
            for paragraph in paragraphs:
                fmt.apply_paragraph_role(paragraph, role)
        set_text(role_paragraphs['parentOrganization'][0], 'VIỄN THÔNG TP. HỒ CHÍ MINH')
        for paragraph in role_paragraphs['recipient'] + role_paragraphs['sectionHeading']:
            fmt.child(fmt.properties(paragraph), 'spacing', after=120)
        fmt.child(fmt.properties(nodes[13]), 'spacing', before=120)
        # Match the source form's label width, with continuation lines aligned
        # under the value instead of returning to the left margin.
        colon_position = 3133
        value_position = colon_position + 140
        # The dash and following spaces add about 5 mm, so this inset aligns
        # the label text with the introduction's 10 mm first-line indent.
        label_position = int(fmt.twips(5))
        for paragraph in role_paragraphs['recipient']:
            ppr = fmt.properties(paragraph)
            indent = fmt.child(ppr, 'ind', left=value_position, right=0, hanging=value_position - label_position)
            indent.attrib.pop(f'{{{W}}}firstLine', None)
            tabs = fmt.child(ppr, 'tabs')
            tabs.clear()
            for position in [colon_position, value_position]:
                ET.SubElement(tabs, f'{{{W}}}tab', {f'{{{W}}}val': 'left', f'{{{W}}}pos': str(position)})
            for run in paragraph.findall('w:r', NS):
                for part in list(run):
                    if part.tag == f'{{{W}}}t' and part.text == ': ':
                        part.text = ':'
                        run.insert(list(run).index(part) + 1, ET.Element(f'{{{W}}}tab'))
        fmt.child(fmt.properties(nodes[3]), 'spacing', before=240)
        # A tiny terminal paragraph avoids a trailing blank page after the signature table.
        terminal = nodes[22]
        if terminal.tag == f'{{{W}}}p' and not text(terminal).strip():
            fmt.child(fmt.properties(terminal), 'spacing', before=0, after=0, line=20, lineRule='exact')
            fmt.run_properties(fmt.properties(terminal), {'sizePt': 1})
        set_text(archive_line, '- Lưu: {{archiveUnit}}, {{archiveOfficer}} ({{archiveCopies}}b).')
        signatures[1].remove(signer_paragraphs[1])
        # User-requested quotation exception to the guide's 45–50 mm signing gap.
        fmt.child(fmt.properties(signer_paragraphs[2]), 'spacing', before=65 * 20, after=0, line=276, lineRule='auto')
        fmt.child(fmt.child(nodes[21].find('w:tr', NS), 'trPr'), 'cantSplit', val=1)
        # Save vertical space without changing text size, paragraph gaps or the
        # requested signing area. Single spacing is within the guide's 1–1.5 range.
        for tree in [root, line_template, tax_template]:
            for paragraph in tree.findall('.//w:p', NS):
                spacing = paragraph.find('w:pPr/w:spacing', NS)
                if spacing is not None and spacing.get(f'{{{W}}}lineRule', 'auto') == 'auto':
                    spacing.set(f'{{{W}}}line', '240')
        for index in [11, 20]:
            if nodes[index].tag == f'{{{W}}}p' and not text(nodes[index]).strip():
                body.remove(nodes[index])
        # If another page is needed, it must contain body text with the signing
        # block, rather than the signing block alone.
        for index in [18, 19]:
            fmt.child(fmt.properties(nodes[index]), 'keepNext', val=1)
        # Explicitly identify paragraphs that may switch to 1.5 spacing. Header,
        # document title, signature and technical separator paragraphs stay fixed.
        spacing_paragraphs = [p for p in body.findall('w:p', NS) if p not in [nodes[3], nodes[4], nodes[22]]]
        spacing_paragraphs += price_table.findall('.//w:p', NS)
        spacing_paragraphs += line_template.findall('.//w:p', NS) + tax_template.findall('.//w:p', NS)
        for paragraph in spacing_paragraphs:
            fmt.child(fmt.properties(paragraph), 'pStyle', val='KDOLBody')
        # Bullet paragraphs keep hanging indents; prose retains the 10 mm first line.
        for index in [14, 16, 17, 18, 19]:
            fmt.child(fmt.properties(nodes[index]), 'ind', left=fmt.twips(10), hanging=360)
            fmt.properties(nodes[index]).find('w:ind', NS).attrib.pop(f'{{{W}}}firstLine', None)
        # Fit all three tables inside the new 165 mm writing area.
        available = int(fmt.twips(fmt.RULES['page']['widthMm'] - fmt.RULES['marginsMm']['left'] - fmt.RULES['marginsMm']['right']))
        for table in root.findall('.//w:tbl', NS):
            grid = table.findall('w:tblGrid/w:gridCol', NS)
            original_width = sum(int(col.get(f'{{{W}}}w')) for col in grid)
            widths = [round(int(col.get(f'{{{W}}}w')) * available / original_width) for col in grid]
            widths[-1] += available - sum(widths)
            for col, width in zip(grid, widths): col.set(f'{{{W}}}w', str(width))
            fmt.child(fmt.child(table, 'tblPr'), 'tblW', w=available, type='dxa')
            for cell in table.findall('w:tr/w:tc', NS):
                width = cell.find('w:tcPr/w:tcW', NS)
                if width is not None: width.set(f'{{{W}}}w', str(round(int(width.get(f'{{{W}}}w')) * available / original_width)))
        # Give four-digit references enough room at 13 pt without cell padding.
        header_widths = [4032, available - 4032]
        header_table = nodes[2]
        for col, width in zip(header_table.findall('w:tblGrid/w:gridCol', NS), header_widths):
            col.set(f'{{{W}}}w', str(width))
        number_cell = header[1].findall('w:tc', NS)[0]
        fmt.child(fmt.child(number_cell, 'tcPr'), 'noWrap', val=1)
        for row in header:
            for cell, width in zip(row.findall('w:tc', NS), header_widths):
                properties = fmt.child(cell, 'tcPr')
                fmt.child(properties, 'tcW', w=width, type='dxa')
                margins = fmt.child(properties, 'tcMar')
                for side in ['top', 'right', 'bottom', 'left']:
                    fmt.child(margins, side, w=0, type='dxa')
        # Detached price-row templates use the same scaled column widths.
        for row in [line_template, tax_template]:
            for cell, col in zip(row.findall('w:tc', NS), price_table.findall('w:tblGrid/w:gridCol', NS)):
                fmt.child(fmt.child(cell, 'tcPr'), 'tcW', w=col.get(f'{{{W}}}w'), type='dxa')
        # Runtime rules are measured against the actual editable text.
        for paragraph, marker in [(sales_unit, 'ISSUER_RULE'), (role_paragraphs['nationalMotto'][0], 'MOTTO_RULE'), (nodes[4], 'SUBJECT_RULE')]:
            parent = next(element for element in root.iter() if paragraph in list(element))
            parent.insert(list(parent).index(paragraph) + 1, ET.Element('QUOTE_' + marker))
        for section in root.findall('.//w:sectPr', NS):
            for child in list(section):
                if child.tag in [f'{{{W}}}headerReference', f'{{{W}}}footerReference']:
                    section.remove(child)
        for tree in [root, line_template, tax_template]:
            # Remove Word editing-session metadata and its unused compatibility prefixes.
            for element in tree.iter():
                for attribute in list(element.attrib):
                    if attribute.startswith('{') and not attribute.startswith(('{' + W + '}', '{http://www.w3.org/XML/1998/namespace}')):
                        del element.attrib[attribute]
            for color in tree.findall('.//w:color', NS):
                color.set(f'{{{W}}}val', '000000')
            for paragraph in tree.findall('.//w:p', NS):
                for err in paragraph.findall('w:proofErr', NS):
                    paragraph.remove(err)
        for tree in [root, line_template, tax_template]: fmt.order_properties(tree)
        extra_note_xml = ET.tostring(nodes[17], encoding='unicode')
        note_index = list(body).index(nodes[17])
        body.remove(nodes[17])
        note_marker = ET.Element('QUOTE_EXTRA_NOTE')
        body.insert(note_index, note_marker)
        xml = ET.tostring(root, encoding='unicode').replace('<QUOTE_ROWS />', '{{ROWS}}').replace('<QUOTE_TAXES />', '{{TAXES}}')
        xml = xml.replace('<QUOTE_EXTRA_NOTE />', '{{EXTRA_NOTE}}')
        xml = xml.replace('{{salesUnit}}', '{{HEADER_SALES_UNIT_XML}}', 1)
        for marker in ['ISSUER_RULE', 'MOTTO_RULE', 'SUBJECT_RULE']:
            xml = xml.replace('<QUOTE_' + marker + ' />', '{{' + marker + '}}')
        body.remove(note_marker)
        body.insert(note_index, nodes[17])
        preview = []
        for node in body:
            if node is nodes[18]:
                preview.append('<section class="quote-closing">')
            if node.tag == f'{{{W}}}p':
                preview.append('{{EXTRA_NOTE}}' if node is nodes[17] else paragraph_html(node))
            elif node.tag == f'{{{W}}}tbl':
                if node is price_table:
                    markup = table_html(node, pricing=True)
                    preview.append(markup)
                else:
                    markup = table_html(node)
                    if node is nodes[21]: markup = markup.replace('quote-layout-table', 'quote-layout-table quote-signature', 1)
                    preview.append(markup)
                    if node is nodes[21]: preview.append('</section>')
            elif node.tag == 'QUOTE_SUBJECT_RULE':
                preview.append('{{SUBJECT_RULE}}')
        content_types = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'
        rels = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
        document_rels = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
        styles = archive.read('word/styles.xml').decode('utf-8')
        styles = re.sub(r'(<w:color\b[^>]*w:val=")[^"]+', r'\g<1>000000', styles)
        styles = fmt.standard_styles(styles)
        style_root = ET.fromstring(styles)
        body_style = ET.SubElement(style_root, f'{{{W}}}style', {f'{{{W}}}type': 'paragraph', f'{{{W}}}styleId': 'KDOLBody'})
        fmt.child(body_style, 'name', val='KDOL quotation body')
        fmt.child(body_style, 'basedOn', val=DEFAULT_STYLE)
        fmt.child(fmt.child(body_style, 'pPr'), 'spacing', line=240, lineRule='auto')
        styles = fmt.serialize(style_root, styles)
        entries = {'[Content_Types].xml': content_types, '_rels/.rels': rels, 'word/styles.xml': styles, 'word/_rels/document.xml.rels': document_rels}
        fmt.header_parts(entries, root)
        section_xml = fmt.serialize(root.find('w:body/w:sectPr', NS))
        # The section is supplied by the model so an attached annex can restart numbering.
        xml = re.sub(r'<w:sectPr\b[\s\S]*?</w:sectPr>', '{{ANNEX}}{{SECTION}}', xml)
        entries['word/document.xml'] = xml
        # header_parts adds the standard page-number references after XML tokenization.
        header_width = int(value(sales_unit_cell, 'w:tcPr/w:tcW', 'w'))
        rule_layout = {'issuerWidthTwips': header_width, 'mottoWidthTwips': int(value(header[0].findall('w:tc', NS)[1], 'w:tcPr/w:tcW', 'w')), 'bodyWidthTwips': available}
        css = fmt.html_css() + document_css(root, styles)
        css += '.quote-closing,.quote-signature{break-inside:avoid}.quote-rule{break-before:avoid;break-after:avoid}.quote-annex{page:quotation-annex;line-height:1}.quote-annex-reference{text-align:center!important;font-style:italic;text-indent:0!important}'
        # Times New Roman hhea: (1825 ascent + 443 descent + 87 leading) / 2048.
        # Confirmed against single-spaced paragraphs in Microsoft Word: 13pt text
        # occupies approximately 15pt per line. Keep the A4 dimensions unchanged.
        word_single_line_factor = 2355 / 2048
        css += f'.quote-paper{{--kdol-auto-line-height:{word_single_line_factor};}}'
        css += 'html[data-quote-line-spacing="1.5"] [data-quote-spacing="body"]{line-height:calc(var(--kdol-auto-line-height,1) * 1.5)!important}'
        css += 'html[data-quote-measuring] .quote-empty-anchor{display:none!important}html[data-quote-measuring] .quote-price-table td{border-width:1pt!important}'
        # A page-scoped counter increments only on annex pages, independently of page.
        # https://www.w3.org/TR/css-page-3/#page-based-counters
        css += '@page quotation-annex{counter-increment:annex-page;@top-center{content:counter(annex-page)}}'
        data = {
            'source': Path(source).name,
            'formatStandard': fmt.RULES['id'], 'formatProfile': {**fmt.RULES, 'body': {**fmt.RULES['body'], 'lineSpacing': 1}},
            'formatExceptions': [{'role': 'signerName', 'property': 'spaceBeforePt', 'value': 65, 'reason': 'user-request'}],
            'wordLayout': {'singleLineHeightFactor': word_single_line_factor, 'font': 'Times New Roman'},
            'salesUnitLayout': {'widthTwips': header_width, 'fontPoints': 12},
            'ruleLayout': rule_layout, 'sectionXml': section_xml,
            'css': css,
            'entries': entries,
            'lineXml': ET.tostring(line_template, encoding='unicode'),
            'taxXml': ET.tostring(tax_template, encoding='unicode'),
            'extraNoteXml': extra_note_xml,
            'extraNoteHtml': paragraph_html(nodes[17]),
            'html': ''.join(preview).replace('{{salesUnit}}', '{{HEADER_SALES_UNIT}}', 1) + '{{ANNEX}}',
            'lineHtml': row_html(line_template, price_table),
            'taxHtml': row_html(tax_template, price_table),
        }
        destination = Path(__file__).resolve().parent.parent / 'quotation-template.js'
        destination.write_text('/* Generated from the supplied QĐ 289 template. See scripts/prepare-quotation-template.py. */\n(function(root) { const template = ' + json.dumps(data, ensure_ascii=False) + '; if (typeof module === "object" && module.exports) module.exports = template; else root.KDOL_QUOTE_TEMPLATE = template; })(globalThis);\n', encoding='utf-8')
        print(f'Prepared {destination.name}: {destination.stat().st_size} bytes')


if __name__ == '__main__':
    prepare(sys.argv[1])
