"""Compare all native document structure/properties with the original payment notice.

Usage: python scripts/verify-payment-notice-formatting.py <original.docx>
Text values and xml:space handling for inserted values are excluded; all formatting
properties, including contact drawings, must match the source.
"""
from pathlib import Path
from zipfile import ZipFile
import json
import subprocess
import sys
import xml.etree.ElementTree as ET


def structure(node):
    return node.tag, sorted((key, value) for key, value in node.attrib.items() if key != '{http://www.w3.org/XML/1998/namespace}space'), [structure(child) for child in node]


def verify(source):
    root = Path(__file__).resolve().parent.parent
    template = json.loads(subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require('./payment-notice-template.js')))"], cwd=root).decode('utf-8'))
    generated = ET.fromstring(template['entries']['word/document.xml'].replace('{{LINES}}', template['lineXml']))
    with ZipFile(source) as archive:
        original = ET.fromstring(archive.read('word/document.xml'))
        assert structure(original) == structure(generated), 'Native template structure or formatting differs from the source.'
        for name in ['word/styles.xml', 'word/numbering.xml', 'word/fontTable.xml', 'word/theme/theme1.xml']:
            assert template['entries'][name].encode('utf-8') == archive.read(name), name
    print(json.dumps({'matched': True, 'xmlElements': sum(1 for _ in original.iter()), 'nativeDrawingsPreserved': True}))


if __name__ == '__main__':
    verify(sys.argv[1])
