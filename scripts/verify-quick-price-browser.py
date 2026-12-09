"""Exercise the quick PNG price sheet with mixed services on desktop and mobile."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def verify():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_address[1]}'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            for device in [{'viewport': {'width': 1366, 'height': 900}}, playwright.devices['iPhone 13']]:
                context = browser.new_context(**device, accept_downloads=True)
                def source(route):
                    url = route.request.url
                    body = '[{"id":"brcd","name":"Băng rộng cố định"},{"id":"cntt","name":"CNTT"}]' if '/categories?' in url else '[{"id":"internet","category_id":"brcd","name":"Internet"},{"id":"econtract","category_id":"cntt","name":"eContract"}]' if '/services?' in url else '[]'
                    route.fulfill(status=200, content_type='application/json', body=body)
                context.route('**/rest/v1/**', source)
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(origin + '/index.html', wait_until='domcontentloaded')
                page.get_by_role('button', name='Tạo ảnh bảng giá, đã chọn 0 gói').click()
                dialog = page.get_by_role('dialog', name='Tạo ảnh bảng giá')
                expect(dialog).to_be_visible()
                dialog.get_by_role('button', name='Chọn tất cả Internet doanh nghiệp · FiberEco').click()
                dialog.get_by_role('button', name='Chọn tất cả Internet doanh nghiệp · FiberXtra').click()
                dialog.get_by_role('textbox', name='Tên khách (tùy chọn)').fill('A&B <C>')
                dialog.get_by_role('textbox', name='Liên hệ (tùy chọn)').fill('0900 123 456')
                expect(dialog.get_by_text('Đã chọn 11 gói', exact=False)).to_be_visible()
                dialog.get_by_role('button', name='Xem trước').click()
                expect(dialog.locator('.kdol-quick-page')).to_have_count(1)
                assert dialog.locator('.kdol-quick-page-table tbody tr').count() == 11
                sheet = dialog.locator('.kdol-quick-page').first.bounding_box()
                contact = dialog.locator('.kdol-quick-page-contact').first.bounding_box()
                page_number = dialog.locator('.kdol-quick-page-number').first.bounding_box()
                assert contact['x'] > sheet['x'] + sheet['width'] / 2
                assert contact['y'] < sheet['y'] + sheet['height'] / 5
                assert page_number['y'] > sheet['y'] + sheet['height'] * 0.8
                styles = dialog.evaluate("element => { const contact = getComputedStyle(element.querySelector('.kdol-quick-page-contact')); const page = getComputedStyle(element.querySelector('.kdol-quick-page-number')); return [contact.color, page.color, contact.fontWeight, page.fontWeight]; }")
                assert styles[0] == styles[1] and styles[2] == styles[3]
                dialog.locator('.kdol-quick-page-number').first.scroll_into_view_if_needed()
                expect(dialog.locator('.kdol-quick-page-number').first).to_be_visible()
                with page.expect_download() as download_info:
                    dialog.get_by_role('button', name='Tải PNG trang 1').click()
                download = download_info.value
                assert download.suggested_filename == 'bang-gia-vnpt-1.png'
                image_path = ROOT / '.tmp' / ('quick-price-mobile.png' if 'is_mobile' in device else 'quick-price-desktop.png')
                image_path.parent.mkdir(exist_ok=True)
                download.save_as(image_path)
                assert image_path.stat().st_size > 10000
                with page.expect_download() as word_download:
                    dialog.get_by_role('button', name='Tải Word (.docx)').click()
                assert word_download.value.suggested_filename == 'bang-gia-vnpt.docx'
                word_path = ROOT / '.tmp' / ('quick-price-mobile.docx' if 'is_mobile' in device else 'quick-price-desktop.docx')
                word_download.value.save_as(word_path)
                with ZipFile(word_path) as document:
                    assert document.testzip() is None
                    content = document.read('word/document.xml')
                    ElementTree.fromstring(content)
                    assert 'FiberEco'.encode() in content and 'FiberXtra'.encode() in content
                    assert b'A&amp;B &lt;C&gt;' in content and b'0900 123 456' in content
                    assert content.index(b'0900 123 456') < content.index(b'FiberEco')
                    assert content.count(b'<w:tbl>') == 3
                    footer = document.read('word/footer1.xml')
                    assert b'w:instr="PAGE"' in footer and b'w:instr="NUMPAGES"' in footer
                dialog.get_by_role('button', name='Quay lại chọn gói').click()
                dialog.get_by_role('searchbox', name='Tìm gói cho bảng giá').fill('camera')
                camera_group = dialog.locator('.kdol-quick-group').first
                expect(camera_group).to_contain_text('Camera')
                camera_group.locator('input[type="checkbox"]').first.check()
                expect(dialog.get_by_text('Đã chọn 12 gói', exact=False)).to_be_visible()
                dialog.get_by_role('button', name='Xem trước').click()
                assert dialog.locator('.kdol-quick-page-table tbody tr').count() == 12
                dialog.get_by_role('button', name='Quay lại chọn gói').click()
                dialog.get_by_role('searchbox', name='Tìm gói cho bảng giá').fill('')
                for section in dialog.locator('.kdol-quick-group').all():
                    if 'Camera ·' in section.locator('h3').inner_text():
                        section.get_by_role('button', name='Chọn tất cả', exact=False).click()
                dialog.get_by_role('button', name='Xem trước').click()
                assert dialog.locator('.kdol-quick-page').count() > 1
                assert dialog.locator('.kdol-quick-page-table tbody tr').count() > 12
                with page.expect_download() as multipage_word:
                    dialog.get_by_role('button', name='Tải Word (.docx)').click()
                multipage_path = ROOT / '.tmp' / 'quick-price-multipage.docx'
                multipage_word.value.save_as(multipage_path)
                with ZipFile(multipage_path) as document:
                    assert document.testzip() is None
                    content = document.read('word/document.xml')
                    assert content.count(b'<w:br w:type="page"/>') == dialog.locator('.kdol-quick-page').count() - 1
                    assert b'Camera' in content and b'FiberEco' in content
                dialog.get_by_role('button', name='Đóng xem trước bảng giá').click()
                expect(page.locator('.kdol-quick-count')).to_be_visible()
                page.locator('.kdol-quick-header-trigger').click()
                dialog.get_by_role('button', name='Bỏ chọn', exact=True).click()
                dialog.get_by_role('button', name='Đóng tạo ảnh bảng giá').click()
                page.locator('.kdol-service-view').get_by_role('button', name='Home Slay', exact=True).click()
                add_button = page.get_by_role('button', name='Thêm Home Slay Mặc định vào bảng giá')
                expect(add_button).to_be_visible()
                add_button.click()
                expect(page.get_by_role('button', name='Bỏ Home Slay Mặc định vào bảng giá')).to_be_visible()
                expect(page.locator('.kdol-quick-count')).to_have_text('1')
                page.locator('.kdol-quick-header-trigger').click()
                expect(dialog).to_be_visible()
                dialog.get_by_role('button', name='Xem trước').click()
                expect(dialog.locator('.kdol-quick-page-table thead')).to_contain_text('Mặc định')
                assert dialog.locator('.kdol-quick-page-table th').count() == 4
                expect(dialog.locator('.kdol-quick-page-table thead')).to_contain_text('Dịch vụ đi kèm')
                assert dialog.locator('.kdol-quick-page-table tbody tr').count() == 1
                dialog.locator('.kdol-quick-page').screenshot(path=ROOT / '.tmp' / ('quick-price-preview-mobile.png' if 'is_mobile' in device else 'quick-price-preview-desktop.png'))
                with page.expect_download() as home_download:
                    dialog.get_by_role('button', name='Tải PNG trang 1').click()
                home_download.value.save_as(ROOT / '.tmp' / 'quick-price-home.png')
                merged = page.evaluate("""() => {
                    const offers = [
                        { key: 'home2-default', service: 'Internet gia đình', group: 'Chỉ Internet', name: 'Home 2', speed: '500ULM', benefits: 'Modem 2 băng tần', term: 'Nội thành · 1 tháng · đã gồm VAT', configuration: 'none', total: 260000 },
                        { key: 'home2-mesh', service: 'Internet gia đình', group: 'Chỉ Internet', name: 'Home 2', speed: '300Mbps', benefits: 'Modem 2 băng tần', term: 'Nội thành · 1 tháng · đã gồm VAT', configuration: '1mesh', total: 265000 }
                    ];
                    const group = KDOL_QUICK_PRICE.groups(offers)[0];
                    return { columns: KDOL_QUICK_PRICE.tableColumns(group), rows: KDOL_QUICK_PRICE.tableRows(group), pageCount: KDOL_QUICK_PRICE.paginate(offers).length };
                }""")
                assert merged['columns'] == ['Gói', 'Tốc độ', 'Dịch vụ đi kèm', 'Mặc định', '+1 Mesh']
                assert len(merged['rows']) == 1
                assert merged['rows'][0]['cells'] == ['Home 2', 'Mặc định: 500ULM\n+1 Mesh: 300Mbps', 'Modem 2 băng tần', '260.000 đ', '265.000 đ']
                assert merged['pageCount'] == 1
                concise = page.evaluate("""() => KDOL_QUICK_PRICE.tableRows(KDOL_QUICK_PRICE.groups([{ key: 'home-camera', service: 'Internet gia đình', group: 'Kèm Camera', name: 'Home Slay_F', speed: '300ULM', benefits: 'KM: 300ULM + 1 Mesh + 1 Camera Indoor(1 ngày)', term: 'Nội thành · 1 tháng · đã gồm VAT', configuration: '1mesh', total: 215000 }])[0])[0].cells""")
                assert concise == ['Home Slay_F', '300ULM', 'KM: 1 Mesh + 1 Camera Indoor(1 ngày)', '215.000 đ']
                with page.expect_download() as merged_download:
                    page.evaluate("""() => {
                        const offers = [
                            { key: 'home2-default', service: 'Internet gia đình', group: 'Chỉ Internet', name: 'Home 2', speed: '500ULM', benefits: 'Modem 2 băng tần', term: 'Nội thành · 1 tháng · đã gồm VAT', configuration: 'none', total: 260000 },
                            { key: 'home2-mesh', service: 'Internet gia đình', group: 'Chỉ Internet', name: 'Home 2', speed: '300Mbps', benefits: 'Modem 2 băng tần', term: 'Nội thành · 1 tháng · đã gồm VAT', configuration: '1mesh', total: 265000 }
                        ];
                        return KDOL_QUICK_PRICE.download(KDOL_QUICK_PRICE.paginate(offers)[0], 0, 1);
                    }""")
                merged_download.value.save_as(ROOT / '.tmp' / 'quick-price-home-merged.png')
                ordered = page.evaluate("""() => {
                    const names = [
                        ['Kèm MyTV', 'HomeTV 2'], ['Kèm MyTV', 'HomeTV 3'], ['Kèm MyTV', 'HomeTV 1'],
                        ['Kèm Camera', 'Home Cam 3'], ['Kèm Camera', 'Home Cam 2'], ['Kèm Camera', 'Home Cam 1']
                    ];
                    const offers = names.map(([group, name], index) => ({ key: `sort-${index}`, service: 'Internet gia đình', group, name, speed: '300Mbps', benefits: '', term: 'Nội thành · 1 tháng · đã gồm VAT', configuration: 'none', total: 200000 + index * 1000 }));
                    window.__sortOffers = offers;
                    return KDOL_QUICK_PRICE.paginate(offers).flat().map(group => KDOL_QUICK_PRICE.tableRows(group).map(row => row.cells[0]));
                }""")
                assert ordered == [['HomeTV 1', 'HomeTV 2', 'HomeTV 3'], ['Home Cam 1', 'Home Cam 2', 'Home Cam 3']]
                with page.expect_download() as sorted_word:
                    page.evaluate("() => KDOL_QUICK_PRICE_WORD.download(KDOL_QUICK_PRICE.paginate(window.__sortOffers))")
                sorted_path = ROOT / '.tmp' / 'quick-price-sorted.docx'
                sorted_word.value.save_as(sorted_path)
                with ZipFile(sorted_path) as document:
                    content = document.read('word/document.xml')
                    assert content.index(b'HomeTV 1') < content.index(b'HomeTV 2') < content.index(b'HomeTV 3')
                    assert content.index(b'Home Cam 1') < content.index(b'Home Cam 2') < content.index(b'Home Cam 3')
                dialog.get_by_role('button', name='Đóng xem trước bảng giá').click()
                page.locator('.kdol-nav-button').get_by_text('CNTT', exact=True).click()
                page.locator('.kdol-nav-button--service').get_by_text('Biên lai điện tử', exact=True).click()
                receipt_row = page.locator('.kdol-service-view').locator('tbody tr').first
                receipt_name = receipt_row.locator('.kdol-quick-name').inner_text().strip()
                receipt_price = receipt_row.locator('.kdol-price').inner_text().strip()
                receipt_row.locator('.kdol-quick-name').click()
                receipt_add = receipt_row.get_by_role('button', name='Thêm', exact=False)
                expect(receipt_add).to_be_visible()
                receipt_add.click()
                expect(page.locator('.kdol-quick-count')).to_have_text('2')
                page.locator('.kdol-quick-header-trigger').click()
                receipt_option = dialog.locator('.kdol-quick-group').filter(has_text='Biên lai điện tử').locator('.kdol-quick-option').filter(has_text=receipt_name).first
                expect(receipt_option).to_contain_text(receipt_price)
                dialog.get_by_role('button', name='Xem trước').click()
                expect(dialog.locator('.kdol-quick-page')).to_contain_text('Biên lai điện tử')
                with page.expect_download() as receipt_download:
                    dialog.get_by_role('button', name='Tải PNG trang 1').click()
                receipt_download.value.save_as(ROOT / '.tmp' / 'quick-price-cntt.png')
                dialog.get_by_role('button', name='Đóng xem trước bảng giá').click()
                page.locator('.kdol-nav-button--service').get_by_text('HKD', exact=True).click()
                hkd_name = page.locator('.kdol-service-view .kdol-quick-inline .kdol-quick-name').first
                hkd_name.click()
                hkd_name.locator('xpath=..').get_by_role('button', name='Thêm', exact=False).click()
                expect(page.locator('.kdol-quick-count')).to_have_text('3')
                page.locator('.kdol-nav-button--service').get_by_text('VNPT Cloud', exact=True).click()
                cloud_plan = page.locator('.kdol-cloud-plan').first
                if cloud_plan.count():
                    cloud_plan.click()
                    page.locator('.kdol-cloud-table .kdol-quick-add').first.click()
                else:
                    cloud_name = page.locator('.kdol-cloud-quote .kdol-quick-name')
                    cloud_name.click()
                    cloud_name.locator('xpath=..').get_by_role('button', name='Thêm', exact=False).click()
                expect(page.locator('.kdol-quick-count')).to_have_text('4')
                page.locator('.kdol-quick-header-trigger').click()
                dialog.get_by_role('button', name='Xem trước').click()
                expect(dialog.locator('.kdol-quick-page')).to_contain_text('VNPT Cloud')
                dialog.get_by_role('button', name='Đóng xem trước bảng giá').click()
                page.locator('.kdol-nav-button--service').get_by_text('eContract', exact=True).click()
                econtract_name = page.locator('.kdol-service-view .kdol-quick-inline .kdol-quick-name').first
                econtract_name.click()
                econtract_name.locator('xpath=..').get_by_role('button', name='Thêm', exact=False).click()
                expect(page.locator('.kdol-quick-count')).to_have_text('5')
                service_add = page.locator('.kdol-quick-nav-add')
                expect(service_add).to_be_visible()
                service_add.click()
                expect(service_add).to_have_text('✓')
                assert int(page.locator('.kdol-quick-count').inner_text()) > 5
                assert not errors, errors
                context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    verify()
