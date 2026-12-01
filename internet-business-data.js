/* Giá Internet doanh nghiệp từ Excel và ảnh cập nhật người dùng cung cấp. Tất cả giá chưa VAT.
 * Giữ các giá kỳ riêng và số lẻ từ nguồn, chỉ làm tròn tổng sau VAT.
 */
window.KDOL_INTERNET_BUSINESS = {
    "source": "VNPT internet doanh nghiệp.xlsx",
    "setupPrice": 272727,
    "schemes": [
        {
            "id": "retail",
            "label": "Hiện hành"
        },
        {
            "id": "delegated",
            "label": "Phân cấp"
        },
        {
            "id": "health",
            "label": "Y tế / GD / Sở BN"
        },
        {
            "id": "mtl",
            "label": "DN MTL"
        }
    ],
    "periods": [
        {
            "id": "monthly",
            "label": "1 tháng"
        },
        {
            "id": "half",
            "label": "6/7 tháng"
        },
        {
            "id": "annual",
            "label": "12–14 tháng"
        }
    ],
    "families": [
        {
            "id": "eco",
            "label": "FiberEco",
            "namePattern": "^FiberEco"
        },
        {
            "id": "wifi",
            "label": "FiberWifi",
            "namePattern": "^FiberWifi"
        },
        {
            "id": "pro",
            "label": "Fiber Pro",
            "sourceFamily": "wifi",
            "namePattern": "^Fiber\\s*Pro$"
        },
        {
            "id": "s",
            "label": "FiberS",
            "sourceFamily": "wifi",
            "namePattern": "^FiberS\\d+$"
        },
        {
            "id": "xtra",
            "label": "FiberXtra",
            "namePattern": "^FiberXtra"
        },
        {
            "id": "on",
            "label": "FiberOn"
        },
        {
            "id": "fiber",
            "label": "Fiber",
            "sourceFamily": "eco",
            "namePattern": "^Fiber\\d+$"
        },
        {
            "id": "vip",
            "label": "FiberVip",
            "sourceFamily": "eco",
            "namePattern": "^FiberVip"
        },
        {
            "id": "multi",
            "label": "FiberM · Nhiều phiên đồng thời"
        },
        {
            "id": "iot",
            "label": "FiberIoT",
            "sourceFamily": "xtra",
            "namePattern": "^FiberIoT"
        }
    ],
    "ipPlans": [
        {
            "id": "4",
            "name": "01 địa chỉ IP tĩnh.",
            "retail": 200000.0,
            "delegated": 160000.0
        },
        {
            "id": "5",
            "name": "01 block 08 địa chỉ IP tĩnh",
            "retail": 500000.0,
            "delegated": 400000.0
        },
        {
            "id": "6",
            "name": "01 block 16 địa chỉ IP tĩnh",
            "retail": 1000000.0,
            "delegated": 800000.0
        },
        {
            "id": "7",
            "name": "1 block 32 địa chỉ IP tĩnh",
            "retail": 2000000.0,
            "delegated": 1600000.0
        }
    ],
    "plans": [
        {"id": "business-5", "sourceRow": 5, "name": "FiberIoT1", "family": "xtra", "latestSpeed": "100", "domesticMbps": 100.0, "internationalMbps": 3.0, "originalInternationalMbps": 3.0, "internationalKind": "Giới hạn", "ipv4": "IP động", "ipv6": "IP động", "prices": {"retail": {"monthly": 163636.36363636362, "half": 981818.1818181816, "annual": 1963636.3636363633}, "delegated": {"monthly": 122727.2727272727, "half": 736363.6363636362, "annual": 1472727.2727272725}, "health": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": true, "statusNote": "Đã dừng từ 15/08"},
        {"id": "business-6", "sourceRow": 6, "name": "FiberIoT2", "family": "xtra", "latestSpeed": "200", "domesticMbps": 200.0, "internationalMbps": 3.0, "originalInternationalMbps": 3.0, "internationalKind": "Giới hạn", "ipv4": "IP động", "ipv6": "IP động", "prices": {"retail": {"monthly": 200000.0, "half": 1200000.0, "annual": 2400000.0}, "delegated": {"monthly": 150000.0, "half": 900000.0, "annual": 1800000.0}, "health": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": true, "statusNote": "Đã dừng từ 15/08"},
        {"id": "business-7", "sourceRow": 7, "name": "FiberXtra1", "family": "xtra", "latestSpeed": "300", "domesticMbps": 300.0, "internationalMbps": 15.0, "originalInternationalMbps": 15.0, "internationalKind": "Giới hạn", "ipv4": "IP động", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 260000.0, "half": 1560000.0, "annual": 3120000.0}, "delegated": {"monthly": 195000.0, "half": 1170000.0, "annual": 2340000.0}, "health": {"monthly": 181818.1818181818, "half": 1090909.0909090908, "annual": 2181818.1818181816}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": true, "statusNote": "Đã dừng từ 15/08"},
        {"id": "business-xtra-1-5", "sourceRow": null, "sourceUpdate": "Ảnh FiberXtra1.5/FiberXtra2 người dùng cung cấp ngày 01/12/2026", "name": "FiberXtra1.5", "family": "xtra", "latestSpeed": "400", "domesticMbps": 400.0, "internationalMbps": null, "originalInternationalMbps": null, "internationalKind": "", "ipv4": "IP động", "ipv6": "01 subnet/56 LAN tĩnh", "technology": "XGSPON", "currentPriceOnly": true, "prices": {"retail": {"monthly": 318181.8181818182, "half": 1909090.909090909, "annual": 3818181.818181818}}, "termLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "12/13/14 tháng"}, "discontinued": false},
        {"id": "business-8", "sourceRow": 8, "name": "FiberXtra2", "family": "xtra", "latestSpeed": "500", "domesticMbps": 500.0, "internationalMbps": 20.0, "originalInternationalMbps": 20.0, "internationalKind": "Giới hạn", "ipv4": "01 Wan tĩnh", "ipv6": "01 subnet/56 LAN tĩnh", "technology": "XGSPON", "prices": {"retail": {"monthly": 500000.0, "half": 3000000.0, "annual": 6000000.0}, "delegated": {"monthly": 375000.0, "half": 2250000.0, "annual": 4500000.0}, "health": {"monthly": 250000.0, "half": 1500000.0, "annual": 3000000.0}}, "termLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "12/13/14 tháng"}, "discontinued": false},
        {"id": "business-9", "sourceRow": 9, "name": "FiberXtra3", "family": "xtra", "latestSpeed": "600", "domesticMbps": 600.0, "internationalMbps": 24.0, "originalInternationalMbps": 24.0, "internationalKind": "Giới hạn", "ipv4": "01 Wan tĩnh", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 1600000.0, "half": 9600000.0, "annual": 19200000.0}, "delegated": {"monthly": 1200000.0, "half": 7200000.0, "annual": 14400000.0}, "health": {"monthly": 800000.0, "half": 4800000.0, "annual": 9600000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false},
        {"id": "business-10", "sourceRow": 10, "name": "FiberXtra4", "family": "xtra", "latestSpeed": "800", "domesticMbps": 800.0, "internationalMbps": 30.0, "originalInternationalMbps": 30.0, "internationalKind": "Giới hạn", "ipv4": "01 Wan tĩnh + 1 Block 08 IPv4 Lan", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 5000000.0, "half": 30000000.0, "annual": 60000000.0}, "delegated": {"monthly": 3750000.0, "half": 22500000.0, "annual": 45000000.0}, "health": {"monthly": 2500000.0, "half": 15000000.0, "annual": 30000000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false},
        {"id": "business-11", "sourceRow": 11, "name": "FiberXtra5", "family": "xtra", "latestSpeed": "1000", "domesticMbps": 1000.0, "internationalMbps": 35.0, "originalInternationalMbps": 35.0, "internationalKind": "Giới hạn", "ipv4": "01 Wan tĩnh + 1 Block 08 IPv4 Lan", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 8000000.0, "half": 48000000.0, "annual": 96000000.0}, "delegated": {"monthly": 6000000.0, "half": 36000000.0, "annual": 72000000.0}, "health": {"monthly": 4000000.0, "half": 24000000.0, "annual": 48000000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false},
        {"id": "business-12", "sourceRow": 12, "name": "FiberXtra6", "family": "xtra", "latestSpeed": "2000", "domesticMbps": 2000.0, "internationalMbps": 50.0, "originalInternationalMbps": 50.0, "internationalKind": "Giới hạn", "ipv4": "01 Wan tĩnh + 1 Block 08 IPv4 Lan", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 15000000.0, "half": 90000000.0, "annual": 180000000.0}, "delegated": {"monthly": 11250000.0, "half": 67500000.0, "annual": 135000000.0}, "health": {"monthly": 7500000.0, "half": 45000000.0, "annual": 90000000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false},
        {"id": "business-17", "sourceRow": 17, "name": "FiberEco1", "family": "eco", "latestSpeed": "150/3", "domesticMbps": 150.0, "internationalMbps": 3.0, "originalInternationalMbps": 3.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 320000.0, "half": 1920000.0, "annual": 3840000.0}, "delegated": {"monthly": 256000.0, "half": 1536000.0, "annual": 3072000.0}, "health": {"monthly": null, "half": null, "annual": null}, "mtl": {"monthly": 224000.0, "half": 1344000.0, "annual": 2688000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "Không", "backupFiber": "Không", "policyNote": "", "currentPriceOnly": true},
        {"id": "business-18", "sourceRow": 18, "name": "FiberEco2", "family": "eco", "latestSpeed": "250/4", "domesticMbps": 250.0, "internationalMbps": 4.0, "originalInternationalMbps": 4.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 380000.0, "half": 2280000.0, "annual": 4560000.0}, "delegated": {"monthly": 350000.0, "half": 2100000.0, "annual": 4200000.0}, "health": {"monthly": null, "half": null, "annual": null}, "mtl": {"monthly": 266000.0, "half": 1596000.0, "annual": 3192000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "Không", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-19", "sourceRow": 19, "name": "FiberEco3", "family": "eco", "latestSpeed": "300/6", "domesticMbps": 300.0, "internationalMbps": 6.0, "originalInternationalMbps": 6.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 780000.0, "half": 4680000.0, "annual": 9360000.0}, "delegated": {"monthly": 624000.0, "half": 3744000.0, "annual": 7488000.0}, "health": {"monthly": 390000.0, "half": 2340000.0, "annual": 4680000.0}, "mtl": {"monthly": 546000.0, "half": 3276000.0, "annual": 6552000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "Không", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-20", "sourceRow": 20, "name": "FiberEco4", "family": "eco", "latestSpeed": "400/8", "domesticMbps": 400.0, "internationalMbps": 8.0, "originalInternationalMbps": 7.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh", "ipv6": "", "prices": {"retail": {"monthly": 1000000.0, "half": 6000000.0, "annual": 12000000.0}, "delegated": {"monthly": 800000.0, "half": 4800000.0, "annual": 9600000.0}, "health": {"monthly": 500000.0, "half": 3000000.0, "annual": 6000000.0}, "mtl": {"monthly": 700000.0, "half": 4200000.0, "annual": 8400000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "Không", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-21", "sourceRow": 21, "name": "Fiber4", "family": "eco", "latestSpeed": "400/12", "domesticMbps": 400.0, "internationalMbps": 12.0, "originalInternationalMbps": 10.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh", "ipv6": "01 subnet/56 Lan Tĩnh", "prices": {"retail": {"monthly": 2000000.0, "half": 12000000.0, "annual": 24000000.0}, "delegated": {"monthly": 1600000.0, "half": 9600000.0, "annual": 19200000.0}, "health": {"monthly": 1000000.0, "half": 6000000.0, "annual": 12000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "20 GB", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-22", "sourceRow": 22, "name": "FiberEco5", "family": "eco", "latestSpeed": "500/16", "domesticMbps": 500.0, "internationalMbps": 16.0, "originalInternationalMbps": 12.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh", "ipv6": "01 subnet/56 Lan Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 3200000.0, "half": 19200000.0, "annual": 38400000.0}, "delegated": {"monthly": 2240000.0, "half": 13440000.0, "annual": 26880000.0}, "health": {"monthly": 1600000.0, "half": 9600000.0, "annual": 19200000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "20 GB", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-23", "sourceRow": 23, "name": "Fiber5", "family": "eco", "latestSpeed": "500/24", "domesticMbps": 500.0, "internationalMbps": 24.0, "originalInternationalMbps": 18.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet/56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 5000000.0, "half": 30000000.0, "annual": 60000000.0}, "delegated": {"monthly": 3500000.0, "half": 21000000.0, "annual": 42000000.0}, "health": {"monthly": 2500000.0, "half": 15000000.0, "annual": 30000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "30 GB", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-24", "sourceRow": 24, "name": "Fiber6", "family": "eco", "latestSpeed": "600/32", "domesticMbps": 600.0, "internationalMbps": 32.0, "originalInternationalMbps": 32.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet /56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 9000000.0, "half": 54000000.0, "annual": 108000000.0}, "delegated": {"monthly": 6300000.0, "half": 37800000.0, "annual": 75600000.0}, "health": {"monthly": 4500000.0, "half": 27000000.0, "annual": 54000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "30GB", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-25", "sourceRow": 25, "name": "FiberVip6", "family": "eco", "latestSpeed": "600/45", "domesticMbps": 600.0, "internationalMbps": 45.0, "originalInternationalMbps": 45.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet /56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 12000000.0, "half": 72000000.0, "annual": 144000000.0}, "delegated": {"monthly": 8400000.0, "half": 50400000.0, "annual": 100800000.0}, "health": {"monthly": 6000000.0, "half": 36000000.0, "annual": 72000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "", "backupFiber": "FiberXtra1", "policyNote": ""},
        {"id": "business-26", "sourceRow": 26, "name": "Fiber7", "family": "eco", "latestSpeed": "800", "domesticMbps": 800.0, "internationalMbps": 55.0, "originalInternationalMbps": 55.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet/56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 16000000.0, "half": 96000000.0, "annual": 192000000.0}, "delegated": {"monthly": 11200000.0, "half": 67200000.0, "annual": 134400000.0}, "health": {"monthly": 8000000.0, "half": 48000000.0, "annual": 96000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "50 GB", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-27", "sourceRow": 27, "name": "FiberVip7", "family": "eco", "latestSpeed": "800", "domesticMbps": 800.0, "internationalMbps": 65.0, "originalInternationalMbps": 65.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet/56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 20000000.0, "half": 120000000.0, "annual": 240000000.0}, "delegated": {"monthly": 14000000.0, "half": 84000000.0, "annual": 168000000.0}, "health": {"monthly": 10000000.0, "half": 60000000.0, "annual": 120000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "", "backupFiber": "FiberXtra1", "policyNote": ""},
        {"id": "business-28", "sourceRow": 28, "name": "Fiber8", "family": "eco", "latestSpeed": "1000", "domesticMbps": 1000.0, "internationalMbps": 80.0, "originalInternationalMbps": 80.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet/56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 25000000.0, "half": 150000000.0, "annual": 300000000.0}, "delegated": {"monthly": 17500000.0, "half": 105000000.0, "annual": 210000000.0}, "health": {"monthly": 12500000.0, "half": 75000000.0, "annual": 150000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "50GB", "backupFiber": "Không", "policyNote": ""},
        {"id": "business-29", "sourceRow": 29, "name": "FiberVip8", "family": "eco", "latestSpeed": "1000", "domesticMbps": 1000.0, "internationalMbps": 100.0, "originalInternationalMbps": 100.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet/56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 30000000.0, "half": 180000000.0, "annual": 360000000.0}, "delegated": {"monthly": 21000000.0, "half": 126000000.0, "annual": 252000000.0}, "health": {"monthly": 15000000.0, "half": 90000000.0, "annual": 180000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "", "backupFiber": "Fiberxtra2", "policyNote": ""},
        {"id": "business-30", "sourceRow": 30, "name": "FiberVip9", "family": "eco", "latestSpeed": "2500", "domesticMbps": 2500.0, "internationalMbps": 200.0, "originalInternationalMbps": 200.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh +01 Block 08 Lan Tĩnh", "ipv6": "01 subnet /56 Ipv6 Lan Tĩnh", "prices": {"retail": {"monthly": 55000000.0, "half": 330000000.0, "annual": 660000000.0}, "delegated": {"monthly": 38500000.0, "half": 231000000.0, "annual": 462000000.0}, "health": {"monthly": 27500000.0, "half": 165000000.0, "annual": 330000000.0}, "mtl": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "backupMobile": "", "backupFiber": "FiberXtra2", "policyNote": ""},
        {"id": "business-36", "sourceRow": 36, "name": "FiberS1", "family": "wifi", "latestSpeed": "500/2", "domesticMbps": 500.0, "internationalMbps": 2.0, "originalInternationalMbps": 2.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 380000.0, "half": 2280000.0, "annual": 4560000.0}, "delegated": {"monthly": 323000.0, "half": 1938000.0, "annual": 3876000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "mesh": "Không", "retailTermLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "13/14 tháng"}},
        {"id": "business-37", "sourceRow": 37, "name": "FiberS2", "family": "wifi", "latestSpeed": "800/6", "domesticMbps": 800.0, "internationalMbps": 6.0, "originalInternationalMbps": 5.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 600000.0, "half": 3600000.0, "annual": 7200000.0}, "delegated": {"monthly": 510000.0, "half": 3060000.0, "annual": 6120000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "mesh": "Không", "retailTermLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "13/14 tháng"}},
        {"id": "business-38", "sourceRow": 38, "name": "FiberS3", "family": "wifi", "latestSpeed": "1000", "domesticMbps": 1000.0, "internationalMbps": 12.0, "originalInternationalMbps": 12.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 740000.0, "half": 4440000.0, "annual": 8880000.0}, "delegated": {"monthly": 629000.0, "half": 3774000.0, "annual": 7548000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "mesh": "Không", "retailTermLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "13/14 tháng"}},
        {"id": "business-39", "sourceRow": 39, "name": "FiberWifi1", "family": "wifi", "latestSpeed": "400", "domesticMbps": 400.0, "internationalMbps": 2.0, "originalInternationalMbps": 2.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 430000.0, "half": 2580000.0, "annual": 5160000.0}, "delegated": {"monthly": 365500.0, "half": 2193000.0, "annual": 4386000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "mesh": "01 thiết bị Mesh 6", "retailTermLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "13/14 tháng"}},
        {"id": "business-40", "sourceRow": 40, "name": "FiberWifi2", "family": "wifi", "latestSpeed": "800", "domesticMbps": 800.0, "internationalMbps": 5.0, "originalInternationalMbps": 5.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 680000.0, "half": 4080000.0, "annual": 8160000.0}, "delegated": {"monthly": 578000.0, "half": 3468000.0, "annual": 6936000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "mesh": "02 thiết bị Mesh 6", "retailTermLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "13/14 tháng"}},
        {"id": "business-41", "sourceRow": 41, "name": "FiberWifi3", "family": "wifi", "latestSpeed": "1000", "domesticMbps": 1000.0, "internationalMbps": 12.0, "originalInternationalMbps": 12.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 820000.0, "half": 4920000.0, "annual": 9840000.0}, "delegated": {"monthly": 697000.0, "half": 4182000.0, "annual": 8364000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "mesh": "02 thiết bị Mesh 6", "retailTermLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "13/14 tháng"}},
        {"id": "business-42", "sourceRow": 42, "name": "Fiber Pro", "family": "wifi", "latestSpeed": "2500", "domesticMbps": 2500.0, "internationalMbps": 15.0, "originalInternationalMbps": 15.0, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 1318181.8181818181, "half": 7909090.909090908, "annual": 15818181.818181816}, "delegated": {"monthly": 1186363.6363636362, "half": 7118181.818181817, "annual": 14236363.636363635}}, "termLabels": {"monthly": "Không bán theo tháng", "half": "6 tháng", "annual": "13 tháng"}, "discontinued": false, "mesh": "03 thiết bị Mesh 6", "retailTermLabels": {"monthly": "Không bán theo tháng", "half": "6 tháng", "annual": "13 tháng"}, "monthlyUnavailable": true},
        {"id": "business-48", "sourceRow": 48, "name": "FiberOn1", "family": "on", "latestSpeed": "150/2", "domesticMbps": 150.0, "internationalMbps": 2.0, "originalInternationalMbps": 1.0, "internationalKind": "Cam kết", "ipv4": "Động", "ipv6": "Động", "prices": {"retail": {"monthly": 250000.0, "half": 1500000.0, "annual": 3000000.0}, "health": {"monthly": null, "half": null, "annual": null}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": true, "statusNote": "Đã dừng từ 15/08"},
        {"id": "business-49", "sourceRow": 49, "name": "FibeOn2", "family": "on", "latestSpeed": "300/5", "domesticMbps": 300.0, "internationalMbps": 5.0, "originalInternationalMbps": 5.0, "internationalKind": "Cam kết", "ipv4": "Động", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 500000.0, "half": 3000000.0, "annual": 6000000.0}, "health": {"monthly": 400000.0, "half": 2400000.0, "annual": 4800000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": true, "statusNote": "Đã dừng từ 15/08", "variantLabel": "IP động"},
        {"id": "business-50", "sourceRow": 50, "name": "FibeOn2", "family": "on", "latestSpeed": "300/5", "domesticMbps": 300.0, "internationalMbps": 5.0, "originalInternationalMbps": 5.0, "internationalKind": "Cam kết", "ipv4": "Tĩnh", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 700000.0, "half": 4200000.0, "annual": 8400000.0}, "health": {"monthly": 560000.0, "half": 3360000.0, "annual": 6720000.0}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": true, "statusNote": "Đã dừng từ 15/08", "variantLabel": "IP tĩnh"},
        {"id": "business-51", "sourceRow": 51, "name": "FiberOn3", "family": "on", "latestSpeed": "600/12", "domesticMbps": 600.0, "internationalMbps": 12.0, "originalInternationalMbps": 10.0, "internationalKind": "Cam kết", "ipv4": "01 Wan tĩnh", "ipv6": "01 subnet /56 Lan tĩnh", "prices": {"retail": {"monthly": 1727272.727272727, "half": 15000000.0, "annual": 30000000.0}, "health": {"monthly": 863636.3636363635, "half": 5181818.181818182, "annual": 10363636.363636363}}, "termLabels": {"monthly": "1 tháng", "half": "7 tháng", "annual": "14 tháng"}, "discontinued": false, "priceNote": "Giá kỳ dài hiện hành ghi riêng trong file: 15/30 triệu đồng trước VAT."},
        {"id": "business-57", "sourceRow": 57, "name": "FiberM1", "family": "multi", "latestSpeed": "80", "domesticMbps": 80.0, "internationalMbps": null, "originalInternationalMbps": null, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 390000.0, "half": 2340000.0, "annual": 4680000.0}, "delegated": {"monthly": 351000.0, "half": 2106000.0, "annual": 4212000.0}}, "termLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "12/13/14 tháng"}, "discontinued": false, "maxSessions": 5},
        {"id": "business-58", "sourceRow": 58, "name": "FiberM2", "family": "multi", "latestSpeed": "80", "domesticMbps": 80.0, "internationalMbps": null, "originalInternationalMbps": null, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 714545.4545454545, "half": 4287272.727272727, "annual": 8574545.454545453}, "delegated": {"monthly": 643090.9090909091, "half": 3858545.454545454, "annual": 7717090.909090908}}, "termLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "12/13/14 tháng"}, "discontinued": false, "maxSessions": 15},
        {"id": "business-59", "sourceRow": 59, "name": "FiberM3", "family": "multi", "latestSpeed": "60", "domesticMbps": 60.0, "internationalMbps": null, "originalInternationalMbps": null, "internationalKind": "Cam kết", "ipv4": "IP động", "ipv6": "", "prices": {"retail": {"monthly": 1169090.909090909, "half": 7014545.454545453, "annual": 14029090.909090906}, "delegated": {"monthly": 1052181.8181818181, "half": 6313090.909090908, "annual": 12626181.818181816}}, "termLabels": {"monthly": "1 tháng", "half": "6/7 tháng", "annual": "12/13/14 tháng"}, "discontinued": false, "maxSessions": 32}
    ]
};
