"""Compare exported template formatting against the supplied, read-only DOCX.

Usage: python scripts/verify-quotation-formatting.py <original.docx>
Checks every retained paragraph, fixed run, cell and table property. Colours are
normalised to black as required by the template's publication guidance.
"""
from copy import deepcopy
from pathlib import Path
from zipfile import ZipFile
import json
import subprocess
import sys
import xml.etree.ElementTree as ET

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
NS = {'w': W}
ROOT = Path(__file__).resolve().parent.parent


def canonical(element):
    if element is None:
        return None
    attrs = dict(element.attrib)
    if element.tag == f'{{{W}}}color':
        attrs[f'{{{W}}}val'] = '000000'
    return [element.tag, sorted(attrs.items()), [canonical(child) for child in element]]


def compare(original, generated, label, counters):
    assert canonical(original) == canonical(generated), f'Formatting changed: {label}'
    counters['properties'] += 1


def paragraph(original, generated, label, counters, extra_runs=False):
    compare(original.find('w:pPr', NS), generated.find('w:pPr', NS), label + ' paragraph', counters)
    # Include absent properties, since an unformatted run inherits the default font.
    source = [run.find('w:rPr', NS) for run in original.findall('w:r', NS)]
    target = [run.find('w:rPr', NS) for run in generated.findall('w:r', NS)]
    if extra_runs or not source:
        assert len(target) >= len(source), f'Lost source runs: {label}'
    else:
        assert len(target) == len(source), f'Changed run count: {label}'
    for i, properties in enumerate(target):
        expected = source[i] if i < len(source) else source[-1] if source else None
        compare(expected, properties, f'{label} run {i}', counters)
    assert len(original.findall('.//w:tab', NS)) == len(generated.findall('.//w:tab', NS)), f'Lost tab: {label}'
    counters['paragraphs'] += 1


def table(original, generated, label, counters, row_pairs=None):
    for path in ['w:tblPr', 'w:tblGrid']:
        compare(original.find(path, NS), generated.find(path, NS), label + path, counters)
    source_rows, target_rows = original.findall('w:tr', NS), generated.findall('w:tr', NS)
    pairs = row_pairs if row_pairs is not None else list(zip(source_rows, target_rows))
    if row_pairs is None:
        assert len(source_rows) == len(target_rows)
    for index, (source, target) in enumerate(pairs):
        for prop in ['w:tblPrEx', 'w:trPr']:
            compare(source.find(prop, NS), target.find(prop, NS), f'{label} row {index} {prop}', counters)
        source_cells, target_cells = source.findall('w:tc', NS), target.findall('w:tc', NS)
        assert len(source_cells) == len(target_cells)
        for cell_index, (a, b) in enumerate(zip(source_cells, target_cells)):
            compare(a.find('w:tcPr', NS), b.find('w:tcPr', NS), f'{label} cell {cell_index}', counters)
            pa, pb = a.findall('w:p', NS), b.findall('w:p', NS)
            if label == 'table 21' and cell_index == 1:
                # The user added a second signature title. It must reuse the
                # original heading's properties; the original lines still match.
                assert len(pb) == len(pa) + 1
                paragraph(pa[0], pb[1], 'added signature title', counters)
                pb = [pb[0], *pb[2:]]
            assert len(pa) == len(pb)
            for left, right in zip(pa, pb):
                paragraph(left, right, f'{label} row {index} cell {cell_index}', counters)


def verify(source_path):
    raw = subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require('./quotation-template.js')))"], cwd=ROOT)
    template = json.loads(raw.decode('utf-8'))
    # Placeholder row markers are not part of WordprocessingML; compare the retained structure.
    # The user-authorized one-line header adds a fitted-width run only when
    # needed. Audit the unchanged base formatting before that optional property.
    xml = template['entries']['word/document.xml'].replace('{{SALES_UNIT_FIT}}', '')
    for token in ['{{ROWS}}', '{{TAXES}}', '{{ANNEX}}']:
        xml = xml.replace(token, '')
    xml = xml.replace('{{EXTRA_NOTE}}', template['extraNoteXml'])
    generated = ET.fromstring(xml)
    with ZipFile(source_path) as archive:
        original = ET.fromstring(archive.read('word/document.xml'))
        compare(ET.fromstring(archive.read('word/styles.xml')), ET.fromstring(template['entries']['word/styles.xml']), 'document styles', {'properties': 0})
    source = list(original.find('w:body', NS))
    target = list(generated.find('w:body', NS))
    assert len(target) == len(source) - 2
    counters = {'paragraphs': 0, 'properties': 0}
    for index in range(2, len(source)):
        a, b = source[index], target[index - 2]
        if a.tag == f'{{{W}}}p':
            paragraph(a, b, f'body paragraph {index}', counters, extra_runs=index in [6, 7, 8])
        elif a.tag == f'{{{W}}}tbl':
            if index == 12:
                # The user requested visible pricing rules on mobile and exports:
                # one-point black borders are the only intended table change.
                a = deepcopy(a)
                for border in a.findall('.//w:tblBorders/*', NS) + a.findall('.//w:tcBorders/*', NS):
                    if border.get(f'{{{W}}}val') not in ['none', 'nil']:
                        border.set(f'{{{W}}}sz', '8')
                        border.set(f'{{{W}}}color', '000000')
                rows_a, rows_b = a.findall('w:tr', NS), b.findall('w:tr', NS)
                line, tax = ET.fromstring(template['lineXml']), ET.fromstring(template['taxXml'])
                table(a, b, 'pricing', counters, [(rows_a[0], rows_b[0]), (rows_a[1], line), (rows_a[3], tax), (rows_a[4], rows_b[1])])
            else:
                table(a, b, f'table {index}', counters)
        elif a.tag == f'{{{W}}}sectPr':
            a = deepcopy(a)
            for child in list(a):
                if child.tag in [f'{{{W}}}headerReference', f'{{{W}}}footerReference']:
                    a.remove(child)
            compare(a, b, 'page setup', counters)
    print(json.dumps({'matched': True, **counters}, ensure_ascii=False))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    verify(sys.argv[1])
