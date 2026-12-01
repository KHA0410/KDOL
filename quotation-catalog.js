(function (root) {
    'use strict';
    const normalize = value => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
    const planName = value => String(value || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
    function stoppedInternet(name, note, source) {
        if ((source.discontinuedPlanNames || []).some(item => normalize(item) === normalize(name))) return true;
        if (/\bMyTV\s*\(?\s*S[12]?\b/i.test(note)) return true;
        const advanced = [...(source.mytvAdvancedPlanNames || []), ...(source.mytvFlexiPlanNames || [])].some(item => normalize(item) === normalize(name));
        return /MyTV/i.test(note) && !advanced && !/MyTV\s*\(?\s*(?:VIP|Flexi|Film|Nâng\s+cao)/i.test(note);
    }
    function build(plans, sources = root) {
        const output = [];
        function add(service, description, price, { included = false, rate = 10, unit = 'Gói', note = '', wired = false, label = description } = {}) {
            if (price === null || price === undefined || price === '' || !Number.isFinite(Number(price)) || Number(price) < 0) return;
            output.push({ id: 'q-' + output.length, service, label, description, unit, quantity: 1, unitPrice: Number(price),
                taxRate: rate, priceBasis: included ? 'included' : 'excluded', note, wired });
        }
        const internet = sources.KDOL_INTERNET || {};
        const originals = plans.filter(plan => plan.service_id === 'internet');
        const keys = new Set(originals.map(plan => plan.plan_group + ':' + normalize(planName(plan.duration_text))));
        const homePlans = [...originals, ...(internet.supplementalPlans || []).filter(plan => !keys.has(plan.plan_group + ':' + normalize(planName(plan.duration_text))))];
        for (const raw of homePlans) {
            const correction = Object.entries(internet.planCorrections || {}).find(([name]) => normalize(name) === normalize(planName(raw.duration_text)))?.[1] || {};
            const plan = { ...raw, ...correction }, name = planName(plan.duration_text);
            if (stoppedInternet(name, plan.note || '', internet)) continue;
            const region = plan.plan_group.startsWith('nt_') ? 'Ngoại thành' : 'Nội thành';
            const mesh = plan.plan_group.match(/_(\d+)mesh$/)?.[1];
            for (const months of [1, 3, 6, 12]) {
                const term = months === 12 ? '12 tháng, tặng 1 tháng' : months + ' tháng';
                const description = `${plan.duration_text} – ${region}${mesh ? ' – ' + mesh + ' Mesh' : ''} – ${term}`;
                add('Internet gia đình', description, Number(plan.price) * months, { included: true, wired: true,
                    note: [plan.note?.trim() === '_' ? '' : plan.note, 'Chưa gồm phí lắp đặt Internet/Camera.'].filter(Boolean).join('\n') });
            }
        }
        const business = sources.KDOL_INTERNET_BUSINESS || {};
        for (const plan of business.plans || []) {
            if (plan.discontinued) continue;
            for (const scheme of business.schemes || []) for (const period of business.periods || []) {
                const price = plan.prices?.[scheme.id]?.[period.id];
                add('Internet doanh nghiệp', `${plan.name} – ${scheme.label} – ${plan.termLabels?.[period.id] || period.label}`, price,
                    { wired: true, note: [plan.latestSpeed ? 'Tốc độ: ' + plan.latestSpeed + ' Mbps' : '', plan.ipv4, plan.ipv6 ? 'IPv6: ' + plan.ipv6 : '', plan.policyNote, 'Chưa gồm phí lắp đặt.'].filter(Boolean).join('\n') });
            }
        }
        const invoice = sources.KDOL_INVOICE || {};
        for (const plan of plans.filter(plan => plan.service_id !== 'internet')) {
            let price = Number(plan.price), note = plan.note || '', description, included = false;
            const service = { vnptca: 'VNPT-CA', smartca: 'SmartCA', bhxh: 'BHXH', invoice: 'Hóa đơn điện tử', inbot: 'Invoice Inbot', econtract: 'eContract' }[plan.service_id];
            if (!service) continue;
            if (plan.service_id === 'invoice') {
                if (plan.plan_group === 'invoice_pos') continue; // Current POS catalogue is added below.
                const quantity = Number(String(plan.duration_text).match(/[\d.]+/)?.[0].replace(/\./g, ''));
                const units = invoice.unitPrices?.[quantity];
                if (units && plan.plan_group === 'invoice_new') price = quantity * (units.creation + units.transmission);
                note = [note, 'Chưa gồm phí khởi tạo và thiết kế mẫu theo nhu cầu.'].filter(Boolean).join('\n');
            }
            if (plan.service_id === 'bhxh') {
                price = sources.KDOL_BHXH?.priceOverrides?.[plan.plan_group]?.[plan.duration_text] ?? price;
                included = true;
                note = [note, 'Chưa gồm USB Token.'].filter(Boolean).join('\n');
            }
            if (['vnptca', 'smartca'].includes(plan.service_id)) included = true;
            if (['econtract', 'inbot'].includes(plan.service_id)) note = [note, 'Chưa gồm phí khởi tạo và dịch vụ bổ sung theo nhu cầu.'].filter(Boolean).join('\n');
            const months = ['vnptca', 'smartca', 'bhxh'].includes(plan.service_id) && /^\d+$/.test(plan.duration_text) && plan.plan_group !== '1lan';
            description = `${service} – ${plan.group_name} – ${plan.duration_text}${months ? ' tháng' : ''}`;
            add(service, description, price, { included, note });
        }
        for (const pkg of sources.KDOL_MYTV?.packages || []) {
            if (pkg.discontinued) continue;
            for (const [months, term] of [[1, '1 tháng'], [6, '6+2 tháng'], [12, '12+3 tháng']]) {
                if (pkg.monthlyPrice === null) continue;
                add('Truyền hình MyTV', `MyTV ${pkg.name.replace(/^MyTV\s+/i, '')} – ${term}`, pkg.monthlyPrice * months,
                    { included: true, note: 'Sử dụng mạng VNPT. Chưa gồm STB.' });
            }
        }
        for (const pkg of sources.KDOL_SMARTCA_USAGE?.plans || []) add('SmartCA', `SmartCA cá nhân ${pkg.name} – ${pkg.quantity} lượt ký`, pkg.price, { included: true, rate: sources.KDOL_SMARTCA_USAGE.includedVat });
        for (const pkg of sources.KDOL_SMARTCA_HOUSEHOLD?.plans || []) add('SmartCA', `SmartCA hộ kinh doanh – ${pkg.duration_text || pkg.months} tháng`, pkg.price, { included: true, rate: 8 });
        for (const pkg of sources.KDOL_RECEIPT?.plans || []) add('Biên lai điện tử', `${pkg.name} – ${pkg.quantity} biên lai`, pkg.price, { note: 'Chưa gồm phí khởi tạo. Lưu trữ 10 năm.' });
        for (const pkg of sources.KDOL_POS?.plans || []) add('Hóa đơn điện tử POS', pkg.name || pkg.duration_text, pkg.price, { note: 'Chưa gồm phí khởi tạo và duy trì.' });
        for (const pkg of sources.KDOL_ECONTRACT?.saasPlans || []) {
            if (!plans.some(plan => plan.service_id === 'econtract' && plan.plan_group === 'econtract_saas' && plan.duration_text === pkg.duration_text)) {
                add('eContract', `eContract SaaS – ${pkg.duration_text}`, pkg.price, { note: `${pkg.quantity} hợp đồng, ${pkg.storageMB} MB lưu trữ. Chưa gồm phí khởi tạo.` });
            }
        }
        for (const pkg of sources.KDOL_HKD?.plans || []) {
            if (pkg.group === 'free') continue;
            add('Combo hộ kinh doanh', pkg.name, pkg.price, { rate: 8,
                note: [...pkg.components, pkg.firstUseOnly ? 'Chỉ dành cho lần đầu sử dụng.' : '', 'Chưa gồm USB Token và các yêu cầu tích hợp bổ sung.'].filter(Boolean).join('\n') });
        }
        for (const product of sources.KDOL_CLOUD?.products || []) {
            const engine = sources.KDOL_CLOUD_PRICING;
            if (!engine) continue;
            for (const plan of product.plans || []) {
                const options = { ...engine.defaults(product.id), planId: plan.id };
                const quote = engine.quote(options);
                if (!quote.valid) continue;
                add('VNPT Cloud', `${product.name} – ${plan.name} – ${quote.months} tháng`, quote.subtotal,
                    { note: [quote.config, product.kind === 'unit' ? `${quote.quantity} GB` : '',
                        quote.contractMonths ? `Cam kết hợp đồng ${quote.contractMonths} tháng.` : '', 'Chưa gồm add-on.'].filter(Boolean).join('\n') });
            }
        }
        for (const plan of sources.KDOL_LEASED_LINE?.plans || []) {
            for (const [mode, label] of [['international', 'Quốc tế'], ['domestic', 'Trong nước']]) {
                for (const months of sources.KDOL_LEASED_LINE.periods || []) {
                    add('Internet Leased Line', `Leased Line ${label} ${plan.speedMbps} Mbps – ${months} tháng`, plan[mode]?.[months],
                        { wired: true, note: 'Cước kênh độc lập. Chưa gồm hòa mạng và IP mua thêm. IP đi kèm chọn 1 block 8 IPv4 hoặc 1 subnet /56 IPv6.' });
                }
            }
        }
        for (const [catalogKey, service] of [['KDOL_CAMERA', 'Camera'], ['KDOL_MESH', 'WiFi Mesh']]) {
            const catalogue = sources[catalogKey] || {};
            for (const pkg of catalogue.plans || []) for (const [index, period] of (catalogue.periods || []).entries()) {
                add(service, `${service} ${pkg.name} – ${period.label}`, pkg.prices?.[index], { included: true, note: pkg.description || `${pkg.quantity} thiết bị Mesh` });
            }
        }
        return output.sort((a, b) => a.service.localeCompare(b.service, 'vi') || a.label.localeCompare(b.label, 'vi', { numeric: true }));
    }
    const api = { build, stoppedInternet };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.KDOL_QUOTE_CATALOG = api;
})(globalThis);
