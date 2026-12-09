"""Verify the direct /tracuufiber route on desktop and mobile without a backend."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import re
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / '.tmp' / 'fiber-library-qa'


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # Vercel serves the directory page without redirecting to a trailing slash.
        if self.path.split('?', 1)[0] == '/tracuufiber':
            self.path = '/tracuufiber/index.html'
        super().do_GET()

    def log_message(self, *_):
        pass


def verify():
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_address[1]}'
    checks = []
    try:
        with sync_playwright() as playwright:
            installed = Path.home() / 'AppData/Local/ms-playwright/chromium-1161/chrome-win/chrome.exe'
            browser = playwright.chromium.launch(headless=True, executable_path=str(installed) if installed.exists() else None)
            for device, options in [('desktop', {'viewport': {'width': 1366, 'height': 900}}), ('mobile', playwright.devices['iPhone 13'])]:
                context = browser.new_context(**options)
                page = context.new_page()
                errors = []
                requests = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('request', lambda request: requests.append(request.url))
                response = page.goto(origin + '/tracuufiber', wait_until='networkidle')
                assert response.status == 200
                assert page.url == origin + '/tracuufiber'
                expect(page.get_by_role('heading', name='Tra cứu thông tin gói Fiber')).to_be_visible()
                query = page.get_by_role('searchbox', name='Tên gói')
                rows = page.locator('#fiber-rows tr')
                expect(rows).to_have_count(50)
                expect(page.locator('#fiber-empty')).to_be_hidden()
                expect(page.locator('#fiber-groups button[aria-pressed="true"]')).to_contain_text('Tất cả')
                assert page.locator('#fiber-groups button').count() == 9
                page.locator('#fiber-more').click()
                expect(rows).to_have_count(100)
                page.locator('#fiber-groups button[data-group="eco"]').click()
                expect(rows).to_have_count(50)
                assert all(text == 'FiberEco' for text in rows.locator('.kdol-fiber-tag:first-child').all_text_contents())
                expect(page.locator('#fiber-groups button[data-group="eco"]')).to_be_focused()
                page.locator('#fiber-groups button[data-group="home"]').focus()
                page.locator('#fiber-groups button[data-group="home"]').press('Enter')
                expect(page.locator('#fiber-groups button[data-group="home"]')).to_have_attribute('aria-pressed', 'true')
                page.locator('#fiber-service').select_option('familysafe')
                expect(rows).to_have_count(3)
                assert all('FamilySafe' in text for text in rows.all_text_contents())
                page.locator('#fiber-groups button[data-group="xtra"]').click()
                expect(page.locator('#fiber-empty')).to_be_visible()
                page.get_by_role('button', name='Xóa tìm kiếm').click()
                expect(rows).to_have_count(50)
                expect(page.locator('#fiber-ip')).to_have_value('')
                expect(page.locator('#fiber-service')).to_have_value('')
                expect(page.locator('#fiber-groups button[aria-pressed="true"]')).to_contain_text('Tất cả')
                page.screenshot(path=str(ARTIFACTS / f'{device}-default-groups.png'))
                query.fill('FiberXtra2')
                assert rows.count() > 1
                page.locator('#fiber-groups button[data-group="xtra"]').click()
                page.locator('#fiber-ip').select_option('static')
                page.locator('#fiber-service').select_option('mytv')
                assert rows.count() > 0
                assert all('IP tĩnh' in text for text in rows.locator('[data-label="Loại IP"]').all_text_contents())
                assert all('MyTV' in text for text in rows.locator('.kdol-fiber-tags').all_text_contents())
                expected_count = rows.count()
                expect(page.locator('#fiber-groups button[data-group="xtra"]')).to_have_text(f'FiberXtra ({expected_count})')
                page.get_by_role('button', name='Xóa tìm kiếm').click()
                expect(query).to_be_focused()
                expect(query).to_have_value('')
                query.fill('home1')
                expect(rows.first).to_contain_text(re.compile('home 1', re.IGNORECASE))
                query.fill('Home 1_FS_2026')
                expect(rows).to_have_count(1)
                expect(rows.first).to_contain_text('Chưa có thông tin')
                expect(rows.first).to_contain_text('1.000')
                query.fill('fiber')
                expect(rows).to_have_count(50)
                page.locator('#fiber-more').click()
                expect(rows).to_have_count(100)
                query.fill('FiberXtra2')
                assert rows.count() < 50
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
                page.screenshot(path=str(ARTIFACTS / f'{device}-lookup.png'), full_page=True)
                query.fill('khong-co-goi-nay-xyz')
                expect(page.locator('#fiber-empty')).to_contain_text('Không tìm thấy')
                expect(page.locator('#fiber-table')).to_be_hidden()
                page.reload(wait_until='networkidle')
                expect(rows).to_have_count(50)
                expect(page.locator('#fiber-empty')).to_be_hidden()
                for route in ['/tracuufiber/', '/tracuufiber/index.html']:
                    page.goto(origin + route, wait_until='networkidle')
                    expect(rows).to_have_count(50)
                    expect(page.locator('#fiber-error')).to_be_hidden()
                assert all(url.startswith(origin) for url in requests), requests
                assert not errors, errors
                checks.append({'device': device, 'direct_route': 'passed', 'initial_list': 'passed', 'groups_and_combined_filters': 'passed', 'search_and_filter': 'passed', 'pagination': 'passed', 'no_external_requests': True})
                context.close()
            context = browser.new_context()
            context.route('**/tracuufiber/data.json*', lambda route: route.fulfill(status=503, body='unavailable'))
            page = context.new_page()
            page.goto(origin + '/tracuufiber')
            expect(page.locator('#fiber-error')).to_be_visible()
            page.locator('#fiber-query').fill('home1')
            context.unroute('**/tracuufiber/data.json*')
            page.get_by_role('button', name='Thử lại').click()
            expect(page.locator('#fiber-error')).to_be_hidden()
            expect(page.locator('#fiber-rows tr').first).to_contain_text(re.compile('home 1', re.IGNORECASE))
            checks.append({'retry_after_load_error': 'passed'})
            context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print(json.dumps(checks))


if __name__ == '__main__':
    verify()
