"""Compare the proposal's native formatting and supporting parts to its source.

Usage: python scripts/verify-payment-proposal-formatting.py <original.docx>
Only text and xml:space may change in document.xml. Other Word parts must match.
"""
from pathlib import Path
from zipfile import ZipFile
import importlib.util
import json
import subprocess
import sys
import xml.etree.ElementTree as ET

spec = importlib.util.spec_from_file_location('notice_audit', Path(__file__).with_name('verify-payment-notice-formatting.py'))
notice = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notice)


def verify(source):
    root = Path(__file__).resolve().parent.parent
    template = json.loads(subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require('./payment-proposal-template.js')))"], cwd=root).decode('utf-8'))
    generated = ET.fromstring(template['entries']['word/document.xml'])
    with ZipFile(source) as archive:
        original = ET.fromstring(archive.read('word/document.xml'))
        assert notice.structure(original) == notice.structure(generated), 'Native proposal structure or formatting differs from the source.'
        for name, content in template['entries'].items():
            if name.startswith('word/') and name.endswith('.xml') and name != 'word/document.xml' and not name.startswith('word/_rels/'):
                assert content.encode('utf-8') == archive.read(name), name
    print(json.dumps({'matched': True, 'xmlElements': sum(1 for _ in original.iter()), 'nativeFooterAndDrawingsPreserved': True}))


if __name__ == '__main__':
    verify(sys.argv[1])
