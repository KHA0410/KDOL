"""Import the 240 published prices from pages 9–10 of document 327.

Usage: python scripts/import-leased-line.py <source.pdf>
Requires PyMuPDF. Watermark text is excluded by selecting complete numeric rows.
"""
import json
import sys
from pathlib import Path

import pymupdf

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
rows = []
with pymupdf.open(source) as document:
    for page_index in (8, 9):
        lines = {}
        for word in document[page_index].get_text('words'):
            lines.setdefault(round(word[1] / 3) * 3, []).append(word)
        for _, words in sorted(lines.items()):
            words.sort(key=lambda word: word[0])
            values = [int(word[4].replace('.', '')) for word in words
                      if word[4].replace('.', '').isdigit()]
            if len(values) == 9 and 1 <= values[0] <= 2500:
                rows.append(values)

expected = [*range(1, 11), *range(20, 101, 10), *range(200, 1001, 100), 2000, 2500]
assert [row[0] for row in rows] == expected, 'Source table has missing or unexpected rows'
assert all(len(row) == 9 for row in rows)
fixture = {
    'source': source.name,
    'pages': [9, 10],
    'columns': ['speedMbps', 'international1', 'domestic1', 'international3', 'domestic3',
                'international6', 'domestic6', 'international12', 'domestic12'],
    'rows': rows
}
(root / 'tests/fixtures/leased-line-source.json').write_text(
    json.dumps(fixture, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
plans = []
for row in rows:
    plans.append({
        'speedMbps': row[0],
        'international': {str(month): row[1 + i * 2] for i, month in enumerate((1, 3, 6, 12))},
        'domestic': {str(month): row[2 + i * 2] for i, month in enumerate((1, 3, 6, 12))}
    })
catalog = {
    'source': source.name,
    'document': '327/TTKD HCM-ĐH ngày 05/09/2023',
    'effectiveDate': '2023-09-01',
    'service': {'id': 'leased-line', 'category_id': 'brcd', 'name': 'Internet Leased Line', 'sort_order': 1.5},
    'periods': [1, 3, 6, 12],
    'setupFees': [1000000, 2000000, 3000000, 4000000, 5000000],
    'bundledDomesticUnitPrice': 30000,
    'ipv4FirstBlockPrice': 500000,
    'ipv4LaterBlockPrice': 800000,
    'ipv6SubnetPrice': 100000,
    'plans': plans
}
(root / 'leased-line-data.js').write_text(
    '/* Giá công bố chưa VAT, chép nguyên 240 ô từ Phụ lục 01, trang PDF 9–10. */\n'
    + 'window.KDOL_LEASED_LINE = ' + json.dumps(catalog, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
print(f'Imported {len(rows)} speeds, {len(rows) * 8} source prices.')
