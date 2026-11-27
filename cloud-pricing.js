/* VNPT Cloud: tính từ giá chưa VAT; ưu đãi từng dịch vụ, làm tròn ở tổng cuối. */
(() => {
    const catalog = window.KDOL_CLOUD;
    const product = id => catalog?.products.find(item => item.id === id);
    const number = (value, label, minimum = 0, integer = true) => {
        if (value === null || value === undefined || typeof value === 'boolean' || !['string', 'number'].includes(typeof value) || String(value).trim() === '') throw new Error(`Vui lòng nhập ${label}.`);
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed < minimum || Math.abs(parsed) > Number.MAX_SAFE_INTEGER || (integer && !Number.isSafeInteger(parsed))) throw new Error(`${label} không hợp lệ.`);
        return parsed;
    };
    const fraction = value => {
        const [mantissa, exponent = '0'] = String(value).toLowerCase().split('e');
        const decimals = mantissa.split('.')[1]?.length || 0;
        const scale = decimals - Number(exponent);
        return scale >= 0 ? [BigInt(mantissa.replace('.', '')), 10n ** BigInt(scale)] : [BigInt(mantissa.replace('.', '')) * 10n ** BigInt(-scale), 1n];
    };
    const rounded = (n, d) => {
        const value = (n * 2n + d) / (2n * d);
        if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < 0n) throw new Error('Số tiền vượt phạm vi tính toán.');
        return Number(value);
    };
    const defaults = (id = 'smartcloud') => {
        const item = product(id);
        return { productId: id, planId: item?.plans[0]?.id || '', quantity: item?.minQuantity || 1,
            months: item?.minMonths ?? 1, contractMonths: item?.minContractMonths ?? 0,
            vat: '', addons: {} };
    };
    const discount = (item, months) => item.discounts.reduce((value, [minimum, rate]) => months >= minimum ? rate : value, 0);
    const trial = (item, planId) => {
        if (!item?.trial) return item?.trialDisabled ? 'Không áp dụng dùng thử cho gói này.' : 'Tài liệu không nêu chính sách dùng thử cho gói này.';
        if (item.trial.planIds && !item.trial.planIds.includes(planId)) return 'Không áp dụng dùng thử cho gói này.';
        const value = item.trial;
        return `Dùng thử tối đa ${value.days} ngày${value.gb ? `, tối đa ${value.gb} GB` : ''}. ${value.limit} Thu hồi sau ${value.reclaimDays} ngày kể từ khi hết hạn dùng thử nếu không chuyển sang sử dụng thực tế.`;
    };
    const quote = options => {
        try {
            const item = product(options.productId);
            if (!item) throw new Error('Vui lòng chọn dịch vụ Cloud.');
            const months = number(options.months, 'kỳ thanh toán', item.minMonths);
            const quantity = number(options.quantity, item.kind === 'package' ? 'số gói' : 'dung lượng (GB)', item.kind === 'unit' ? 0 : item.minQuantity ?? 1, item.kind !== 'unit');
            if (quantity <= 0) throw new Error('Dung lượng phải lớn hơn 0 GB.');
            if (item.step && quantity % item.step !== 0) throw new Error(`Dung lượng phải là bội số của ${item.step} GB.`);
            let contractMonths = 0;
            if (item.minContractMonths) {
                contractMonths = number(options.contractMonths, 'thời hạn hợp đồng', item.minContractMonths);
                if (contractMonths < months) throw new Error('Thời hạn hợp đồng phải từ kỳ thanh toán trở lên.');
            }
            const vat = options.vat === '' || options.vat === null || options.vat === undefined ? null : number(options.vat, 'VAT', 0);
            if (vat !== null && ![0, 8, 10].includes(vat)) throw new Error('Chọn mức VAT 0%, 8% hoặc 10%.');
            let selected, unitPrice;
            if (item.kind === 'package') {
                selected = item.plans.find(plan => plan.id === options.planId);
                if (!selected) throw new Error('Vui lòng chọn gói cấu hình.');
                unitPrice = selected.price;
            } else if (item.kind === 'tiered') {
                if (item.ambiguousQuantities?.includes(quantity)) throw new Error(item.issue);
                const tiers = item.tiers.filter(tier => quantity >= tier.min && (tier.max === null || quantity <= tier.max));
                if (tiers.length !== 1) throw new Error('Chưa có đơn giá rõ ràng cho dung lượng này.');
                selected = tiers[0];
                unitPrice = selected.price;
            } else {
                selected = { id: item.id, name: item.name };
                unitPrice = item.price;
            }
            const inputs = options.addons ?? {};
            if (typeof inputs !== 'object' || Array.isArray(inputs)) throw new Error('Tài nguyên bổ sung không hợp lệ.');
            for (const key of Object.keys(inputs)) {
                if (!item.addons.some(addon => addon.id === key)) throw new Error('Tài nguyên bổ sung không thuộc dịch vụ đang chọn.');
            }
            const addons = [];
            let addonMonthly = 0n;
            let addonNetMonthly = 0n;
            let addonDiscount = 0n;
            for (const addon of item.addons) {
                // Absent means zero; a cleared field is an unfinished quote, not a free resource.
                const count = number(Object.hasOwn(inputs, addon.id) ? inputs[addon.id] : 0, `số lượng ${addon.label}`, 0);
                if (!count) continue;
                if (addon.price === null) throw new Error(addon.issue);
                const amount = BigInt(count) * BigInt(addon.price);
                const rate = addon.discounts ? discount(addon, months) : 0;
                addonMonthly += amount;
                addonNetMonthly += amount * BigInt(100 - rate);
                addonDiscount += amount * BigInt(rate);
                addons.push({ ...addon, quantity: count, discount: rate, monthly: rounded(amount, 1n) });
            }
            const [qn, qd] = fraction(quantity);
            const baseMonthly = BigInt(unitPrice) * qn;
            const rate = discount(item, months), period = BigInt(months);
            const grossBase = baseMonthly * period;
            const netNumerator = grossBase * BigInt(100 - rate) + addonNetMonthly * period * qd;
            const denominator = qd * 100n;
            const subtotal = rounded(netNumerator, denominator);
            const total = rounded(netNumerator * BigInt(100 + (vat ?? 0)), denominator * 100n);
            return { valid: true, productId: item.id, productName: item.name, planId: selected.id, planName: selected.name,
                config: item.kind === 'package' ? item.columns.map(([key, label]) => `${label}: ${selected[key]}`).join(' · ') : `${quantity} GB`,
                months, quantity, contractMonths, unitPrice, discount: rate, vat, addons,
                baseMonthly: rounded(baseMonthly, qd), addonMonthly: rounded(addonMonthly, 1n),
                beforeDiscount: rounded(grossBase + addonMonthly * period * qd, qd),
                discountAmount: rounded(grossBase * BigInt(rate) + addonDiscount * period * qd, qd * 100n),
                subtotal, total, tax: vat === null ? null : total - subtotal,
                trial: trial(item, item.kind === 'package' ? selected.id : '') };
        } catch (error) {
            return { valid: false, error: error.message };
        }
    };
    const quoteText = (value, formatPrice) => {
        if (!value?.valid) return '';
        const item = product(value.productId);
        const lines = [
            `VNPT Cloud · ${value.productName} · ${value.planName}.`,
            value.config + (item.kind === 'package' ? ` · Số gói: ${value.quantity}.` : '.'),
            `Thanh toán trước ${value.months} tháng${value.contractMonths ? `; hợp đồng ${value.contractMonths} tháng` : ''}.`,
            `Đơn giá gói chính: ${formatPrice(value.unitPrice)}/${item.kind === 'package' ? 'gói' : 'GB'}/tháng, chưa VAT.`,
            ...value.addons.map(addon => `${addon.label}: ${addon.quantity} ${addon.unit} × ${formatPrice(addon.price)}/${addon.unit}/tháng, chưa VAT${addon.discount ? `; giảm ${addon.discount}% theo kỳ` : '; tính nguyên đơn giá'}.`),
            `Ưu đãi theo kỳ trên gói chính: ${value.discount}%.`,
            `Tổng trước VAT: ${formatPrice(value.subtotal)}.`,
            value.vat === null ? 'Báo giá chưa bao gồm VAT; chưa chọn tỷ lệ VAT.' : `VAT ${value.vat}% (mức đã chọn): ${formatPrice(value.tax)}. Tổng thanh toán: ${formatPrice(value.total)}.`,
            ...(value.addons.length ? ['Số lượng tài nguyên bổ sung là tổng mua thêm cho toàn bộ cấu hình.'] : []),
            `Nguồn: ${catalog.document}, trang ${item.sourcePages.join(', ')}.`
        ];
        return lines.join('\n');
    };
    window.KDOL_CLOUD_PRICING = { product, defaults, discount, trial, quote, quoteText };
})();
