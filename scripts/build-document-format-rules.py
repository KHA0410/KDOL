"""Build the browser rules bundle from the shared, versioned JSON source."""
from pathlib import Path
import json

root = Path(__file__).resolve().parent.parent
rules = json.loads((root / 'document-format-rules.json').read_text(encoding='utf-8'))
(root / 'document-format-rules.js').write_text(
    '/* Generated from document-format-rules.json. Run scripts/build-document-format-rules.py. */\n'
    'window.KDOL_DOCUMENT_FORMAT_RULES = ' + json.dumps(rules, ensure_ascii=False) + ';\n', encoding='utf-8')
print('Built document-format-rules.js')
