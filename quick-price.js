/* Quick customer price sheets. Selection captures the currently displayed price and terms. */
(function (root) {
    'use strict';
    const valid = amount => Number.isFinite(amount) && amount >= 0;
    const make = (key, service, group, name, detail, term, total) => ({ key, service, group, name, detail: String(detail || '').replace(/\s+/g, ' ').trim(), term, total: Math.round(total) });
    function cleanHomeBenefits(value, speed) {
        const original = String(value || '').trim();
        const promotion = /^KM:\s*/i.test(original);
        let benefits = original.replace(/^KM:\s*/i, '');
        const leadingSpeed = benefits.match(/^(\d+(?:[.,]\d+)?\s*(?:ULM(?:\s*Mbps)?|Mbps|Gbps))(?=\s*(?:\+|·|$))/i);
        const normalized = text => String(text || '').replace(/\s+/g, '').toLowerCase();
        if (leadingSpeed && normalized(leadingSpeed[1]) === normalized(speed)) {
            benefits = benefits.slice(leadingSpeed[0].length).replace(/^\s*(?:\+|·)\s*/, '');
        }
        return (promotion && benefits.trim() ? 'KM: ' : '') + benefits.trim();
    }
    function offers(state) {
        const out = [];
        for (const row of state.internetMatrixRows || []) for (const [configuration, plan] of Object.entries(row.variants || {})) {
            const total = state.calculateInternetTotal(plan.price, row.hasCamera);
            if (valid(total)) { const benefits = cleanHomeBenefits(row.benefitsFull === '_' ? '' : row.benefitsFull, row.speed); out.push(make(`home:${plan.id}:${configuration}:${state.internetMonths}:${state.activeInternetRegion}:${Number(state.includeInternetSetupFee)}:${Number(state.includeInternetCameraSetupFee && state.internetCameraSetupFeeAvailable)}`, 'Internet gia đình', row.bundle === 'cam' ? 'Kèm Camera' : row.bundle === 'tv' ? 'Kèm MyTV' : 'Chỉ Internet', row.name, [row.speed, benefits].filter(Boolean).join(' · '), `${state.internetRegionName} · ${state.internetTermLabel} · đã gồm VAT${state.includeInternetSetupFee ? ' · gồm phí lắp Internet' : ''}${state.includeInternetCameraSetupFee && state.internetCameraSetupFeeAvailable && row.hasCamera ? ' · gồm phí lắp Camera' : ''}`, total)); Object.assign(out.at(-1), { configuration, speed: row.speed, benefits }); }
        }
        for (const row of state.internetMobileRows || []) {
            const total = state.calculateInternetTotal(row.plan.price);
            if (valid(total)) out.push(make(`mobile:${row.plan.id}:${state.internetMonths}:${state.activeInternetRegion}:${Number(state.includeInternetSetupFee)}`, 'Internet gia đình', 'Kèm di động', row.name, `${row.speed} · ${row.benefits}`, `${state.internetRegionName} · ${state.internetTermLabel} · đã gồm VAT`, total));
        }
        for (const family of state.businessInternetSections || []) for (const plan of family.plans) {
            if (plan.discontinued) continue;
            const total = state.calculateBusinessInternetTotal(plan);
            const international = state.getBusinessInternetCommittedMbps(plan);
            if (valid(total)) { out.push(make(`business:${plan.id}:${state.businessInternetScheme}:${state.businessInternetPeriod}:${state.businessInternetVat}:${Number(state.businessInternetSetupIncluded)}:${state.businessIpSubtotal}`, 'Internet doanh nghiệp', family.label, plan.name + (plan.variantLabel ? ` · ${plan.variantLabel}` : ''), [`${plan.domesticMbps} Mbps trong nước`, international !== null ? `${international} Mbps quốc tế cam kết` : '', plan.ipv4, plan.mesh && plan.mesh !== 'Không' ? `Mesh: ${plan.mesh}` : ''].filter(Boolean).join(' · '), `${state.getBusinessInternetTermLabel(plan)} · ${state.businessInternetSelectedScheme.label} · VAT ${state.businessInternetVat}%${state.businessInternetSetupIncluded ? ' · gồm phí lắp' : ''}${state.businessIpSubtotal ? ' · gồm IP mua thêm' : ''}`, total)); Object.assign(out.at(-1), { speed: `${plan.domesticMbps} Mbps`, international: international === null ? '—' : `${international} Mbps`, ip: plan.ipv4 || '—' }); }
        }
        for (const group of state.cameraQuoteGroups || []) for (const row of group.rows) {
            if (valid(row.total)) { out.push(make(`camera:${row.id}:${state.activeCameraTermId}`, 'Camera', group.label, row.name, row.description, `${state.selectedCameraPeriod.label} · đã gồm VAT`, row.total)); Object.assign(out.at(-1), { basePrice: row.price, installationFee: row.installationFee }); }
        }
        for (const row of state.meshQuoteRows || []) if (valid(row.price)) out.push(make(`mesh:${row.id}:${state.activeMeshTermId}`, 'WiFi Mesh', 'Gói Mesh', row.name, row.description || '', `${state.selectedMeshPeriod.label} · đã gồm VAT`, row.price));
        for (const pkg of state.mytvPackages || []) if (!pkg.discontinued && valid(pkg.monthlyPrice)) out.push(make(`mytv:${pkg.id}:${state.activeMytvTermId}:${Number(state.includeMytvStb)}`, 'Truyền hình MyTV', 'MyTV', pkg.name, pkg.highlights || '', `${state.selectedMytvTerm.label} · đã gồm VAT${state.includeMytvStb ? ' · gồm 1 STB' : ''}`, state.calculateMytvTotal(pkg.monthlyPrice)));
        // Other catalogues share the same normalized source as formal quotations.
        for (const row of root.KDOL_QUOTE_CATALOG.build(state.quickPriceSourcePlans || [], root)) {
            if (['Internet gia đình', 'Internet doanh nghiệp', 'Camera', 'WiFi Mesh', 'Truyền hình MyTV'].includes(row.service)) continue;
            const total = row.priceBasis === 'included' ? row.unitPrice : row.unitPrice * (1 + row.taxRate / 100);
            if (valid(total)) out.push(make(`catalog:${row.service}:${row.description}:${row.unitPrice}`, row.service, row.service, row.description, row.note.split('\n').slice(0, 2).join(' · '), `Giá gốc · VAT ${row.taxRate}% ${row.priceBasis === 'included' ? 'đã gồm' : 'tính thêm'}`, total));
        }
        return out;
    }
    const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
    const planNameOrder = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });
    const configurationOrder = { none: 0, '1mesh': 1, '2mesh': 2 };
    function groups(offers, query = '') {
        const found = offers.filter(item => !query || normalize([item.service, item.group, item.name, item.detail].join(' ')).includes(normalize(query.trim())));
        const result = new Map();
        for (const offer of found) {
            const key = offer.service + '|' + offer.group + '|' + offer.term;
            if (!result.has(key)) result.set(key, { key, service: offer.service, label: `${offer.service} · ${offer.group}`, term: offer.term, offers: [] });
            result.get(key).offers.push(offer);
        }
        return [...result.values()].map(group => ({ ...group, offers: group.offers.sort((a, b) =>
            planNameOrder.compare(a.name, b.name)
            || (configurationOrder[a.configuration] ?? 3) - (configurationOrder[b.configuration] ?? 3)
            || planNameOrder.compare(a.detail, b.detail)
            || planNameOrder.compare(a.key, b.key)) }));
    }
    const money = amount => new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
    function liveOffer(state, kind, plan) {
        if (!plan) return null;
        const vat = `VAT ${state.vatRate}%`, note = plan.note || '';
        let service, group, name, detail = note, term = `Đã gồm ${vat}`, total;
        switch (kind) {
            case 'vnptca':
                service = 'VNPT-CA'; group = 'Chữ ký số Token'; name = `${plan.duration_text} tháng`;
                detail = [{ canhan: 'Cá nhân', nhanvien: 'Nhân viên', doanhnghiep: 'Doanh nghiệp', device: 'Thiết bị' }[state.activeVnptCaTab], state.activeVnptCaTab === 'device' ? '' : state.activeVnptCaTier === 'pro' ? 'Pro' : 'Thường', state.activeVnptCaType === 'moi' ? 'Đăng ký mới' : 'Gia hạn', state.vnptCaTokenPrice > 0 ? 'Gồm Token' : ''].filter(Boolean).join(' · ');
                total = state.calculateVnptCaPrice(plan.price); break;
            case 'smartca':
                service = 'SmartCA'; group = 'Ký số từ xa'; name = `${plan.duration_text} tháng`;
                detail = [state.smartCaTabs.find(tab => tab.type === state.activeSmartCaTab)?.name || state.activeSmartCaTab, state.isAdvanced ? 'Nâng cao' : '', plan.firstActivationOnly ? 'Miễn phí lần đầu kích hoạt' : ''].filter(Boolean).join(' · ');
                total = state.calculateFinalPrice(plan); break;
            case 'smartca-usage':
                service = 'SmartCA'; group = 'Ký số cá nhân theo lượt'; name = plan.name;
                detail = `${plan.quantity} lượt ký`; total = state.calculateSmartCaUsagePrice(plan); break;
            case 'bhxh':
                service = 'BHXH'; group = state.activeBhxhGroup === 'doclap' ? 'Kê khai độc lập' : 'BHXH + chữ ký số';
                name = `${plan.duration_text} tháng`; detail = [state.bhxhVanOptions.find(item => item.id === state.activeBhxhVan)?.label, state.hasToken() ? 'Gồm Token' : ''].filter(Boolean).join(' · ');
                total = state.calculateBhxhTotal(plan.price); break;
            case 'invoice':
                service = 'Hóa đơn điện tử'; group = state.activeInvoiceSubTab === 'invoice_nt' ? 'Truyền nhận dữ liệu' : 'VNPT Invoice'; name = plan.duration_text;
                detail = [note, state.activeInvoiceType === 'moi' && state.activeInvoiceSetupStatus === 'thu' ? 'Gồm phí khởi tạo' : '', state.invoiceDesignFee > 0 ? 'Gồm thiết kế mẫu' : ''].filter(Boolean).join(' · ');
                total = state.calculateInvoiceTotal(plan.price, plan); break;
            case 'inbot':
                service = 'Invoice Inbot'; group = state.activeInbotType === 'moi' ? 'Đăng ký mới' : 'Gia hạn'; name = plan.duration_text;
                detail = [note, state.activeInbotType === 'moi' ? 'Gồm phí khởi tạo' : ''].filter(Boolean).join(' · ');
                total = state.calculateInbotTotal(plan); break;
            case 'pos':
                service = 'Hóa đơn điện tử POS'; group = 'VNPT Invoice-POS'; name = plan.duration_text;
                detail = [note, state.posSetupFee > 0 ? 'Gồm phí khởi tạo' : '', state.calculatePosMaintenanceFee(plan) > 0 ? 'Gồm phí duy trì' : ''].filter(Boolean).join(' · ');
                total = state.calculatePosTotal(plan); break;
            case 'econtract':
                service = 'eContract'; group = { econtract_saas: 'SaaS', econtract_onprem: 'OnPremise', econtract_ceca_tab: 'TSA CeCA' }[state.activeEcontractGroup] || state.activeEcontractGroup;
                name = plan.duration_text; detail = [state.getEcontractQuantity(plan) ? `${state.getEcontractQuantity(plan)} ${state.isEcontractPlatform ? 'hợp đồng' : 'lượt'}` : '', note,
                    state.isEcontractPlatform && state.econtractRegistrationType === 'moi' ? 'Gồm phí khởi tạo/triển khai' : '',
                    state.isEcontractPlatform && state.totalEcontractAddonNoVat > 0 ? `Add-on: ${state.getEcontractAddonDescription()}` : ''].filter(Boolean).join(' · ');
                total = state.calculateEcontractTotal(plan); break;
            case 'hkd':
                service = 'Combo hộ kinh doanh'; group = state.selectedHkdGroup?.label || 'Combo HKD'; name = plan.name;
                detail = [plan.months ? `${plan.months} tháng` : '', `${plan.invoiceQuantity} hóa đơn`, ...(plan.components || [])].filter(Boolean).join(' · ');
                total = plan.group === 'free' ? 0 : state.calculateHkdTotal(plan); break;
            case 'receipt':
                service = 'Biên lai điện tử'; group = 'Gói biên lai'; name = plan.name;
                detail = [`${plan.quantity} biên lai`, state.receiptHasSoftware ? '' : 'Gồm phí khởi tạo'].filter(Boolean).join(' · ');
                total = state.calculateReceiptTotal(plan); break;
            case 'cloud':
                if (!plan.valid) return null;
                service = 'VNPT Cloud'; group = plan.productName; name = plan.planName;
                detail = [plan.config, `${plan.quantity} ${state.cloudProduct?.kind === 'package' ? 'gói' : 'GB'}`, ...(plan.addons || []).map(addon => `${addon.name || addon.label}: ${addon.quantity}`)].filter(Boolean).join(' · ');
                term = `${plan.months} tháng · ${plan.vat === null ? 'chưa VAT' : `đã gồm VAT ${plan.vat}%`}`;
                total = plan.total; break;
            default: return null;
        }
        if (!valid(total)) return null;
        if (kind !== 'cloud') {
            const discount = { vnptca: state.vnptCaDiscount, smartca: state.getSmartCaDiscount?.(plan), bhxh: state.bhxhDiscount,
                invoice: state.getInvoiceDiscount?.(plan), inbot: state.getInbotDiscount?.(plan), pos: state.getPosPackageDiscount?.(plan),
                econtract: state.getEcontractServiceDiscount?.(plan), hkd: state.getHkdDiscount?.(plan), receipt: state.receiptDiscount }[kind];
            if (discount > 0) term += ` · giảm ${discount}% dịch vụ`;
        }
        const key = `cntt:${kind}:${plan.id || plan.duration_text || plan.name}:${group}:${detail}:${term}:${Math.round(total)}`;
        return make(key, service, group, name, detail, term, total);
    }
    const isHomeMatrix = group => group.service === 'Internet gia đình' && !group.label.includes('Kèm di động');
    const configurations = [['none', 'Mặc định'], ['1mesh', '+1 Mesh'], ['2mesh', '+2 Mesh']];
    const priceConfigurations = group => configurations.filter(([id]) => group.offers.some(offer => offer.configuration === id));
    function tableColumns(group) {
        if (group.service === 'Internet gia đình' && group.label.includes('Kèm di động')) return ['Gói', 'Tốc độ / quyền lợi', 'Giá thanh toán'];
        if (isHomeMatrix(group)) return ['Gói', 'Tốc độ', 'Dịch vụ đi kèm', ...priceConfigurations(group).map(([, label]) => label)];
        if (group.service === 'Internet doanh nghiệp') return ['Gói', 'Tốc độ', 'Quốc tế', 'IP / thiết bị', 'Thanh toán'];
        if (group.service === 'Camera') return ['Gói / thành phần', 'Giá cước', 'Phí lắp', 'Tổng tiền'];
        return ['Gói', 'Thông tin', 'Giá thanh toán'];
    }
    function tableCells(offer) {
        if (offer.service === 'Internet doanh nghiệp') return [offer.name, offer.speed, offer.international, offer.ip, money(offer.total)];
        if (offer.service === 'Camera') return [offer.name + '\n' + offer.detail, money(offer.basePrice), offer.installationFee ? money(offer.installationFee) : 'Miễn phí', money(offer.total)];
        return [offer.name, offer.detail, money(offer.total)];
    }
    function tableRows(group) {
        if (!isHomeMatrix(group)) return group.offers.map(offer => ({ key: offer.key, offers: [offer], cells: tableCells(offer) }));
        const rows = new Map();
        for (const offer of group.offers) {
            const key = offer.name;
            if (!rows.has(key)) rows.set(key, { key, offers: [] });
            rows.get(key).offers.push(offer);
        }
        return [...rows.values()].map(row => {
            const descriptions = row.offers.map(offer => ({ offer, speed: offer.speed || '', benefits: cleanHomeBenefits(offer.benefits, offer.speed) }));
            const sameSpeed = descriptions.every(item => item.speed === descriptions[0].speed);
            const sameBenefits = descriptions.every(item => item.benefits === descriptions[0].benefits);
            const variant = offer => configurations.find(([id]) => id === offer.configuration)?.[1] || offer.configuration;
            const speed = sameSpeed ? descriptions[0].speed : descriptions.map(({ offer, speed }) => `${variant(offer)}: ${speed}`).join('\n');
            const benefits = sameBenefits ? descriptions[0].benefits : descriptions.map(({ offer, benefits }) => `${variant(offer)}: ${benefits || '—'}`).join('\n');
            const prices = priceConfigurations(group).map(([id]) => {
                const offer = row.offers.find(item => item.configuration === id);
                return offer ? money(offer.total) : '—';
            });
            return { ...row, cells: [row.key, speed, benefits || '—', ...prices] };
        });
    }
    function columnWidths(group) {
        if (group.service === 'Internet gia đình' && group.label.includes('Kèm di động')) return [250,620,246];
        if (isHomeMatrix(group)) {
            const count = priceConfigurations(group).length;
            const name = count === 3 ? 160 : 185, speed = count === 3 ? 145 : 155;
            const benefits = count === 1 ? 490 : count === 2 ? 390 : 300;
            const price = Math.floor((1116 - name - speed - benefits) / count);
            return [name, speed, benefits, ...Array.from({ length: count }, (_, index) => index === count - 1 ? 1116 - name - speed - benefits - price * (count - 1) : price)];
        }
        if (group.service === 'Internet doanh nghiệp') return [220,155,140,285,316];
        if (group.service === 'Camera') return [340,320,240,216];
        return [350,520,246];
    }
    function cellLines(ctx, value, width) {
        return String(value ?? '').split('\n').flatMap(part => {
            const words = part.split(/\s+/), lines = [];
            let line = '';
            for (const word of words) {
                const next = line ? line + ' ' + word : word;
                if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
                else line = next;
            }
            lines.push(line);
            return lines;
        });
    }
    function rowHeight(ctx, group, row) {
        ctx.font = '19px Arial, sans-serif';
        return Math.max(61, ...row.cells.map((cell, index) => cellLines(ctx, cell, columnWidths(group)[index] - 20).length * 24 + 18));
    }
    function paginate(selection) {
        const pages = [], grouped = groups(selection), maxHeight = 1280;
        const ctx = document.createElement('canvas').getContext('2d');
        let page = [], height = 0;
        for (const group of grouped) {
            for (const row of tableRows(group)) {
                const rowCost = rowHeight(ctx, group, row);
                const headerCost = group.term ? 150 : 123;
                if (page.length && height + rowCost + (page.at(-1)?.key === group.key ? 0 : headerCost) > maxHeight) { pages.push(page); page = []; height = 0; }
                const newGroup = page.at(-1)?.key !== group.key;
                if (newGroup) page.push({ key: group.key, service: group.service, label: group.label, term: group.term, offers: [] });
                page.at(-1).offers.push(...row.offers);
                height += rowCost + (newGroup ? headerCost : 0);
            }
        }
        if (page.length) pages.push(page);
        return pages;
    }
    function wrap(ctx, text, maxWidth, lineHeight, x, y, maxLines = 4) {
        const words = String(text).split(/\s+/), lines = [];
        let line = '';
        for (const word of words) {
            const candidate = line ? line + ' ' + word : word;
            if (ctx.measureText(candidate).width > maxWidth && line) { lines.push(line); line = word; } else line = candidate;
        }
        if (line) lines.push(line);
        for (const item of lines.slice(0, maxLines)) { ctx.fillText(item, x, y); y += lineHeight; }
        return y;
    }
    async function download(page, index, count, customer = '', contact = '') {
        if (!page) throw new Error('No page');
        const canvas = document.createElement('canvas');
        canvas.width = 1240; canvas.height = 1754;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1240, 1754);
        ctx.fillStyle = '#07569f'; ctx.font = 'bold 32px Arial, sans-serif'; ctx.fillText('BẢNG GIÁ DỊCH VỤ VNPT', 62, 88);
        let y = 132, contactBottom = 88;
        if (contact) { ctx.fillStyle = '#07569f'; ctx.font = 'bold 22px Arial, sans-serif'; ctx.textAlign = 'right'; contactBottom = wrap(ctx, `Liên hệ: ${contact}`, 410, 28, 1178, 88, 3); ctx.textAlign = 'left'; }
        ctx.fillStyle = '#334155'; ctx.font = '22px Arial, sans-serif';
        if (customer) { y = wrap(ctx, `Khách hàng: ${customer}`, contact ? 650 : 1100, 28, 62, y, 2) + 8; }
        const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
        ctx.fillText(`Ngày lập: ${date}`, 62, y); y = Math.max(y + 56, contactBottom + 20);
        for (const group of page) {
            const headingHeight = group.term ? 70 : 43;
            ctx.fillStyle = '#e6f1fb'; ctx.fillRect(62, y - 27, 1116, headingHeight);
            ctx.fillStyle = '#07569f'; ctx.font = 'bold 26px Arial, sans-serif'; ctx.fillText(group.label, 76, y);
            if (group.term) { ctx.fillStyle = '#334155'; ctx.font = '18px Arial, sans-serif'; ctx.fillText(group.term, 76, y + 26); }
            y += headingHeight;
            const widths = columnWidths(group), headers = tableColumns(group);
            ctx.fillStyle = '#143672'; ctx.fillRect(62, y, 1116, 60);
            let x = 62; ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Arial, sans-serif';
            headers.forEach((header, column) => { ctx.fillText(header, x + 10, y + 36); x += widths[column]; });
            y += 60;
            const rows = tableRows(group), tableTop = y - 60;
            rows.forEach((row, rowIndex) => {
                const height = rowHeight(ctx, group, row);
                ctx.fillStyle = rowIndex % 2 ? '#fff' : '#f8fbff'; ctx.fillRect(62, y, 1116, height);
                x = 62; ctx.font = '19px Arial, sans-serif';
                row.cells.forEach((cell, column) => {
                    const price = isHomeMatrix(group) ? column >= 3 : column === headers.length - 1;
                    ctx.fillStyle = price ? '#07569f' : '#1e293b';
                    ctx.font = price || isHomeMatrix(group) && column < 2 ? 'bold 19px Arial, sans-serif' : '19px Arial, sans-serif';
                    ctx.textAlign = price ? 'right' : 'left';
                    cellLines(ctx, cell, widths[column] - 20).forEach((line, lineIndex) => ctx.fillText(line, price ? x + widths[column] - 10 : x + 10, y + 25 + lineIndex * 24));
                    ctx.textAlign = 'left';
                    x += widths[column];
                });
                ctx.strokeStyle = '#bdcde2'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(62, y + height + .5); ctx.lineTo(1178, y + height + .5); ctx.stroke();
                y += height;
            });
            x = 62; ctx.strokeStyle = '#bdcde2'; ctx.lineWidth = 1;
            for (const width of widths.slice(0, -1)) { x += width; ctx.beginPath(); ctx.moveTo(x + .5, tableTop); ctx.lineTo(x + .5, y); ctx.stroke(); }
            ctx.strokeRect(62.5, tableTop + .5, 1115, y - tableTop);
            y += 20;
        }
        ctx.fillStyle = '#07569f'; ctx.font = 'bold 22px Arial, sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(`Trang ${index + 1}/${count}`, 1178, 1692); ctx.textAlign = 'left';
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('PNG unavailable');
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = `bang-gia-vnpt-${index + 1}.png`;
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    root.KDOL_QUICK_PRICE = Object.freeze({ offers, groups, liveOffer, tableColumns, tableRows, columnWidths, paginate, download });
})(globalThis);
