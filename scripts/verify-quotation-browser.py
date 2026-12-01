"""Local end-to-end QA using Playwright and an already installed Chromium.

Use --mobile-typography for the focused Chromium/WebKit iPhone checks.
Use --package-search for focused desktop and touch autocomplete checks.
Add --package-search-webkit instead to run those checks with WebKit.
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
        for kind in ['quotation', 'payment-notice', 'payment-proposal']:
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
            # Table borders may round by one pixel at fractional zoom in WebKit.
            assert abs(reference['paper'] - actual['paper']) < 3, (engine, kind, reference['paper'], actual['paper'])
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


def verify_line_reordering(page, touch=False):
    rows = page.locator('.kdol-quote-editor article[data-preview-row]')
    def values():
        return rows.evaluate_all('''rows => rows.map(row => [...row.querySelectorAll('[data-preview-field]')].map(field => ({
            field: field.dataset.previewField, value: field.value, checked: field.type === 'checkbox' ? field.checked : null
        })))''')
    before = values()
    assert len(before) == 2
    total = page.frames[1].locator('[data-quote-field="total"]').first.inner_text()
    assert rows.first.locator('[data-line-move="up"]').is_disabled()
    assert rows.last.locator('[data-line-move="down"]').is_disabled()
    page.locator('#quote-line-1 [data-preview-field="unitPrice"]').focus()
    up = page.locator('#quote-line-1 [data-line-move="up"]')
    up.tap() if touch else up.click()
    assert values() == before[::-1]
    moved_description = next(field['value'] for field in before[1] if field['field'] == 'description')
    page.wait_for_function('''description => {
        const doc = document.querySelector('iframe').contentDocument;
        const row = doc?.querySelector('[data-quote-row="0"]');
        return row?.textContent.includes(description) && !!row.querySelector('.quote-preview-active');
    }''', arg=moved_description)
    assert page.frames[1].locator('[data-quote-field="total"]').first.inner_text() == total
    page.wait_for_function("document.activeElement?.id === 'quote-line-0'")
    down = page.locator('#quote-line-0 [data-line-move="down"]')
    down.tap() if touch else down.click()
    assert values() == before
    # Moving by keyboard uses the same stable row and preserves all input values.
    up = page.locator('#quote-line-1 [data-line-move="up"]')
    if touch:
        up.tap()
    else:
        up.focus()
        up.press('Enter')
    assert values() == before[::-1]
    assert page.frames[1].locator('[data-quote-field="total"]').first.inner_text() == total
    return [next(field['value'] for field in row if field['field'] == 'description') for row in before]


def verify_package_suggestions(context, origin, browser):
    page = context.new_page()
    try:
        page.goto(origin + '/bao-gia.html')
        page.get_by_role('button', name='Thêm gói đã chọn', exact=True).wait_for(state='visible')
        page.locator('#quote-service').select_option(label='VNPT-CA')
        search = page.get_by_role('combobox', name='Tìm gói', exact=True)
        search.click()
        search.fill('vnpt ca')
        suggestions = page.get_by_role('listbox', name='Gợi ý gói cước', exact=True)
        options = suggestions.get_by_role('option')
        options.first.wait_for(state='visible')
        assert 0 < options.count() <= 30
        assert all('VNPT-CA' in text for text in options.all_text_contents())
        first = options.first
        selected_id = first.get_attribute('id').removeprefix('quote-suggestion-')
        selected_label = first.locator('strong').inner_text()
        page.screenshot(path=str(ARTIFACTS / 'package-suggestions-desktop.png'), full_page=False, animations='disabled')
        first.click()
        assert search.input_value() == selected_label
        assert search.get_attribute('aria-expanded') == 'false'
        assert page.locator('#quote-package').input_value() == selected_id
        page.get_by_role('button', name='Thêm gói đã chọn', exact=True).click()
        assert page.locator('#quote-line-0 textarea').first.input_value() == selected_label
        # Empty results and Enter never submit/export the surrounding form.
        search.fill('no-such-package-xyz-123')
        assert 'Không tìm thấy' in page.locator('.kdol-package-suggestions-status').inner_text()
        search.press('Enter')
        assert page.get_by_role('alert').count() == 0
        assert page.locator('#quote-package').input_value() == ''
        search.fill('vnpt ca')
        search.press('ArrowDown')
        first_active = search.get_attribute('aria-activedescendant')
        assert first_active == options.first.get_attribute('id')
        search.press('ArrowDown')
        second_active = search.get_attribute('aria-activedescendant')
        assert second_active != first_active
        search.press('Enter')
        assert page.locator('#quote-package').input_value() == second_active.removeprefix('quote-suggestion-')
        assert search.get_attribute('aria-expanded') == 'false'
        assert search.evaluate('(field) => document.activeElement === field')
        search.fill('vnpt ca')
        search.press('Escape')
        assert search.get_attribute('aria-expanded') == 'false'
        assert search.evaluate('(field) => document.activeElement === field')
        search.click()
        assert search.get_attribute('aria-expanded') == 'true'
        search.press('Tab')
        assert search.get_attribute('aria-expanded') == 'false'
        search.focus()
        page.frames[1].locator('body').click(position={'x': 5, 'y': 5})
        assert search.get_attribute('aria-expanded') == 'false'
        search.fill('vnpt ca')
        page.get_by_role('heading', name='Soạn văn bản', exact=True).click()
        assert search.get_attribute('aria-expanded') == 'false'
    finally:
        page.close()
    mobile = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    try:
        mobile.route('**/rest/v1/**', lambda route: route.fulfill(status=200, content_type='application/json', body='[]'))
        page = mobile.new_page()
        page.goto(origin + '/bao-gia.html')
        page.locator('#document-type').select_option('payment-notice')
        page.locator('#quote-service').select_option(label='VNPT-CA')
        search = page.get_by_role('combobox', name='Tìm gói', exact=True)
        search.tap()
        search.fill('vnpt ca')
        option = page.get_by_role('listbox', name='Gợi ý gói cước', exact=True).get_by_role('option').first
        option.wait_for(state='visible')
        panel = page.locator('.kdol-package-suggestions').bounding_box()
        page.screenshot(path=str(ARTIFACTS / f'package-suggestions-mobile-{browser.browser_type.name}.png'), animations='disabled')
        assert panel['x'] >= 0 and panel['x'] + panel['width'] <= 390
        assert panel['y'] >= 0 and panel['y'] + panel['height'] <= 844, (panel, page.evaluate('''() => ({
            viewport: { height: visualViewport.height, top: visualViewport.offsetTop, page: visualViewport.pageTop, scale: visualViewport.scale },
            input: document.querySelector('#quote-search').getBoundingClientRect().toJSON(),
            innerHeight, scrollY, direction: document.querySelector('.kdol-package-suggestions').className
        })'''))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=str(ARTIFACTS / 'package-suggestions-mobile.png'), animations='disabled')
        selected_id = option.get_attribute('id').removeprefix('quote-suggestion-')
        selected_label = option.locator('strong').inner_text()
        option.tap()
        assert page.locator('#quote-package').input_value() == selected_id
        assert search.get_attribute('aria-expanded') == 'false'
        page.get_by_role('button', name='Thêm gói đã chọn', exact=True).tap()
        assert page.locator('#quote-line-0 textarea').first.input_value() == selected_label
        page.get_by_role('button', name='Thêm khoản thanh toán', exact=True).tap()
        page.locator('#quote-line-1 [data-preview-field="description"]').fill('Khoản kiểm tra thứ tự')
        page.locator('#quote-line-1 [data-preview-field="unitPrice"]').fill('100000')
        verify_line_reordering(page, touch=True)
        page.screenshot(path=str(ARTIFACTS / f'line-order-mobile-{browser.browser_type.name}.png'), animations='disabled')
        # The proposal's Internet filter and accent-insensitive multiword search.
        page.locator('#document-type').select_option('payment-proposal')
        page.locator('#quote-service').select_option(label='Internet doanh nghiệp')
        search = page.get_by_role('combobox', name='Tìm gói', exact=True)
        search.tap()
        search.fill('fibereco thang')
        option = page.get_by_role('listbox', name='Gợi ý gói cước', exact=True).get_by_role('option').first
        option.wait_for(state='visible')
        selected_label = option.locator('strong').inner_text()
        option.tap()
        page.get_by_role('button', name='Điền từ gói đã chọn', exact=True).tap()
        assert page.locator('#quote-servicePackage').input_value() == selected_label
        assert float(page.locator('#quote-amount').input_value()) > 0
    finally:
        mobile.close()


def verify_payment_proposal(page, context):
    page.set_viewport_size({'width': 1600, 'height': 1050})
    page.locator('#document-type').select_option('payment-proposal')
    page.wait_for_function("!document.querySelector('.kdol-preview-zoom-value').disabled")
    export_as(page, 'Xuất Word')
    page.get_by_role('alert').wait_for(state='visible')
    assert 'lý do đề xuất' in page.get_by_role('alert').inner_text()
    assert all(name.startswith('Internet') for name in page.locator('#quote-service option').all_text_contents()[1:])
    page.locator('#quote-service').select_option(label='Internet doanh nghiệp')
    page.locator('#quote-search').fill('FiberEco')
    page.wait_for_function("document.querySelectorAll('#quote-package option').length > 1")
    label = page.locator('#quote-package option').nth(1).inner_text().split(' · ')[0]
    page.locator('#quote-package').select_option(page.locator('#quote-package option').nth(1).get_attribute('value'))
    page.get_by_role('button', name='Điền từ gói đã chọn', exact=True).click()
    assert page.locator('#quote-servicePackage').input_value() == label
    assert float(page.locator('#quote-amount').input_value()) > 0
    fields = {
        'documentNumber': '128', 'salesUnit': 'CỬA HÀNG QUẬN 1', 'unitCode': 'CH01', 'date': '2026-11-30',
        'customerName': 'CÔNG TY ÁNH DƯƠNG', 'taxCode': '0312345678', 'transactionCode': 'GD-128',
        'installationAddresses': '123 Nguyễn Huệ, TP. Hồ Chí Minh', 'servicePackage': 'FiberEco – 3 tháng',
        'reason': 'Khách hàng thanh toán sau nghiệm thu lắp đặt.', 'amount': '645000',
        'installationDate': '2026-12-01', 'paymentDate': '2026-12-08',
        'customerPaymentContact': 'Nguyễn Văn An / 0901234567', 'salesResponsible': 'Trần Thị Bình / 0912345678',
        'archiveUnit': 'CH01', 'archiveOfficer': 'Trần Thị Bình', 'eofficeNumber': 'EO-128', 'signerName': 'Lê Văn Cường',
    }
    for name, value in fields.items():
        page.locator('#quote-' + name).fill(value)
    page.locator('#quote-reason').focus()
    page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="reason"].quote-preview-active')''')
    page.locator('#quote-reason').press('End')
    page.locator('#quote-reason').press_sequentially(' QA')
    page.wait_for_function("document.querySelector('iframe').contentDocument?.body?.textContent.includes('lắp đặt. QA')")
    assert page.locator('#quote-reason').evaluate('(field) => document.activeElement === field')
    frame = page.frames[1]
    assert frame.locator('[data-quote-field="installationDate"]').inner_text() == '01/12/2026'
    assert frame.locator('[data-quote-field="paymentDate"]').inner_text() == '08/12/2026'
    assert frame.locator('[data-quote-field="amount"]').inner_text() == '645.000'
    approval = frame.locator('table').nth(1)
    assert approval.evaluate('(table) => getComputedStyle(table.querySelector("td")).borderTopStyle') == 'solid'
    assert approval.bounding_box()['height'] >= 110.4 * 96 / 72 * float(frame.locator('.quote-paper').evaluate('(paper) => getComputedStyle(paper).zoom')) - 1
    with page.expect_download() as download:
        export_as(page, 'Xuất Word')
    document = ARTIFACTS / download.value.suggested_filename
    download.value.save_as(document)
    assert document.name.startswith('To_trinh_hen_thanh_toan_128_')
    with ZipFile(document) as archive:
        assert archive.testzip() is None
        text = ''.join(ET.fromstring(archive.read('word/document.xml')).itertext())
        for expected in ['Ý kiến phê duyệt', '645.000 đồng.', '01/12/2026', '08/12/2026', 'GD-128', 'lắp đặt. QA', 'Lê Văn Cường']:
            assert expected in text, expected
        assert '{{' not in text
        assert b'NUMPAGES' in archive.read('word/footer1.xml')
    frame.evaluate('window.print = () => { window.__printRequested = true; }')
    export_as(page, 'PDF / In')
    assert frame.evaluate('window.__printRequested') is True
    printed = context.new_page()
    printed.set_content(frame.content())
    printed.pdf(path=str(ARTIFACTS / 'payment-proposal.pdf'), prefer_css_page_size=True, print_background=True)
    printed.screenshot(path=str(ARTIFACTS / 'payment-proposal-document.png'), full_page=True)
    printed.close()
    pdf = (ARTIFACTS / 'payment-proposal.pdf').read_bytes()
    dimensions = re.search(rb'/MediaBox\s*\[0\s+0\s+([\d.]+)\s+([\d.]+)\]', pdf)
    assert dimensions and abs(float(dimensions[1]) - 595.35) < 1 and abs(float(dimensions[2]) - 842) < 1
    assert len(re.findall(rb'/Type\s*/Page\b', pdf)) == 2
    page.bring_to_front()
    page.evaluate('document.activeElement.blur(); window.scrollTo(0, 0)')
    page.locator('.kdol-preview-zoom-value').click()
    page.screenshot(path=str(ARTIFACTS / 'payment-proposal-desktop.png'), full_page=False, animations='disabled')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.get_by_role('button', name='Vừa khung', exact=True).click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.wait_for_function('''() => {
        const doc = document.querySelector('iframe').contentDocument;
        return doc.documentElement.scrollWidth <= doc.documentElement.clientWidth + 1;
    }''')
    page.locator('iframe').scroll_into_view_if_needed()
    page.screenshot(path=str(ARTIFACTS / 'payment-proposal-mobile.png'), full_page=False, animations='disabled')
    page.locator('#document-type').select_option('quotation')
    assert page.locator('#quote-quoteNumber').input_value() == '123'
    page.locator('#document-type').select_option('payment-notice')
    assert page.locator('#quote-documentNumber').input_value() == '125'
    page.locator('#document-type').select_option('payment-proposal')
    assert page.locator('#quote-documentNumber').input_value() == '128'
    assert page.locator('#quote-amount').input_value() == '645000'
    assert page.locator('#quote-reason').input_value().endswith(' QA')


def verify_export_options(browser, origin, device):
    context = browser.new_context(**device, accept_downloads=True)
    try:
        context.route('**/rest/v1/**', lambda route: route.fulfill(status=200, content_type='application/json', body='[]'))
        page = context.new_page()
        page.goto(origin + '/bao-gia.html')
        page.wait_for_function("!document.querySelector('.kdol-preview-zoom-value').disabled")
        fields = {
            'quoteNumber': '321', 'date': '2026-12-01', 'subject': 'Internet', 'customerName': 'Công ty kiểm tra',
            'customerAddress': '123 Nguyễn Huệ, TP. Hồ Chí Minh', 'taxCode': '0312345678',
            'recipientName': 'Nguyễn Văn An', 'recipientPhone': '0901234567', 'recipientEmail': 'an@example.com',
            'contactName': 'Lê Hoàng Phúc', 'contactPhone': '0912345678', 'contactEmail': 'phuc@example.com',
            'directorName': 'Nguyễn Văn Bình', 'directorUnit': 'TT CSKH',
        }
        for field, value in fields.items():
            page.locator('#quote-' + field).fill(value)
        page.locator('#quote-line-0 [data-preview-field="description"]').fill('Dịch vụ Internet')
        page.locator('#quote-line-0 [data-preview-field="unitPrice"]').fill('100000')
        page.wait_for_function("!document.querySelector('.kdol-preview-zoom-value').disabled")
        frame = page.frames[1]
        for zoom in [25, 46, 100, 200]:
            page.evaluate('(zoom) => document.querySelector("#quotation-app").__vue_app__._instance.proxy.setPreviewZoom(zoom)', zoom)
            borders = frame.locator('.quote-price-table td').evaluate_all('''cells => cells.flatMap(cell => {
                const css = getComputedStyle(cell);
                return ['Top','Right','Bottom','Left'].map(side => ({
                    width: parseFloat(css['border' + side + 'Width']), style: css['border' + side + 'Style'], color: css['border' + side + 'Color']
                }));
            })''')
            # Chromium can round a zoomed border down by one device pixel.
            minimum = 1 - 1 / device['device_scale_factor'] - 0.01
            assert all(border['width'] * zoom / 100 >= minimum and border['style'] == 'solid' and border['color'] == 'rgb(0, 0, 0)' for border in borders), (zoom, borders[:4])
        page.emulate_media(media='print')
        assert frame.locator('.quote-price-table td').first.evaluate('(cell) => parseFloat(getComputedStyle(cell).borderTopWidth)') >= 1
        page.emulate_media(media='screen')
        page.get_by_role('button', name='Vừa khung', exact=True).click()
        page.locator('iframe').scroll_into_view_if_needed()
        page.screenshot(path=str(ARTIFACTS / (browser.browser_type.name + '-export-borders.png')), animations='disabled')
        trigger = page.get_by_role('button', name='Xuất văn bản', exact=True)
        trigger.click()
        name_input = page.get_by_role('textbox', name='Tên file xuất', exact=True)
        assert name_input.input_value() == 'Bao_gia_321_2026-12-01'
        name_input.fill('Báo giá khách hàng.docx')
        name_input.press('Home')
        assert name_input.evaluate('(field) => document.activeElement === field')
        name_input.press('Tab')
        assert page.get_by_role('button', name='Dùng tên mặc định', exact=True).evaluate('(button) => document.activeElement === button')
        page.get_by_role('button', name='Dùng tên mặc định', exact=True).press('Tab')
        assert page.get_by_role('menuitem', name='Xuất Word', exact=True).evaluate('(button) => document.activeElement === button')
        with page.expect_download() as downloaded:
            page.get_by_role('menuitem', name='Xuất Word', exact=True).click()
        assert downloaded.value.suggested_filename == 'Báo giá khách hàng.docx'
        saved = ARTIFACTS / (browser.browser_type.name + '-custom-name.docx')
        downloaded.value.save_as(saved)
        with ZipFile(saved) as archive:
            ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
            table = ET.fromstring(archive.read('word/document.xml')).find('w:body', ns).findall('w:tbl', ns)[1]
            borders = table.findall('.//w:tcBorders/*', ns) + table.findall('w:tblPr/w:tblBorders/*', ns)
            assert borders and all(border.get('{'+ns['w']+'}sz') == '8' and border.get('{'+ns['w']+'}color') == '000000' for border in borders)
        trigger.click()
        name_input.fill('Báo giá tháng 12.pdf')
        original_title = page.title()
        original_frame_title = frame.title()
        frame.evaluate('window.print = () => { window.__printedTitles = [document.title, parent.document.title]; }')
        page.get_by_role('menuitem', name='PDF / In', exact=True).click()
        assert frame.evaluate('window.__printedTitles') == ['Báo giá tháng 12', 'Báo giá tháng 12']
        # The top-level afterprint hook restores both document titles.
        page.evaluate("window.dispatchEvent(new Event('afterprint'))")
        assert page.title() == original_title and frame.title() == original_frame_title, {
            'original': [original_title, original_frame_title], 'restored': [page.title(), frame.title()]
        }
        if browser.browser_type.name == 'chromium':
            print_context = browser.new_context()
            try:
                printed = print_context.new_page()
                printed.set_content(frame.content())
                printed.pdf(path=str(ARTIFACTS / 'export-options.pdf'), prefer_css_page_size=True, print_background=True)
                assert (ARTIFACTS / 'export-options.pdf').read_bytes().startswith(b'%PDF-')
            finally:
                print_context.close()
        page.locator('#document-type').select_option('payment-notice')
        trigger.click()
        assert name_input.input_value().startswith('Thong_bao_thanh_toan_')
        name_input.fill('Thông báo riêng')
        name_input.press('Escape')
        page.locator('#document-type').select_option('quotation')
        trigger.click()
        assert name_input.input_value() == 'Báo giá tháng 12.pdf'
        bounds = page.get_by_role('dialog', name='Xuất văn bản', exact=True).bounding_box()
        assert bounds['x'] >= 0 and bounds['x'] + bounds['width'] <= 390
        assert bounds['y'] + bounds['height'] <= 844
        page.screenshot(path=str(ARTIFACTS / (browser.browser_type.name + '-export-options.png')), animations='disabled')
        page.get_by_role('button', name='Dùng tên mặc định', exact=True).click()
        assert name_input.input_value() == 'Bao_gia_321_2026-12-01'
        return {'passed': True, 'engine': browser.browser_type.name, 'borderZooms': [25,46,100,200], 'customDocx': downloaded.value.suggested_filename, 'pdfTitleVerified': True}
    finally:
        context.close()


def verify():
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_address[1]}'
    try:
        with sync_playwright() as playwright:
            installed = Path.home() / 'AppData/Local/ms-playwright/chromium-1161/chrome-win/chrome.exe'
            browser = playwright.webkit.launch(headless=True) if '--package-search-webkit' in sys.argv or '--export-options-webkit' in sys.argv else playwright.chromium.launch(headless=True, executable_path=str(installed) if installed.exists() else None)
            if '--export-options' in sys.argv or '--export-options-webkit' in sys.argv:
                print(json.dumps(verify_export_options(browser, origin, playwright.devices['iPhone 13'])))
                browser.close()
                return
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
            if '--package-search' in sys.argv or '--package-search-webkit' in sys.argv:
                verify_package_suggestions(context, origin, browser)
                assert not errors, errors
                print(json.dumps({'passed': True, 'engine': browser.browser_type.name, 'packageSuggestions': ['desktop', 'touch'], 'consoleErrors': errors}))
                browser.close()
                return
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
            assert page.locator('#quote-unitCode').input_value() == 'CSKH'
            assert page.locator('#quote-documentCode').input_value() == 'BG'
            assert page.locator('#quote-archiveUnit').input_value() == 'TH, KDOL'
            assert page.locator('#quote-signingPrefix').input_value() == 'TUQ.'
            assert page.locator('#quote-signerTitle').input_value() == 'PHÓ GIÁM ĐỐC'
            fields = {
                'salesUnit': 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG', 'quoteNumber': '123', 'documentCode': '/BC', 'unitCode': 'KD', 'date': '2026-11-30',
                'customerName': 'Công ty Ánh Dương', 'customerAddress': '123 Nguyễn Huệ, TP. Hồ Chí Minh', 'taxCode': '0312345678',
                'recipientName': 'Nguyễn Văn An', 'recipientPhone': '0901234567', 'recipientEmail': 'khach@example.com',
                'contactName': 'Trần Thị Bình', 'contactPhone': '0912345678', 'contactEmail': 'binh@vnpt.vn', 'directorName': 'Lê Văn Cường',
                'archiveUnit': 'CSKH-LƯU', 'archiveOfficer': 'Lê Hoàng Phúc',
                'directorUnit': 'TT CSKH',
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
            page.wait_for_function('''() => document.querySelector('iframe').contentDocument?.querySelector('.quote-price-table [data-quote-field="total"]')?.textContent.includes('328.000')''')
            frame = page.frames[1]
            frame.get_by_role('heading', name='ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG').wait_for()
            assert frame.locator('body').inner_text().find('HƯỚNG DẪN SỬ DỤNG MẪU') < 0
            # Keep aligned fields, using the shared format instead of source italics/underlines.
            formatting = frame.evaluate('''() => {
                const labels = ['Kính gửi', 'Địa chỉ giao dịch', 'Địa chỉ lắp đặt / sử dụng', 'Mã số thuế', 'Người nhận báo giá'];
                const paragraphs = [...document.querySelectorAll('p')];
                const rows = labels.map(label => paragraphs.find(p => p.textContent.includes(label)));
                const colons = rows.map(p => {
                    const node = [...p.querySelectorAll('span')].find(span => span.textContent.trim() === ':');
                    return node.getBoundingClientRect().x;
                });
                const company = [...rows[0].querySelectorAll('span')].find(span => span.textContent === 'Công ty Ánh Dương');
                const subject = paragraphs.find(p => p.textContent.startsWith('Về việc cung cấp'));
                const subjectSpan = [...subject.querySelectorAll('span')].find(span => span.textContent === 'Internet doanh nghiệp');
                const sales = [...document.querySelectorAll('span')].find(span => span.textContent === 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG');
                return { colons, companyItalic: getComputedStyle(company).fontStyle,
                    subjectItalic: getComputedStyle(subjectSpan).fontStyle, subjectWeight: getComputedStyle(subjectSpan).fontWeight,
                    requiredMarkers: rows.some(p => p.textContent.includes('(*)')),
                    salesUnderline: getComputedStyle(sales).textDecorationLine,
                    headerFill: getComputedStyle(document.querySelector('.quote-price-table thead td')).backgroundColor,
                    bodyFont: getComputedStyle(document.body).fontFamily };
            }''')
            assert max(formatting['colons']) - min(formatting['colons']) < 0.5, formatting
            assert formatting['companyItalic'] == formatting['subjectItalic'] == 'normal', formatting
            assert formatting['subjectWeight'] == '700', formatting
            assert not formatting['requiredMarkers'] and formatting['salesUnderline'] == 'none', formatting
            assert formatting['headerFill'] == 'rgb(242, 242, 242)', formatting
            assert 'Times New Roman' in formatting['bodyFont'], formatting
            assert frame.locator('[data-quote-field="archiveUnit"]').inner_text() == 'CSKH-LƯU'
            assert frame.locator('[data-quote-field="archiveOfficer"]').inner_text() == 'Lê Hoàng Phúc'
            assert frame.locator('[data-quote-field="archiveOfficer"]').evaluate('(field) => getComputedStyle(field).fontStyle') == 'normal'
            assert frame.locator('[data-quote-field="directorName"]').evaluate('(field) => getComputedStyle(field).fontStyle') == 'normal'
            assert frame.locator('.quote-rule').count() == 3
            signature_gap = frame.evaluate('''() => {
                const name = document.querySelector('[data-quote-field="directorName"]').closest('p').getBoundingClientRect();
                const title = document.querySelector('[data-quote-field="signerTitle"]').closest('p').getBoundingClientRect();
                return (name.top - title.bottom) * 25.4 / 96;
            }''')
            assert 44.9 <= signature_gap <= 50, signature_gap
            assert frame.locator('[data-quote-field="signingPrefix"]').inner_text().strip() == 'TUQ.'
            assert frame.locator('[data-quote-field="signerTitle"]').inner_text() == 'PHÓ GIÁM ĐỐC'
            assert frame.locator('[data-quote-field="signerTitle"]').evaluate('(field) => getComputedStyle(field).fontWeight') == '700'
            page.locator('#quote-signerTitle').focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="signerTitle"].quote-preview-active')''')
            page.locator('#quote-archiveOfficer').focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="archiveOfficer"].quote-preview-active')''')
            fitted = frame.locator('[data-quote-field="salesUnit"]').first.evaluate('''field => {
                const text = field.querySelector('span');
                const range = document.createRange(); range.selectNodeContents(text);
                const box = text.getBoundingClientRect(), cell = field.closest('td').getBoundingClientRect();
                return { lines: range.getClientRects().length, left: box.left - cell.left, right: cell.right - box.right };
            }''')
            assert fitted['lines'] == 1 and fitted['left'] >= -1 and fitted['right'] >= -1, fitted
            assert frame.locator('.quote-annex').inner_text().find('123/BC-VNPT.TPHCM-KD') >= 0
            page.locator('#quote-documentCode').focus()
            page.wait_for_function('''() => !!document.querySelector('iframe').contentDocument.querySelector('[data-quote-field="documentCode"].quote-preview-active')''')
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
            quote_order = verify_line_reordering(page)
            page.screenshot(path=str(ARTIFACTS / 'line-order-desktop.png'), full_page=False, animations='disabled')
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
                assert 'Lưu: CSKH-LƯU, Lê Hoàng Phúc (1b).' in text
                assert 'TUQ. GIÁM ĐỐC TT CSKH' in text and 'PHÓ GIÁM ĐỐC' in text
                assert text.index(quote_order[1]) < text.index(quote_order[0])
                ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
                price_rows = root.find('w:body', ns).findall('w:tbl', ns)[1].findall('w:tr', ns)[1:3]
                assert [''.join(row.find('w:tc', ns).itertext()) for row in price_rows] == ['1', '2']
                assert text.count('123/BC-VNPT.TPHCM-KD') == 2
                assert 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG' in text
                assert root.find('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}fitText') is None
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
            page.locator('#quote-line-0 [data-line-move="down"]').click()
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
            notice_order = verify_line_reordering(page)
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
                assert notice_text.index(notice_order[1]) < notice_text.index(notice_order[0])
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
            page.locator('#quote-line-0 [data-line-move="down"]').click()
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
            verify_payment_proposal(page, context)
            verify_package_suggestions(context, origin, browser)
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
