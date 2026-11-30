"""Local end-to-end QA using Playwright and an already installed Chromium.

Use --mobile-typography for the focused Chromium/WebKit iPhone checks.
"""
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


def export_as(page, name):
    page.get_by_role('button', name='Xuất văn bản', exact=True).click()
    page.get_by_role('menuitem', name=name, exact=True).click()


def verify_mobile_typography(browser, origin, device, engine):
    """Compare document geometry on mobile instead of only a narrow desktop."""
    desktop = browser.new_context(viewport={'width': 1600, 'height': 1050})
    mobile = browser.new_context(**device)
    contexts = [desktop, mobile]
    try:
        for context in contexts:
            context.route('**/rest/v1/**', lambda route: route.fulfill(status=200, content_type='application/json', body='[]'))
        pages = [context.new_page() for context in contexts]
        for page in pages:
            page.goto(origin + '/bao-gia.html')
            page.get_by_role('button', name='Vừa khung', exact=True).wait_for(state='visible')
            page.wait_for_function("!document.querySelector('.kdol-preview-zoom-value').disabled")
        for kind in ['quotation', 'payment-notice']:
            measurements = []
            for page in pages:
                page.locator('#document-type').select_option(kind)
                page.wait_for_function("!document.querySelector('.kdol-preview-zoom-value').disabled")
                page.evaluate('''() => {
                    const app = document.querySelector('#quotation-app').__vue_app__;
                    app._instance.proxy.setPreviewZoom(46);
                }''')
                frame = page.frames[1]
                measurements.append(frame.evaluate('''() => ({
                    paper: document.querySelector('.quote-paper').getBoundingClientRect().height,
                    viewport: document.querySelector('meta[name="viewport"]').content,
                    paragraphs: [...document.querySelectorAll('.quote-paper p')].filter(p => !p.closest('table')).map(p => p.getBoundingClientRect().height)
                })'''))
            reference, actual = measurements
            assert actual['viewport'] == 'width=device-width, initial-scale=1'
            # Some desktop WebKit builds omit the CSS property despite mobile
            # emulation; check the shipped rule as well as rendered layout.
            assert pages[1].frames[1].evaluate("document.querySelector('style').textContent.includes('-webkit-text-size-adjust:100%;text-size-adjust:100%')")
            assert len(reference['paragraphs']) == len(actual['paragraphs'])
            differences = [index for index, (expected, observed) in enumerate(zip(reference['paragraphs'], actual['paragraphs'])) if abs(expected - observed) > 2]
            assert not differences, (engine, kind, 'mobile paragraphs changed height', differences, reference, actual)
            assert abs(reference['paper'] - actual['paper']) < 2, (engine, kind, reference['paper'], actual['paper'])
            page = pages[1]
            page.get_by_role('button', name='Vừa khung', exact=True).click()
            page.wait_for_function('''() => {
                const doc = document.querySelector('iframe').contentDocument;
                return doc.documentElement.scrollWidth <= doc.documentElement.clientWidth + 1;
            }''')
            page.locator('iframe').scroll_into_view_if_needed()
            page.screenshot(path=str(ARTIFACTS / f'{engine}-{kind}-mobile-typography.png'), animations='disabled')
    finally:
        for context in contexts:
            context.close()


def verify():
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_address[1]}'
    try:
        with sync_playwright() as playwright:
            installed = Path.home() / 'AppData/Local/ms-playwright/chromium-1161/chrome-win/chrome.exe'
            browser = playwright.chromium.launch(headless=True, executable_path=str(installed) if installed.exists() else None)
            if '--mobile-typography' in sys.argv:
                verify_mobile_typography(browser, origin, playwright.devices['iPhone 13'], 'chromium')
                browser.close()
                with playwright.webkit.launch(headless=True) as webkit:
                    verify_mobile_typography(webkit, origin, playwright.devices['iPhone 13'], 'webkit')
                print(json.dumps({'passed': True, 'mobileTypography': ['chromium', 'webkit']}))
                return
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
            home.get_by_title('Soạn văn bản', exact=True).wait_for(state='visible')
            with context.expect_page() as popup:
                home.get_by_title('Soạn văn bản', exact=True).click()
            page = popup.value
            page.wait_for_url('**/bao-gia.html')
            page.get_by_role('heading', name='Soạn văn bản', exact=True).wait_for(state='visible')
            home.close()
            trigger = page.get_by_role('button', name='Xuất văn bản', exact=True)
            trigger.focus()
            trigger.press('ArrowDown')
            page.wait_for_function("!!document.querySelector('#document-export-menu button:last-child:not(:disabled)')")
            assert page.get_by_role('menuitem', name='Xuất Word', exact=True).evaluate('(item) => document.activeElement === item')
            page.get_by_role('menuitem', name='Xuất Word', exact=True).press('ArrowDown')
            assert page.get_by_role('menuitem', name='PDF / In', exact=True).evaluate('(item) => document.activeElement === item')
            page.get_by_role('menuitem', name='PDF / In', exact=True).press('Escape')
            assert trigger.get_attribute('aria-expanded') == 'false'
            assert trigger.evaluate('(button) => document.activeElement === button')
            trigger.click()
            page.screenshot(path=str(ARTIFACTS / 'header-menu-desktop.png'), full_page=False)
            page.get_by_role('heading', name='Soạn văn bản', exact=True).click()
            assert page.get_by_role('menu').count() == 0
            trigger.click()
            page.frames[1].locator('body').click(position={'x': 5, 'y': 5})
            assert page.get_by_role('menu').count() == 0
            export_as(page, 'Xuất Word')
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
            # Zoom changes the screen preview only and survives subsequent form edits.
            original_width = frame.locator('.quote-paper').bounding_box()['width']
            page.get_by_role('button', name='Phóng to bản xem trước', exact=True).click()
            assert page.locator('.kdol-preview-zoom-value').inner_text() == '110%'
            assert abs(frame.locator('.quote-paper').bounding_box()['width'] - original_width * 1.1) < 2
            page.get_by_title('Về kích thước 100%', exact=True).click()
            assert page.locator('.kdol-preview-zoom-value').inner_text() == '100%'
            for _ in range(5):
                page.get_by_role('button', name='Phóng to bản xem trước', exact=True).click()
            page.get_by_role('button', name='Thu nhỏ bản xem trước', exact=True).click()
            assert page.locator('.kdol-preview-zoom-value').inner_text() == '140%'
            page.get_by_role('button', name='Phóng to bản xem trước', exact=True).click()
            assert abs(frame.locator('.quote-paper').bounding_box()['width'] - original_width * 1.5) < 2
            # Focusing the form scrolls only the iframe and marks the matching field.
            page.locator('#quote-directorName').focus()
            page.wait_for_function('''() => {
                const frame = document.querySelector('iframe').contentWindow;
                const field = frame.document.querySelector('[data-quote-field="directorName"].quote-preview-active');
                if (!field) return false;
                const rect = field.getBoundingClientRect();
                return frame.scrollY > 0 && rect.top >= 0 && rect.bottom <= frame.innerHeight && rect.left >= 0 && rect.right <= frame.innerWidth;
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
            assert frame.locator('.quote-paper').evaluate('(paper) => parseFloat(getComputedStyle(paper).zoom)') == 1.5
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
            assert frame.locator('.quote-paper').evaluate('(paper) => parseFloat(getComputedStyle(paper).zoom) || 1') == 1
            page.emulate_media(media='screen')
            assert frame.locator('.quote-paper').evaluate('(paper) => parseFloat(getComputedStyle(paper).zoom)') == 1.5
            page.screenshot(path=str(ARTIFACTS / 'focus-preview.png'), full_page=False)
            with page.expect_download() as download:
                export_as(page, 'Xuất Word')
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
            frame.evaluate('window.print = () => { window.__printRequested = true; }')
            export_as(page, 'PDF / In')
            assert frame.evaluate('window.__printRequested') is True
            print_html = frame.content()
            document = context.new_page()
            document.set_content(print_html)
            document.pdf(path=str(ARTIFACTS / 'bao-gia.pdf'), prefer_css_page_size=True, print_background=True)
            document.screenshot(path=str(ARTIFACTS / 'document.png'), full_page=True)
            document.close()
            pdf = (ARTIFACTS / 'bao-gia.pdf').read_bytes()
            assert pdf.startswith(b'%PDF-')
            assert len(re.findall(rb'/Type\s*/Page\b', pdf)) >= 2
            page.screenshot(path=str(ARTIFACTS / 'desktop.png'), full_page=False)
            page.set_viewport_size({'width': 390, 'height': 844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(ARTIFACTS / 'mobile.png'), full_page=False)
            # The second document uses its own form, template, paper size and export model.
            page.set_viewport_size({'width': 1600, 'height': 1050})
            page.locator('#document-type').select_option('payment-notice')
            page.get_by_role('heading', name='Soạn văn bản', exact=True).wait_for()
            assert page.locator('#quote-customerName').input_value() == 'Công ty Ánh Dương'
            for field in ['beneficiaryName', 'beneficiaryTaxCode', 'bankAccount', 'bankName']:
                assert page.locator('#quote-' + field).count() == 0, field
            notice_fields = {'documentNumber': '125', 'serviceName': 'Internet', 'contractNumber': 'HD-2026-125', 'paymentCode': 'user_125', 'customerPaymentPhone': '0901234567', 'eofficeNumber': 'EO-125'}
            for name, value in notice_fields.items():
                page.locator('#quote-' + name).fill(value)
            page.locator('#quote-package').select_option(page.locator('#quote-package option').nth(1).get_attribute('value'))
            page.get_by_role('button', name='Thêm gói đã chọn', exact=True).click()
            first = page.locator('#quote-line-0')
            first.get_by_label('Đơn giá nhập (đ)', exact=False).fill('645000')
            first.get_by_role('combobox', name='Cơ sở giá', exact=True).select_option('included')
            first.get_by_role('combobox', name='VAT', exact=True).select_option('10')
            page.get_by_role('button', name='Thêm khoản thanh toán', exact=True).click()
            second_notice = page.locator('#quote-line-1')
            second_notice.get_by_label('Tên gói / nội dung', exact=False).fill('Phí dịch vụ bổ sung')
            second_notice.get_by_label('Số lượng', exact=False).fill('2')
            second_notice.get_by_label('Đơn giá nhập (đ)', exact=False).fill('100000')
            second_notice.get_by_role('combobox', name='Cơ sở giá', exact=True).select_option('excluded')
            second_notice.get_by_role('combobox', name='VAT', exact=True).select_option('8')
            page.wait_for_function("document.querySelector('.kdol-quote-totals').textContent.includes('861.000')")
            assert page.locator('#quote-amountWords').input_value() == 'Tám trăm sáu mươi mốt nghìn đồng chẵn'
            page.get_by_label('Nhập số tiền bằng chữ thủ công', exact=True).check()
            page.locator('#quote-amountWords').fill('Nội dung số tiền đã kiểm tra')
            page.wait_for_function("document.querySelector('iframe').contentDocument?.body?.textContent.includes('Nội dung số tiền đã kiểm tra')")
            page.get_by_label('Nhập số tiền bằng chữ thủ công', exact=True).uncheck()
            assert page.locator('#quote-amountWords').input_value() == 'Tám trăm sáu mươi mốt nghìn đồng chẵn'
            page.locator('#document-type').select_option('quotation')
            assert page.locator('#quote-quoteNumber').input_value() == '123'
            assert page.locator('#quote-line-0').get_by_label('Đơn giá nhập (đ)', exact=False).input_value() == '100000'
            page.locator('#document-type').select_option('payment-notice')
            assert page.locator('#quote-documentNumber').input_value() == '125'
            assert page.locator('#quote-line-0').get_by_label('Đơn giá nhập (đ)', exact=False).input_value() == '645000'
            page.locator('#quote-paymentCode').focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="paymentCode"].quote-preview-active')''')
            notice_frame = page.frames[1]
            assert notice_frame.locator('[data-quote-field="bankAccount"]').inner_text() == '1058561111'
            assert notice_frame.locator('.document-payment-lines [data-quote-row]').count() == 2
            with page.expect_download() as notice_download:
                export_as(page, 'Xuất Word')
            notice_docx = ARTIFACTS / notice_download.value.suggested_filename
            assert notice_docx.name.startswith('Thong_bao_thanh_toan_125_')
            notice_download.value.save_as(notice_docx)
            with ZipFile(notice_docx) as archive:
                assert archive.testzip() is None
                notice_text = ''.join(ET.fromstring(archive.read('word/document.xml')).itertext())
                for expected in ['861.000', 'Tám trăm sáu mươi mốt nghìn đồng chẵn', 'user_125', '1058561111', 'HD-2026-125']:
                    assert expected in notice_text, expected
                assert '{{' not in notice_text
            notice_frame.evaluate('window.print = () => { window.__printRequested = true; }')
            export_as(page, 'PDF / In')
            assert notice_frame.evaluate('window.__printRequested') is True
            notice_document = context.new_page()
            notice_document.set_content(notice_frame.content())
            notice_document.pdf(path=str(ARTIFACTS / 'payment-notice.pdf'), prefer_css_page_size=True, print_background=True)
            notice_document.screenshot(path=str(ARTIFACTS / 'payment-notice-document.png'), full_page=True)
            notice_document.close()
            notice_pdf = (ARTIFACTS / 'payment-notice.pdf').read_bytes()
            assert re.search(rb'/MediaBox\s*\[0\s+0\s+612\s+792\]', notice_pdf)
            page.screenshot(path=str(ARTIFACTS / 'payment-notice-desktop.png'), full_page=False)
            page.set_viewport_size({'width': 390, 'height': 844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.get_by_role('button', name='Vừa khung', exact=True).click()
            page.wait_for_function('''() => {
                const frame = document.querySelector('iframe').contentWindow;
                return frame.document.documentElement.scrollWidth <= frame.document.documentElement.clientWidth + 1;
            }''')
            mobile_fit_width = notice_frame.locator('.quote-paper').bounding_box()['width']
            assert mobile_fit_width <= page.locator('iframe').bounding_box()['width']
            page.screenshot(path=str(ARTIFACTS / 'zoom-preview-mobile.png'), full_page=False, animations='disabled')
            page.set_viewport_size({'width': 900, 'height': 1000})
            page.wait_for_function('''(previous) => {
                const frame = document.querySelector('iframe').contentWindow;
                return frame.document.querySelector('.quote-paper').getBoundingClientRect().width > previous + 100;
            }''', arg=mobile_fit_width)
            page.set_viewport_size({'width': 390, 'height': 844})
            page.wait_for_function('''() => {
                const frame = document.querySelector('iframe').contentWindow;
                return frame.document.documentElement.scrollWidth <= frame.document.documentElement.clientWidth + 1;
            }''')
            page.bring_to_front()
            page.evaluate('document.activeElement.blur(); window.scrollTo(0, 0)')
            assert page.get_by_role('heading', name='Soạn văn bản', exact=True).bounding_box()['height'] < 35
            page.screenshot(path=str(ARTIFACTS / 'payment-notice-mobile.png'), full_page=False, animations='disabled')
            trigger.click()
            menu_bounds = page.get_by_role('menu').bounding_box()
            assert menu_bounds['x'] >= 0 and menu_bounds['x'] + menu_bounds['width'] <= 390
            page.screenshot(path=str(ARTIFACTS / 'header-menu-mobile.png'), full_page=False, animations='disabled')
            page.get_by_role('menuitem', name='Xuất Word', exact=True).press('Escape')
            # Confirm manual entry and export remain available when the catalogue server is unavailable.
            context.unroute('**/rest/v1/**', database_route)
            context.route('**/rest/v1/**', lambda route: route.fulfill(status=503, body='unavailable'))
            offline = context.new_page()
            offline.goto(origin + '/bao-gia.html')
            offline.get_by_text('Đang dùng danh mục cục bộ;', exact=False).wait_for()
            assert offline.locator('#quote-package option').count() > 100
            assert not errors, errors
            print(json.dumps({'passed': True, 'docx': docx_path.name, 'pdfPages': len(re.findall(rb'/Type\s*/Page\b', pdf)), 'paymentNoticeDocx': notice_docx.name, 'paymentNoticePdfPages': len(re.findall(rb'/Type\s*/Page\b', notice_pdf)), 'consoleErrors': errors, 'artifacts': str(ARTIFACTS)}, ensure_ascii=False))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    verify()
