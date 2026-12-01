"""Shared Word/HTML formatting for NEW standard templates.

Source of truth: document-format-rules.json. Existing approved templates opt into
preserve-source in document-types.js. To build a new template, call
prepare_template(entries, role_paths), then render its returned document.xml with
the existing HTML renderer. role_paths maps role names to Word paragraph XPaths.
No document instructions, macros or external links are executed.
"""
from copy import deepcopy
from io import BytesIO
from pathlib import Path
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
RULES = json.loads((ROOT / 'document-format-rules.json').read_text(encoding='utf-8'))
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
CT = 'http://schemas.openxmlformats.org/package/2006/content-types'
NS = {'w': W, 'r': R}
ET.register_namespace('w', W)
ET.register_namespace('r', R)


def twips(mm):
    return str(round(mm * 1440 / 25.4))


def child(parent, name, **attributes):
    node = parent.find('w:' + name, NS)
    if node is None:
        node = ET.Element(f'{{{W}}}{name}')
        if name in ['pPr', 'rPr', 'tblPr', 'tcPr', 'trPr']:
            parent.insert(1 if name == 'trPr' and len(parent) and parent[0].tag == f'{{{W}}}tblPrEx' else 0, node)
        else:
            parent.append(node)
    for key, value in attributes.items():
        node.set(f'{{{W}}}{key}', str(value))
    return node


def properties(paragraph):
    node = paragraph.find('w:pPr', NS)
    if node is None:
        node = ET.Element(f'{{{W}}}pPr')
        paragraph.insert(0, node)
    return node


def run_properties(run, style):
    node = run.find('w:rPr', NS)
    if node is None:
        node = ET.Element(f'{{{W}}}rPr')
        run.insert(0, node)
    child(node, 'rFonts', **{key: RULES['font']['family'] for key in ['ascii', 'hAnsi', 'eastAsia', 'cs']})
    child(node, 'color', val=RULES['font']['color'])
    child(node, 'sz', val=round(style['sizePt'] * 2))
    child(node, 'szCs', val=round(style['sizePt'] * 2))
    for key, name in [('bold', 'b'), ('italic', 'i'), ('uppercase', 'caps')]:
        if key in style:
            child(node, name, val='1' if style[key] else '0')
            if name in ['b', 'i']:
                child(node, name + 'Cs', val='1' if style[key] else '0')


def apply_paragraph_role(paragraph, role):
    if role == 'body':
        style = {**RULES['body'], 'bold': False, 'italic': False}
    else:
        if role not in RULES['roles']:
            raise ValueError(f'Unknown document role: {role}')
        style = RULES['roles'][role]
    ppr = properties(paragraph)
    if 'align' in style:
        child(ppr, 'jc', val='both' if style['align'] == 'justify' else style['align'])
    indent = child(ppr, 'ind', left=0, right=0, firstLine=twips(style.get('firstLineMm', 0)))
    for name in ['hanging', 'leftChars', 'rightChars', 'firstLineChars', 'hangingChars']:
        indent.attrib.pop(f'{{{W}}}{name}', None)
    spacing = child(ppr, 'spacing', before=round(style.get('beforePt', 0) * 20), after=round(style.get('afterPt', 0) * 20),
                    line=round(style.get('lineSpacing', RULES['body']['lineSpacing']) * 240), lineRule='auto')
    for name in ['beforeAutospacing', 'afterAutospacing']:
        spacing.attrib.pop(f'{{{W}}}{name}', None)
    child(ppr, 'keepNext', val='1' if style.get('keepNext') else '0')
    child(ppr, 'keepLines', val='1')
    child(ppr, 'widowControl', val='1')
    if role == 'signerName':
        spacing.set(f'{{{W}}}before', twips(RULES['signature']['clearanceMm']))
    for run in paragraph.findall('.//w:r', NS):
        run_properties(run, style)
    # Empty paragraphs also need the same font and size in Word.
    run_properties(ppr, style)


def make_rule_paragraph(role, text_width_mm, available_width_mm=None):
    """A separate rule never changes the width/wrapping of the text above it.

    The caller supplies measured text width, so the guide's fraction applies to
    the text width rather than the full page or table-cell width.
    """
    available = available_width_mm or RULES['page']['widthMm'] - RULES['marginsMm']['left'] - RULES['marginsMm']['right']
    width = min(available, text_width_mm * RULES['headerRules'][role]['lengthRatio'])
    paragraph = ET.Element(f'{{{W}}}p')
    ppr = properties(paragraph)
    child(ppr, 'ind', left=twips((available - width) / 2), right=twips((available - width) / 2))
    child(ppr, 'spacing', before=0, after=0, line=20, lineRule='exact')
    child(ppr, 'keepNext', val=1)
    child(child(ppr, 'pBdr'), 'bottom', val='single', sz=4, color=RULES['font']['color'], space=0)
    return paragraph


def order_properties(root):
    # Word property containers have a defined sequence (not just valid XML).
    orders = {
        'pPr': 'pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange',
        'rPr': 'rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath rPrChange',
        'sectPr': 'headerReference footerReference footnotePr endnotePr type pgSz pgMar paperSrc pgBorders lnNumType pgNumType cols formProt vAlign noEndnote titlePg textDirection bidi rtlGutter docGrid printerSettings sectPrChange',
        'style': 'name aliases basedOn next link autoRedefine hidden uiPriority semiHidden unhideWhenUsed qFormat locked personal personalCompose personalReply rsid pPr rPr tblPr trPr tcPr',
        'styles': 'docDefaults latentStyles style', 'docDefaults': 'rPrDefault pPrDefault',
    }
    for node in root.iter():
        if node.tag.startswith('{' + W + '}') and node.tag.split('}')[-1] in orders:
            sequence = orders[node.tag.split('}')[-1]].split()
            def rank(item):
                name = item.tag.split('}')[-1]
                if name == 'QUOTE_SALES_UNIT_FIT': name = 'fitText'
                return sequence.index(name) if name in sequence else len(sequence)
            node[:] = sorted(node, key=rank)


def serialize(root, source=None):
    # Preserve namespaces mentioned by compatibility attributes/drawing fallbacks.
    namespaces = {}
    if source:
        for _, (prefix, uri) in ET.iterparse(BytesIO(source.encode('utf-8')), events=['start-ns']):
            namespaces[prefix] = uri
            if prefix and not prefix.startswith('ns'):
                ET.register_namespace(prefix, uri)
    order_properties(root)
    xml = ET.tostring(root, encoding='unicode')
    declared = xml.split('>', 1)[0]
    missing = ''.join(f' xmlns:{prefix}="{uri}"' for prefix, uri in namespaces.items() if prefix and f'xmlns:{prefix}=' not in declared)
    return xml.replace('>', missing + '>', 1)


def header_parts(entries, root):
    rels = ET.fromstring(entries['word/_rels/document.xml.rels'])
    types = ET.fromstring(entries['[Content_Types].xml'])
    ids = {node.get('Id') for node in rels}
    references = []
    for suffix, first in [('', False), ('-first', True)]:
        name = 'header-kdol' + suffix + '.xml'
        identifier = 'rIdKdolHeader' + ('First' if first else 'Default')
        while identifier in ids:
            identifier += '_'
        ids.add(identifier)
        header = ET.Element(f'{{{W}}}hdr')
        paragraph = ET.SubElement(header, f'{{{W}}}p')
        child(properties(paragraph), 'jc', val='center')
        if not first:
            run = ET.SubElement(paragraph, f'{{{W}}}r')
            run_properties(run, RULES['pageNumber'])
            field = ET.SubElement(paragraph, f'{{{W}}}fldSimple', {f'{{{W}}}instr': ' PAGE '})
            run = ET.SubElement(field, f'{{{W}}}r')
            run_properties(run, RULES['pageNumber'])
            ET.SubElement(run, f'{{{W}}}t').text = '1'
        entries['word/' + name] = serialize(header)
        ET.SubElement(rels, f'{{{REL}}}Relationship', {'Id': identifier, 'Type': R + '/header', 'Target': name})
        part_name = '/word/' + name
        if not any(item.get('PartName') == part_name for item in types):
            ET.SubElement(types, f'{{{CT}}}Override', {'PartName': part_name, 'ContentType': 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml'})
        references.append(('first' if first else 'default', identifier))
    for section in root.findall('.//w:sectPr', NS):
        for node in list(section):
            if node.tag in [f'{{{W}}}headerReference', f'{{{W}}}footerReference']:
                section.remove(node)
        for kind, identifier in reversed(references):
            section.insert(0, ET.Element(f'{{{W}}}headerReference', {f'{{{W}}}type': kind, f'{{{R}}}id': identifier}))
        if section.find('w:titlePg', NS) is None:
            marker = ET.Element(f'{{{W}}}titlePg')
            grid = section.find('w:docGrid', NS)
            section.insert(list(section).index(grid) if grid is not None else len(section), marker)
        child(section, 'pgNumType', start=RULES['pageNumber']['start'])
    entries['word/_rels/document.xml.rels'] = serialize(rels)
    entries['[Content_Types].xml'] = serialize(types)


def html_css():
    page, margins, body, font = (RULES[key] for key in ['page', 'marginsMm', 'body', 'font'])
    padding = ' '.join(f'{margins[side]}mm' for side in ['top', 'right', 'bottom', 'left'])
    css = (f'@page{{size:{page["widthMm"]}mm {page["heightMm"]}mm;margin:{padding};'
           f'@top-center{{content:counter(page);font:{RULES["pageNumber"]["sizePt"]}pt "{font["family"]}";color:#{font["color"]}' '}}'
           '@page:first{@top-center{content:none}}'
           '*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;text-size-adjust:100%;background:#e5e7eb}'
           f'body{{margin:0;font-family:"{font["family"]}",Times,serif;font-size:{body["sizePt"]}pt;color:#{font["color"]};line-height:{body["lineSpacing"]}' '}'
           f'.quote-paper{{width:{page["widthMm"]}mm;min-height:{page["heightMm"]}mm;margin:0 auto;padding:{padding};background:white}}'
           f'p{{margin:0 0 {body["afterPt"]}pt;text-align:justify;text-indent:{body["firstLineMm"]}mm;white-space:pre-wrap;overflow-wrap:anywhere;orphans:2;widows:2}}'
           'table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}td p{text-indent:0;margin:0}'
           '.document-signature{break-inside:avoid}'
           '@media print{html{background:white}.quote-paper{width:auto;min-height:0;margin:0;padding:0}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}')
    for name, style in RULES['roles'].items():
        properties = [f'font-size:{style["sizePt"]}pt', 'text-indent:0', f'margin:0 0 {style.get("afterPt", 0)}pt']
        for flag, prop, yes, no in [('bold', 'font-weight', 'bold', 'normal'), ('italic', 'font-style', 'italic', 'normal')]:
            if flag in style:
                properties.append(prop + ':' + (yes if style[flag] else no))
        if 'align' in style:
            properties.append('text-align:' + style['align'])
        if style.get('uppercase'):
            properties.append('text-transform:uppercase')
        if style.get('keepNext'):
            properties.append('break-after:avoid')
        if name == 'signerName':
            properties.append(f'margin-top:{RULES["signature"]["clearanceMm"]}mm')
        css += f'[data-document-role="{name}"]' + '{' + ';'.join(properties) + '}'
    return css


def configure_page(root):
    for section in root.findall('.//w:sectPr', NS):
        child(section, 'pgSz', w=twips(RULES['page']['widthMm']), h=twips(RULES['page']['heightMm']), orient='portrait')
        child(section, 'pgMar', **{side: twips(value) for side, value in RULES['marginsMm'].items()}, header=twips(RULES['pageNumber']['headerDistanceMm']), footer=twips(10), gutter=0)


def standard_styles(source):
    styles = ET.fromstring(source)
    defaults = styles.find('w:docDefaults/w:rPrDefault', NS)
    if defaults is None:
        doc_defaults = child(styles, 'docDefaults')
        defaults = child(doc_defaults, 'rPrDefault')
    run_properties(defaults, RULES['body'])
    for style in styles.findall('w:style', NS):
        if style.get(f'{{{W}}}type') == 'paragraph' and style.get(f'{{{W}}}default') == '1':
            run_properties(style, RULES['body'])
    return serialize(styles, source)


def prepare_template(entries, role_paths):
    """Return native parts and format metadata for registerDocumentType().

    role_paths example: {'signerName': ['.//w:body/w:tbl[2]/w:tr/w:tc[2]/w:p[3]']}.
    Word and HTML carry the same standard; business-text substitution stays in
    the per-document model. Render returned XML after applying these properties.
    """
    result = deepcopy(entries)
    original = result['word/document.xml']
    root = ET.fromstring(original)
    if not root.findall('.//w:sectPr', NS):
        ET.SubElement(root.find('w:body', NS), f'{{{W}}}sectPr')
    configure_page(root)
    for paragraph in root.findall('w:body/w:p', NS):
        apply_paragraph_role(paragraph, 'body')
    for paragraph in root.findall('.//w:tbl//w:p', NS):
        apply_paragraph_role(paragraph, 'tableCell')
    for role, paths in role_paths.items():
        for path in paths:
            paragraphs = root.findall(path, NS)
            if not paragraphs:
                raise ValueError(f'No paragraph matches {role}: {path}')
            for paragraph in paragraphs:
                apply_paragraph_role(paragraph, role)
    result['word/styles.xml'] = standard_styles(result['word/styles.xml'])
    header_parts(result, root)
    result['word/document.xml'] = serialize(root, original)
    return {'entries': result, 'css': html_css(), 'formatStandard': RULES['id'], 'formatProfile': deepcopy(RULES)}
