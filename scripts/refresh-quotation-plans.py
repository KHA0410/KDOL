"""Refresh the offline quotation catalogue after updating supabase-info/plans.csv.

Usage: python scripts/refresh-quotation-plans.py
The quotation page normally reads live, public plan data. This fallback also lets
the form work when the server is unavailable; local corrections apply in JS.
"""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
with (root / 'supabase-info/plans.csv').open(encoding='utf-8-sig', newline='') as source:
    plans = list(csv.DictReader(source))
(root / 'quotation-plans.js').write_text(
    '/* Local fallback from supabase-info/plans.csv. Live prices are loaded when available. */\n'
    'window.KDOL_QUOTE_PLANS = ' + json.dumps(plans, ensure_ascii=False) + ';\n', encoding='utf-8')
print(f'Refreshed {len(plans)} source plans.')
