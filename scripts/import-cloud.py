"""Import the user-supplied 208/TB-DHKD Cloud PDF. Requires pypdf.

Usage: python scripts/import-cloud.py path/to/source.pdf
The catalog keeps ambiguous source prices unavailable instead of choosing one.
"""
import json
from pathlib import Path
import re
import sys

from pypdf import PdfReader


def build_catalog(pdf_path):
    reader = PdfReader(pdf_path)
    pages = [re.sub(r'truongthanhhuong[^\n]*', '', p.extract_text() or '') for p in reader.pages]
    assert len(pages) == 43, 'Expected the 43-page 208/TB-ĐHKD source'
    assert '208/TB-' in pages[0], 'Unexpected source document'
    standard = [[6, 3], [12, 4], [24, 6]]
    platform = [[6, 3], [12, 5], [24, 7]]
    advanced = [[6, 3], [12, 4], [24, 5]]
    products = []

    def product(id, name, group, page, columns, discounts=standard, **extra):
        item = dict(id=id, name=name, group=group, sourcePages=page, columns=columns,
                    discounts=discounts, kind='package', minMonths=1, effectiveDate='2025-10-01',
                    plans=[], addons=[], notes=[], **extra)
        products.append(item)
        return item

    def addon(id, label, unit, price, **extra):
        return dict(id=id, label=label, unit=unit, price=price, **extra)

    def rows(page, pattern, keys, expected):
        found = re.findall(pattern, re.sub(r'\s+', ' ', pages[page - 1]))
        assert len(found) == expected, (page, len(found), expected)
        return [dict(zip(keys, [int(v.replace(',', '')) if re.fullmatch(r'[\d,]+', v) else v for v in values])) for values in found]

    def finish(item, plans):
        item['plans'] = [dict(id=str(p['name']).lower().replace(' ', '-'), **p) for p in plans]
        return item

    compute_cols = [['cpu', 'vCPU'], ['ram', 'RAM (GB)'], ['storage', 'SSD (GB)'], ['ip', 'IP'], ['bandwidth', 'TN (Mbps)']]
    basic_addons = [addon('cpu', 'vCPU', 'vCPU', 65000), addon('ram', 'RAM', 'GB', 65000),
                    addon('ssd', 'SSD', 'GB', 2500),
                    addon('hdd', 'HDD · khách hàng đang dùng', 'GB', None, issue='HDD có hai đơn giá 3.000đ và 1.300đ/GB/tháng ở trang 5; cần xác nhận trước khi báo giá.'),
                    addon('backup', 'Backup', 'GB', 1100), addon('ipv4', 'IPv4', 'IP', 100000), addon('ipv6', 'IPv6', 'IP', 30000),
                    addon('domestic', 'Băng thông trong nước', 'block 10 Mbps', 86000), addon('international', 'Băng thông quốc tế', 'block 1 Mbps', 100000)]
    advanced_addons = [addon('cpu', 'vCPU', 'vCPU', 90000), addon('ram', 'RAM', 'GB', 90000), addon('ssd', 'Block Storage SSD', 'GB', 3000),
                       *[a.copy() for a in basic_addons if a['id'] in ('ipv4', 'ipv6', 'domestic', 'international')]]
    smc = product('smartcloud', 'SmartCloud cơ bản', 'compute', [4, 5, 6], compute_cols)
    finish(smc, rows(4, r'(SMC \d{2}) (\d+) (\d+) (\d+) (\d+) (\d+) ([\d,]+)', ['name', 'cpu', 'ram', 'storage', 'ip', 'bandwidth', 'price'], 14))
    smc['addons'] = basic_addons
    smc['trial'] = dict(days=7, planIds=[p['id'] for p in smc['plans'][:6]], limit='1 gói tại một thời điểm; 1 lần/khách hàng/tháng.', reclaimDays=14)
    smc['notes'] = ['Mỗi gói gồm 1 IPv4 hoặc 1 IPv6; băng thông chia sẻ; không giới hạn truyền dữ liệu.', 'Khách hàng mới chỉ cung cấp lưu trữ SSD. HDD chỉ duy trì cho khách hàng đang dùng.']
    vpc = product('vpc', 'SmartCloud VPC', 'compute', [5, 6], [*compute_cols, ['internalBandwidth', 'Nội bộ (Mbps)']])
    finish(vpc, [dict(name='VPC 01', cpu=12, ram=12, storage=300, ip=1, bandwidth=300, internalBandwidth=1000, price=3290000)])
    vpc['sourcePages'] += [17, 18]
    vpc['addons'] = [a.copy() for a in basic_addons] + [addon('lb-small', 'Load Balancer Small · 2.000 CCU', 'gói', 450000, discounts=standard), addon('lb-medium', 'Load Balancer Medium · 4.000 CCU', 'gói', 900000, discounts=standard)]
    vpc['notes'] = [*smc['notes'], 'Gồm 1 Internet Gateway, 5 Router, 5 Subnet, 10 Security Group.', 'Load Balancer chỉ bán kèm SmartCloud VPC; hỗ trợ HA, không giới hạn truyền dữ liệu (trang 17–18). Dùng thử LB tối đa 7 ngày, 1 gói, 1 lần/KH/tháng.']
    for id, name, prefix, count in [('advanced-smc', 'Advanced SmartCloud', 'ADV-SMC', 3), ('advanced-vpc', 'Advanced VPC', 'ADV- VPC', 1)]:
        item = product(id, name, 'compute', [7, 8], compute_cols)
        finish(item, rows(7, '(' + prefix + r'\d*' + r') (\d+) (\d+) (\d+) (100/10) (\d+) ([\d,]+)', ['name', 'cpu', 'ram', 'storage', 'bandwidth', 'ip', 'price'], count))
        item['addons'] = [a.copy() for a in advanced_addons]
        item['trial'] = dict(days=7, limit='1 gói tại một thời điểm; 1 lần/khách hàng/tháng.', reclaimDays=14)
        item['notes'] = ['Gồm 1 IPv4 hoặc 1 IPv6; băng thông chia sẻ TN/QT 100/10 Mbps; không giới hạn truyền dữ liệu.']
        item['columns'] = [['cpu', 'vCPU'], ['ram', 'RAM (GB)'], ['storage', 'SSD (GB)'], ['ip', 'IP'], ['bandwidth', 'TN/QT (Mbps)']]

    storage_specs = [
        ('backup', 'Cloud Backup', [9, 10], 100, [1000, 5000, 10000, None], [2200, 2100, 2000, 1900], 100, standard, '2025-10-01'),
        ('object', 'Object Storage', [11, 12], 50, [1000, 5000, 10000, None], [900, 850, 800, 750], 50, standard, '2025-10-01'),
        ('advanced-object', 'Advanced Object Storage', [13, 14], 50, [1000, 5000, 10000, None], [3000, 2800, 2600, 2400], 50, advanced, '2025-10-01'),
        ('file', 'File Storage', [15, 16], 50, [1000, 5000, 10000, None], [1500, 1390, 1290, 1090], 100, standard, '2025-10-01'),
        ('box', 'Cloud Box', [42, 43], 50, [250, 500, 1000, None], [460, 435, 415, 390], 10, [[12, 4], [24, 6]], '2026-01-01')]
    for id, name, page, step, upper, prices, trial_gb, discounts, effective in storage_specs:
        item = product(id, name, 'storage', page, [], discounts)
        item.update(kind='tiered', step=step, minQuantity=step, effectiveDate=effective, minMonths=6 if id == 'box' else 1)
        lower = step
        item['tiers'] = []
        for i, (maximum, price) in enumerate(zip(upper, prices)):
            item['tiers'].append(dict(id=f'{id}-{i+1}', name=f'{name} {i+1}', min=lower, max=maximum, price=price))
            if maximum is not None:
                lower = maximum + step
        if id == 'box':
            item['tiers'][-1]['min'] = 1000
            item['ambiguousQuantities'] = [1000]
            item['issue'] = 'Tại 1.000 GB, tài liệu ghi cả bậc 415đ và 390đ/GB/tháng (trang 42). Cần xác nhận đơn giá trước khi báo giá.'
        if id == 'file':
            item['minContractMonths'] = 6
            item['notes'] = ['Hợp đồng tối thiểu 6 tháng; có thể thanh toán theo tháng.', 'Tạm ngừng không tính phí tối đa 7 ngày.']
        else:
            item['notes'] = ['Đơn giá theo tổng dung lượng thuộc bậc giá, không cộng lũy tiến từng bậc.']
        item['trial'] = dict(days=14 if id == 'box' else 7, gb=trial_gb, limit='1 lần/khách hàng.' if id == 'box' else '1 lần/khách hàng/tháng.', reclaimDays=7 if id == 'box' else 14)

    gpu = product('gpu', 'Cloud GPU', 'gpu', [19, 20], [*compute_cols[:3], ['gpu', 'GPU NVIDIA'], *compute_cols[3:]])
    finish(gpu, rows(19, r'Gói (A\d+_GPU\d+) (\d+) (\d+) (\d+) (1 card A\d+) (\d+) (\d+) ([\d,]+)', ['name', 'cpu', 'ram', 'storage', 'gpu', 'bandwidth', 'ip', 'price'], 2))
    gpu['addons'] = [addon('cpu', 'vCPU', 'vCPU', 65000), addon('ram', 'RAM', 'GB', 65000), addon('ssd', 'SSD', 'GB', 2500), addon('a30', 'GPU NVIDIA A30 24GB', 'card', 7300000), addon('a100', 'GPU NVIDIA A100 80GB', 'card', 21000000)]
    gpu['notes'] = ['Không áp dụng dùng thử.']
    gpu['trialDisabled'] = True

    for id, name, page, prefix, count, discounts, volume in [
        ('k8s', 'Kubernetes', 21, 'k8s', 11, platform, 'Root Volume'),
        ('advanced-k8s', 'Advanced Kubernetes', 23, 'adv', 5, advanced, 'Data Volume')]:
        item = product(id, name, 'kubernetes', [page, page+1], [['cpu', 'vCPU'], ['ram', 'RAM (GB)'], ['storage', volume+' (GB)'], ['bandwidth', 'TN (Mbps)']], discounts)
        if id == 'k8s':
            finish(item, rows(page, '('+prefix+r'\.[\w.]+) (\d+) (\d+) (\d+) (\d+) (\d+) ([\d,]+)', ['name', 'cpu', 'ram', 'storage', 'ip', 'bandwidth', 'price'], count))
            item['columns'].insert(3, ['ip', 'IP'])
        else:
            finish(item, rows(page, '('+prefix+r'\.[\w.]+) (\d+) (\d+) (\d+) (\d+) ([\d,]+)', ['name', 'cpu', 'ram', 'storage', 'bandwidth', 'price'], count))
        item['addons'] = [addon('cpu', 'vCPU', 'vCPU', 85000 if id == 'k8s' else 123000), addon('ram', 'RAM', 'GB', 85000 if id == 'k8s' else 123000), addon('volume', volume, 'GB', 2500 if id == 'k8s' else 3000)]
        item['trial'] = dict(days=7, planIds=[prefix+'.ci.large'], limit='1 gói tại một thời điểm; 1 lần/khách hàng/tháng.', reclaimDays=5)
    ecr = product('ecr', 'Container Registry', 'kubernetes', [25, 26], [], platform)
    ecr.update(kind='unit', price=2500, minQuantity=0)
    ecr['trial'] = dict(days=7, gb=5, limit='1 gói tại một thời điểm; 1 lần/khách hàng/tháng.', reclaimDays=5)
    ecr['notes'] = ['Dịch vụ bổ sung của VNPT Kubernetes Service.']
    apm = product('apm', 'Giám sát APM', 'kubernetes', [27, 28, 29], [['ccu', 'CCU'], ['longStorage', 'Lưu dài hạn (GB)'], ['fastStorage', 'Truy vấn nhanh (GB)'], ['trace', 'Trace (span/s)'], ['logging', 'Logging (MB/s)'], ['metrics', 'Metrics (sample/s)']], advanced)
    apm['effectiveDate'] = '2026-03-01'
    apm_prices = [3900000, 5600000, 6500000, 7500000, 8700000, 10300000, 13200000, 16300000, 21200000, 25200000, 31700000]
    finish(apm, [dict(name=f'APM{i:02}', ccu=2000 if i < 5 else 4000 if i < 9 else 8000,
                     longStorage=80 if i == 0 else 200, fastStorage=80 if i == 0 else 200,
                     trace=[500,1000,2000,3000,4000,5000,6000,7000,8000,9000,10000][i],
                     logging=[2,4,8,12,16,32,48,64,80,112,144][i], metrics=[5000,10000,15000,20000,25000,40000,50000,60000,70000,125000,150000][i], price=price)
                    for i, price in enumerate(apm_prices)])
    apm['addons'] = [addon('account', 'Tài khoản truy cập', 'tài khoản', 3500000), addon('long-storage', 'Lưu trữ dài hạn', 'GB', 3500), addon('fast-storage', 'Lưu trữ truy vấn nhanh', 'GB', 7000)]
    apm['trial'] = dict(days=7, planIds=['apm00'], limit='1 gói tại một thời điểm; 1 lần/khách hàng/tháng.', reclaimDays=5)
    apm['notes'] = ['Dịch vụ giám sát bổ sung của VNPT K8s: Trace, Logging và Metrics.']

    for id, name, page, prefix, count in [('mongodb', 'MongoDB', 30, 'mongo', 14), ('redis', 'Redis', 32, 'redis', 7), ('postgresql', 'PostgreSQL', 34, 'postgre', 7), ('mysql', 'MySQL', 36, 'mysql', 7), ('opensearch', 'OpenSearch', 38, 'opensearch', 7), ('kafka', 'Kafka', 40, 'kafka', 14)]:
        node = 'broker' if id == 'kafka' else 'node'
        item = product(id, name, 'kafka' if id == 'kafka' else 'database', [page, page+1], [['nodes', 'Số '+node], ['cpu', 'vCPU/'+node], ['ram', 'RAM/'+node+' (GB)'], ['storage', 'SSD/'+node+' (GB)'], ['ip', 'IP'], ['bandwidth', 'TN (Mbps)']], platform)
        finish(item, rows(page, '('+prefix+r'\.[\w.]+(?:-\s*3n)?) (\d+) (\d+) (\d+) (\d+) (\d+) (\d+) ([\d,]+)', ['name', 'nodes', 'cpu', 'ram', 'storage', 'ip', 'bandwidth', 'price'], count))
        for p in item['plans']:
            p['name'] = re.sub(r'\s+', '', p['name'])
            p['id'] = p['name']
        item['addons'] = [addon('cpu', 'vCPU bổ sung', 'vCPU', 85000), addon('ram', 'RAM bổ sung', 'GB', 85000), addon('storage', 'Storage bổ sung', 'GB', 2500)]
        item['notes'] = [f'CPU, RAM, Storage hiển thị theo từng {node}; giá gói đã gồm toàn bộ {node} trong cấu hình.', 'Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình.']
        item['trial'] = dict(days=7, planIds=[prefix+'.ci.large'], limit='1 gói tại một thời điểm; 1 lần/khách hàng/tháng.', reclaimDays=5)
        item['effectiveDate'] = None if id == 'kafka' else '2025-10-01' if id == 'mongodb' else '2026-01-01'

    assert sum(len(p['plans']) for p in products) == 104
    assert len(products) == 20
    return dict(source=Path(pdf_path).name, document='208/TB-ĐHKD ngày 23/03/2026',
                service=dict(id='cloud', category_id='cntt', name='VNPT Cloud', sort_order=6),
                groups=[dict(id=id, name=name) for id, name in [('compute','Máy chủ ảo'), ('storage','Lưu trữ & sao lưu'), ('gpu','Cloud GPU'), ('kubernetes','Kubernetes'), ('database','Cơ sở dữ liệu & tìm kiếm'), ('kafka','Kafka')]],
                products=products)


if __name__ == '__main__':
    catalog = build_catalog(sys.argv[1])
    target = Path(__file__).resolve().parents[1] / 'cloud-data.js'
    target.write_text('/* Giá chưa VAT từ PDF người dùng cung cấp; tái tạo bằng scripts/import-cloud.py. */\nwindow.KDOL_CLOUD = ' + json.dumps(catalog, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
    print(f'Wrote {target.name}: {len(catalog["products"])} products, 104 packages, 20 storage tiers.')
