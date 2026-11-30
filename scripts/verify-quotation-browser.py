"""Local end-to-end QA using Playwright and an already installed Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
import csv
import json
import re
import sys
import xml.etree.ElementTree as ET

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / '.tmp' / 'quotation-qa'


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def verify():
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_address[1]}'
    try:
        with sync_playwright() as playwright:
            installed = Path.home() / 'AppData/Local/ms-playwright/chromium-1161/chrome-win/chrome.exe'
            browser = playwright.chromium.launch(headless=True, executable_path=str(installed) if installed.exists() else None)
            context = browser.new_context(viewport={'width': 1600, 'height': 1050}, accept_downloads=True)
            errors = []
            context.on('page', lambda page: page.on('pageerror', lambda error: errors.append(str(error))))

            def database_route(route):
                table = route.request.url.split('/rest/v1/')[1].split('?')[0]
                file = ROOT / 'supabase-info' / (table + '.csv')
                if file.exists():
                    with file.open(encoding='utf-8-sig', newline='') as handle:
                        data = list(csv.DictReader(handle))
                    route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
                else:
                    route.fulfill(status=200, content_type='application/json', body='[]')

            context.route('**/rest/v1/**', database_route)
            home = context.new_page()
            home.goto(origin + '/index.html')
            home.get_by_title('Lập báo giá', exact=True).wait_for(state='visible')
            with context.expect_page() as popup:
                home.get_by_title('Lập báo giá', exact=True).click()
            page = popup.value
            page.wait_for_url('**/bao-gia.html')
            page.get_by_role('heading', name='Lập báo giá', exact=True).wait_for(state='visible')
            page.get_by_role('button', name='Xuất Word', exact=True).click()
            page.get_by_role('alert').wait_for(state='visible')
            assert page.get_by_role('alert').inner_text().find('Vui lòng nhập') >= 0
            fields = {
                'salesUnit': 'TRUNG TÂM KINH DOANH', 'quoteNumber': '123', 'unitCode': 'KD', 'date': '2026-11-30',
                'customerName': 'Công ty Ánh Dương', 'customerAddress': '123 Nguyễn Huệ, TP. Hồ Chí Minh', 'taxCode': '0312345678',
                'recipientName': 'Nguyễn Văn An', 'recipientPhone': '0901234567', 'recipientEmail': 'khach@example.com',
                'contactName': 'Trần Thị Bình', 'contactPhone': '0912345678', 'contactEmail': 'binh@vnpt.vn', 'directorName': 'Lê Văn Cường',
                'installationAddresses': 'Địa chỉ thứ nhất, TP. Hồ Chí Minh\nĐịa chỉ thứ hai, TP. Hồ Chí Minh',
            }
            for name, value in fields.items():
                page.locator('#quote-' + name).fill(value)
            page.locator('#quote-service').select_option(label='Internet doanh nghiệp')
            page.locator('#quote-search').fill('FiberEco')
            page.wait_for_function("document.querySelectorAll('#quote-package option').length > 1")
            selected = page.locator('#quote-package option').nth(1).get_attribute('value')
            page.locator('#quote-package').select_option(selected)
            page.get_by_role('button', name='Thêm gói đã chọn', exact=True).click()
            line = page.locator('#quote-line-0')
            line.get_by_label('Đơn giá nhập (đ)', exact=False).fill('100000')
            line.get_by_label('Số lượng', exact=False).fill('2')
            page.get_by_role('button', name='Thêm dòng tự nhập', exact=True).click()
            second = page.locator('#quote-line-1')
            second.get_by_label('Nội dung', exact=False).fill('Phí khởi tạo & hỗ trợ <khách hàng>')
            second.get_by_label('Đơn giá nhập (đ)', exact=False).fill('108000')
            second.get_by_role('combobox', name='Cơ sở giá', exact=True).select_option('included')
            second.get_by_role('combobox', name='VAT', exact=True).select_option('8')
            page.wait_for_function("document.querySelector('.kdol-quote-totals').textContent.includes('328.000')")
            frame = page.frames[1]
            frame.get_by_role('heading', name='PHỤ LỤC ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG').wait_for()
            assert frame.locator('body').inner_text().find('HƯỚNG DẪN SỬ DỤNG MẪU') < 0
            # Tabs, placeholder typography and table cells must follow the supplied Word template.
            formatting = frame.evaluate('''() => {
                const labels = ['Kính gửi', 'Địa chỉ giao dịch', 'Địa chỉ lắp đặt / sử dụng', 'Mã số thuế', 'Người nhận báo giá'];
                const paragraphs = [...document.querySelectorAll('p')];
                const rows = labels.map(label => paragraphs.find(p => p.textContent.includes(label)));
                const colons = rows.map(p => {
                    const node = [...p.querySelectorAll('span')].find(span => span.textContent === ': ');
                    return node.getBoundingClientRect().x;
                });
                const company = [...rows[0].querySelectorAll('span')].find(span => span.textContent === 'Công ty Ánh Dương');
                const subject = paragraphs.find(p => p.textContent.startsWith('Về việc cung cấp'));
                const subjectSpan = [...subject.querySelectorAll('span')].find(span => span.textContent === 'Internet doanh nghiệp');
                const stars = rows.map(p => [...p.querySelectorAll('span')].find(span => span.textContent === ' (*)'));
                const sales = [...document.querySelectorAll('span')].find(span => span.textContent === 'TRUNG TÂM KINH DOANH');
                return { colons, companyItalic: getComputedStyle(company).fontStyle,
                    subjectItalic: getComputedStyle(subjectSpan).fontStyle, subjectWeight: getComputedStyle(subjectSpan).fontWeight,
                    superscript: stars.every(span => getComputedStyle(span).verticalAlign === 'super'),
                    salesUnderline: getComputedStyle(sales).textDecorationLine,
                    headerFill: getComputedStyle(document.querySelector('.quote-price-table thead td')).backgroundColor,
                    bodyFont: getComputedStyle(document.body).fontFamily };
            }''')
            assert max(formatting['colons']) - min(formatting['colons']) < 0.5, formatting
            assert formatting['companyItalic'] == formatting['subjectItalic'] == 'italic', formatting
            assert formatting['subjectWeight'] == '700', formatting
            assert formatting['superscript'] and 'underline' in formatting['salesUnderline'], formatting
            assert formatting['headerFill'] == 'rgb(242, 242, 242)', formatting
            assert 'Times New Roman' in formatting['bodyFont'], formatting
            # Focusing the form scrolls only the iframe and marks the matching field.
            page.locator('#quote-directorName').focus()
            page.wait_for_function('''() => {
                const frame = document.querySelector('iframe').contentWindow;
                const field = frame.document.querySelector('[data-quote-field="directorName"].quote-preview-active');
                return field && frame.scrollY > 0 && field.getBoundingClientRect().top >= 0 && field.getBoundingClientRect().bottom <= frame.innerHeight;
            }''')
            previous_scroll = frame.evaluate('scrollY')
            page.locator('#quote-directorName').press('End')
            page.locator('#quote-directorName').press_sequentially(' QA', delay=30)
            page.wait_for_function('''() => {
                const frame = document.querySelector('iframe').contentWindow;
                const field = frame.document.querySelector('[data-quote-field="directorName"].quote-preview-active');
                return field && field.textContent.endsWith(' QA') && field.getBoundingClientRect().top >= 0 && field.getBoundingClientRect().bottom <= frame.innerHeight;
            }''')
            assert page.locator('#quote-directorName').evaluate('(input) => document.activeElement === input')
            assert frame.evaluate('scrollY') > previous_scroll - 50
            page.locator('#quote-directorName').fill('Lê Văn Cường')
            page.locator('#quote-customerName').focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="customerName"].quote-preview-active')''')
            assert frame.evaluate('scrollY') < previous_scroll
            page.locator('#quote-extraNotes').focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('.quote-empty-anchor.quote-preview-active')''')
            page.locator('#quote-extraNotes').fill('Ghi chú đang soạn')
            page.wait_for_function('''() => {
                const field = document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="extraNotes"].quote-preview-active');
                return field && field.textContent === 'Ghi chú đang soạn';
            }''')
            page.locator('#quote-extraNotes').fill('')
            second.get_by_label('Đơn giá nhập (đ)', exact=False).focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-row="1"] [data-quote-field="unitPrice"].quote-preview-active')''')
            assert frame.locator('[data-quote-row="0"] .quote-preview-active').count() == 0
            assert page.locator('.kdol-quote-preview-location').inner_text().startswith('Đang soạn: Dòng 2')
            page.emulate_media(media='print')
            assert frame.locator('.quote-preview-active').first.evaluate('(field) => getComputedStyle(field).outlineStyle') == 'none'
            page.emulate_media(media='screen')
            page.screenshot(path=str(ARTIFACTS / 'focus-preview.png'), full_page=False)
            with page.expect_download() as download:
                page.get_by_role('button', name='Xuất Word', exact=True).click()
            downloaded = download.value
            assert downloaded.suggested_filename.endswith('.docx')
            docx_path = ARTIFACTS / downloaded.suggested_filename
            downloaded.save_as(docx_path)
            with ZipFile(docx_path) as archive:
                assert archive.testzip() is None
                xml = archive.read('word/document.xml')
                root = ET.fromstring(xml)
                text = ''.join(root.itertext())
                assert '328.000' in text and 'Công ty Ánh Dương' in text
                assert 'Phí khởi tạo & hỗ trợ <khách hàng>' in text
                assert b'{{' not in xml
                for part in archive.namelist():
                    ET.fromstring(archive.read(part))
            page.get_by_role('button', name='PDF / In', exact=True).wait_for(state='visible')
            page.wait_for_function("!document.querySelector('.kdol-quote-export-actions button:last-child').disabled")
            frame.evaluate('window.print = () => { window.__printRequested = true; }')
            page.get_by_role('button', name='PDF / In', exact=True).click()
            assert frame.evaluate('window.__printRequested') is True
            print_html = frame.content()
            document = context.new_page()
            document.set_content(print_html)
            document.pdf(path=str(ARTIFACTS / 'bao-gia.pdf'), prefer_css_page_size=True, print_background=True)
            document.screenshot(path=str(ARTIFACTS / 'document.png'), full_page=True)
            pdf = (ARTIFACTS / 'bao-gia.pdf').read_bytes()
            assert pdf.startswith(b'%PDF-')
            assert len(re.findall(rb'/Type\s*/Page\b', pdf)) >= 2
            page.screenshot(path=str(ARTIFACTS / 'desktop.png'), full_page=False)
            page.set_viewport_size({'width': 390, 'height': 844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(ARTIFACTS / 'mobile.png'), full_page=False)
            # Confirm manual entry and export remain available when the catalogue server is unavailable.
            context.unroute('**/rest/v1/**', database_route)
            context.route('**/rest/v1/**', lambda route: route.fulfill(status=503, body='unavailable'))
            offline = context.new_page()
            offline.goto(origin + '/bao-gia.html')
            offline.get_by_text('Đang dùng danh mục cục bộ;', exact=False).wait_for()
            assert offline.locator('#quote-package option').count() > 100
            assert not errors, errors
            print(json.dumps({'passed': True, 'docx': docx_path.name, 'pdfPages': len(re.findall(rb'/Type\s*/Page\b', pdf)), 'consoleErrors': errors, 'artifacts': str(ARTIFACTS)}, ensure_ascii=False))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    verify()
