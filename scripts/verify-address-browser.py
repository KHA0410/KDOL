"""Focused desktop/mobile QA for public address lookup and copying."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / ".tmp" / "address-qa"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def verify():
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_address[1]}"
    results = []
    try:
        with sync_playwright() as playwright:
            installed = Path.home() / "AppData/Local/ms-playwright/chromium-1161/chrome-win/chrome.exe"
            browser = playwright.chromium.launch(headless=True, executable_path=str(installed) if installed.exists() else None)
            for name, device in [("desktop", {"viewport": {"width": 1366, "height": 900}}), ("mobile", playwright.devices["iPhone 13"])]:
                context = browser.new_context(**device)
                context.route("**/rest/v1/**", lambda route: route.fulfill(status=200, content_type="application/json", body="[]"))
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                # Exercise success and rejection without touching the OS clipboard.
                page.add_init_script("""Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
                    writeText: async text => { if (window.rejectAddressCopy) throw new Error('denied'); window.addressCopiedText = text; }
                } });""")
                page.goto(origin + "/index.html", wait_until="domcontentloaded")
                page.get_by_role("button", name="Tra cứu địa chỉ trước và sau sáp nhập").click()
                dialog = page.locator("#address-dialog")
                query = page.locator("#address-query")
                expect(query).to_be_focused()
                query.fill("phuong hoa hung")
                cards = dialog.locator(".kdol-address-card")
                expect(cards).to_have_count(1)
                expect(cards.first).to_contain_text("Phường Hoà Hưng")
                expect(dialog.locator(".kdol-address-source, .kdol-address-codes, .kdol-address-street-id")).to_have_count(0)
                for token in ["PHO_ID", "PHUONG_ID", "ID NEO", "Mã phường", "HCM089"]:
                    assert token not in dialog.inner_text()
                public_data = page.request.get(origin + "/address-data.js").text()
                for field in ['"sourceCodes"', '"streetId"', '"wardId"', '"ma_phuong"', '"phuong_id"', '"phuong_id_neo"', '"tinh_id"']:
                    assert field not in public_data, field
                cards.first.get_by_role("button", name="Sao chép địa chỉ Phường Hoà Hưng").click()
                expect(dialog.get_by_role("status").filter(has_text="Đã sao chép địa chỉ")).to_be_visible()
                copied = page.evaluate("window.addressCopiedText")
                assert copied == "Phường Hoà Hưng, Tp Hồ Chí Minh"
                page.evaluate("window.rejectAddressCopy = true")
                cards.first.get_by_role("button", name="Sao chép địa chỉ Phường Hoà Hưng").click()
                expect(dialog.get_by_role("status").filter(has_text="Không sao chép được")).to_be_visible()
                page.evaluate("window.rejectAddressCopy = false")
                query.fill("p14 q10 tphcm")
                expect(cards).to_have_count(2)
                query.fill("HCM999")
                expect(dialog.get_by_text("Không tìm thấy trong dữ liệu hiện có.", exact=False)).to_be_visible()
                query.fill("cao thang noi dai")
                expect(cards).to_have_count(1)
                expect(cards.first).to_contain_text("Phường Hoà Hưng")
                streets = dialog.locator(".kdol-address-street")
                expect(streets).to_have_count(1)
                expect(streets.first).to_contain_text("số chẵn: 198 đến 480")
                expect(streets.first).to_contain_text("số lẻ: 171 đến 199")
                streets.first.get_by_role("button", name="Sao chép đường Đường Cao Thắng Nối Dài").click()
                expect(dialog.get_by_role("status").filter(has_text="Đã sao chép Đường Cao Thắng Nối Dài")).to_be_visible()
                street_copied = page.evaluate("window.addressCopiedText")
                assert "PHO_ID" not in street_copied and "PHUONG_ID" not in street_copied and "Ghi chú: số chẵn: 198 đến 480" in street_copied
                assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                assert streets.first.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                page.screenshot(path=str(ARTIFACTS / f"{name}-street-lookup.png"))
                query.fill("duong ba cu")
                expect(cards).to_have_count(1)
                expect(cards.first).to_contain_text("Phường Vũng Tàu")
                assert dialog.locator(".kdol-address-street").count() > 1
                offices = dialog.locator(".kdol-address-office")
                expect(offices).to_have_count(1)
                expect(offices.first).to_contain_text("Trung tâm Vũng Tàu")
                expect(offices.first).to_contain_text("198 Xô Viết Nghệ Tĩnh")
                query.fill("80 nguyen du")
                expect(cards).to_have_count(1)
                expect(cards.first).to_contain_text("Phường Sài Gòn")
                expect(offices).to_have_count(2)
                expect(cards.first).to_contain_text("Kết quả khớp địa chỉ điểm giao dịch")
                directions = offices.first.get_by_role("link", name="Chỉ đường đến Điểm giao dịch Nguyễn Du (mở Google Maps)")
                expect(directions).to_have_attribute("href", "https://maps.app.goo.gl/XZxWVLuhkmjfZxZd7")
                expect(directions).to_have_attribute("target", "_blank")
                offices.first.get_by_role("button", name="Sao chép thông tin Điểm giao dịch Nguyễn Du").click()
                expect(dialog.get_by_role("status").filter(has_text="Đã sao chép thông tin")).to_be_visible()
                assert "80 Nguyễn Du, Phường Sài Gòn" in page.evaluate("window.addressCopiedText")
                assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                assert offices.first.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                page.screenshot(path=str(ARTIFACTS / f"{name}-same-ward-offices.png"))
                query.fill("phuong hoa hung")
                expect(cards.first).to_contain_text("Chưa có điểm giao dịch trong phường/xã này")
                expect(offices).to_have_count(0)
                query.fill("Block Iris")
                expect(cards).to_have_count(1)
                expect(dialog.locator(".kdol-address-street").first).to_contain_text("Khu/chung cư")
                query.fill("hoan kiem ha noi")
                expect(cards.first).to_contain_text("Phường Hoàn Kiếm")
                expect(dialog.locator(".kdol-address-source")).to_have_count(0)
                query.fill("phuong hoa hung")
                expect(cards).to_have_count(1)
                assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                assert cards.first.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                page.screenshot(path=str(ARTIFACTS / f"{name}-public-address.png"))
                dialog.get_by_role("button", name="Đóng tra cứu địa chỉ").click()
                expect(page.get_by_role("button", name="Tra cứu địa chỉ trước và sau sáp nhập")).to_be_focused()
                assert not errors, errors
                results.append({"device": name, "lookup": "passed", "internal_ids_absent": True, "street_lookup_and_copy": "passed", "same_ward_offices": "passed", "copy_success_and_failure": "passed", "overflow": False})
                context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print(json.dumps(results))


if __name__ == "__main__":
    verify()
