/* Internet Leased Line: giá công bố theo VB 327, độc lập với Fiber và VAT dịch vụ khác. */
(() => {
    const catalog = window.KDOL_LEASED_LINE;
    const number = (value, label, minimum = 0, integer = false) => {
        if (value === null || value === undefined || typeof value === 'boolean' || String(value).trim() === '') throw new Error(`Vui lòng nhập ${label}.`);
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed < minimum || (integer && !Number.isSafeInteger(parsed))) throw new Error(`${label} không hợp lệ.`);
        return parsed;
    };
    const money = value => {
        if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new Error('Số tiền vượt phạm vi tính toán.');
        return value;
    };
    const period = value => {
        const months = number(value, 'kỳ thanh toán', 1, true);
        if (months > 12) throw new Error('Kỳ thanh toán phải từ 1 đến 12 tháng.');
        return months;
    };
    const channelPrice = (speedValue, kind, monthValue) => {
        const speed = number(speedValue, 'băng thông (Mbps)', 1);
        const months = period(monthValue);
        if (!['domestic', 'international'].includes(kind)) throw new Error('Loại kênh không hợp lệ.');
        const derivedPeriod = !catalog.periods.includes(months);
        const price = plan => money(plan[kind][months] ?? plan[kind][1] * months);
        const plans = catalog.plans;
        const exact = plans.find(plan => plan.speedMbps === speed);
        if (exact) return { amount: price(exact), method: 'table', speed, months, derivedPeriod };
        const highest = plans[plans.length - 1];
        if (speed > highest.speedMbps) return {
            amount: money(price(highest) / highest.speedMbps * speed),
            method: 'extrapolated', speed, months, derivedPeriod, lower: highest.speedMbps
        };
        const upperIndex = plans.findIndex(plan => plan.speedMbps > speed);
        const lower = plans[upperIndex - 1], upper = plans[upperIndex];
        if (!lower || !upper) throw new Error('Chưa có giá cho băng thông này.');
        return {
            amount: money(price(lower) + (price(upper) - price(lower))
                / (upper.speedMbps - lower.speedMbps) * (speed - lower.speedMbps)),
            method: 'interpolated', speed, months, derivedPeriod, lower: lower.speedMbps, upper: upper.speedMbps
        };
    };
    const defaults = () => ({
        mode: 'international', internationalMbps: 10, domesticMbps: 100,
        months: 1, commitment: 0, setupFee: '', includedIp: 'ipv4',
        ipv4Blocks: 0, ipv6Subnets: 0,
        billingMode: 'monthly', startDate: '', endDate: ''
    });
    const shortPeriod = (startValue, endValue) => {
        const date = (value, label) => {
            if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) throw new Error(`Vui lòng nhập ${label} hợp lệ.`);
            const parsed = new Date(value + 'T00:00:00.000Z');
            if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`${label} không hợp lệ.`);
            return parsed;
        };
        const start = date(startValue, 'ngày bắt đầu'), end = date(endValue, 'ngày kết thúc');
        if (end < start) throw new Error('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
        // Calendar days in UTC avoid daylight-saving/timezone changes in date-only input.
        const days = Math.round((end - start) / 86400000) + 1;
        const monthDistance = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
        const monthEnd = new Date(start.getTime());
        monthEnd.setUTCMonth(start.getUTCMonth() + 1, 0);
        const daysInMonth = monthEnd.getUTCDate();
        const crossMonth = monthDistance > 0;
        if (crossMonth && (monthDistance !== 1 || days >= 30)) throw new Error('Kênh ngắn ngày qua hai tháng liên tiếp phải dưới 30 ngày.');
        if (!crossMonth && days >= daysInMonth) throw new Error('Thời gian thuê đã tròn tháng. Vui lòng chọn Theo tháng.');
        const denominator = crossMonth ? 30 : daysInMonth;
        const tiers = [
            { from: 1, to: Math.min(days, 2), days: Math.min(days, 2), denominator: 10 },
            { from: 3, to: Math.min(days, 10), days: Math.max(0, Math.min(days - 2, 8)), denominator: 20 },
            { from: 11, to: Math.min(days, 14), days: Math.max(0, Math.min(days - 10, 4)), denominator: 25 },
            { from: 15, to: days, days: Math.max(0, days - 14), denominator }
        ].filter(tier => tier.days > 0);
        const hundredths = tiers.slice(0, 3).reduce((sum, tier) => sum + tier.days * 100 / tier.denominator, 0);
        const numerator = hundredths * denominator + Math.max(0, days - 14) * 100;
        const divisor = 100 * denominator;
        return { startDate: startValue, endDate: endValue, days, daysInMonth, crossMonth, denominator, tiers, numerator, divisor, factor: numerator / divisor };
    };
    const quote = options => {
        try {
            if (!['domestic', 'international', 'combined'].includes(options.mode)) throw new Error('Vui lòng chọn loại kết nối.');
            const billingMode = options.billingMode ?? 'monthly';
            if (!['monthly', 'short'].includes(billingMode)) throw new Error('Hình thức thuê không hợp lệ.');
            const isShort = billingMode === 'short';
            const rental = isShort ? shortPeriod(options.startDate, options.endDate) : null;
            const months = isShort ? 1 : period(options.months);
            const commitment = isShort ? 0 : number(options.commitment, 'thời gian cam kết', 0, true);
            if (![0, 3, 6, 12].includes(commitment)) throw new Error('Thời gian cam kết không hợp lệ.');
            const vat = 10;
            if (!['ipv4', 'ipv6'].includes(options.includedIp)) throw new Error('Vui lòng chọn loại IP đi kèm.');
            const channels = [];
            let internationalSpeed = null;
            if (options.mode !== 'domestic') {
                const price = channelPrice(options.internationalMbps, 'international', months);
                internationalSpeed = price.speed;
                channels.push({ ...price, kind: 'international', label: 'Kênh quốc tế' });
            }
            if (options.mode !== 'international') {
                const speed = number(options.domesticMbps, 'băng thông trong nước (Mbps)', 1);
                const bundled = options.mode === 'combined' && (speed <= 100 || (speed <= 300 && speed / internationalSpeed <= 40));
                const price = bundled
                    ? { speed, months, amount: money(speed * catalog.bundledDomesticUnitPrice * months), method: 'bundled' }
                    : channelPrice(speed, 'domestic', months);
                channels.push({ ...price, kind: 'domestic', label: 'Kênh trong nước' });
            }
            const channelMonthlyTotal = isShort ? money(channels.reduce((sum, channel) => sum + channel.amount, 0)) : null;
            if (isShort) {
                for (const channel of channels) {
                    channel.monthlyAmount = channel.amount;
                    channel.amount = money(channel.monthlyAmount * rental.numerator / rental.divisor);
                }
            }
            // The document does not specify additional-IP pricing for short rentals.
            // User confirmed: short-rental totals cover channels and setup; quote extra IP separately.
            const ipv4Blocks = isShort ? 0 : number(options.ipv4Blocks, 'số block IPv4 mua thêm', 0, true);
            const ipv6Subnets = isShort ? 0 : number(options.ipv6Subnets, 'số subnet IPv6 mua thêm', 0, true);
            const ipv4Monthly = money(Math.min(ipv4Blocks, 4) * catalog.ipv4FirstBlockPrice + Math.max(ipv4Blocks - 4, 0) * catalog.ipv4LaterBlockPrice);
            const ipv6Monthly = money(ipv6Subnets * catalog.ipv6SubnetPrice);
            const ipMonthly = money(ipv4Monthly + ipv6Monthly);
            const ipTotal = money(ipMonthly * months);
            const setupIncluded = !isShort && (months >= 3 || commitment >= 3);
            let setupFee = 0;
            if (!setupIncluded) {
                setupFee = number(options.setupFee, 'mức phí hòa mạng', 0, true);
                if (!catalog.setupFees.includes(setupFee)) throw new Error('Phí hòa mạng phải là một trong các mức 1–5 triệu đồng.');
            }
            const channelTotal = money(channels.reduce((sum, channel) => sum + channel.amount, 0));
            const subtotal = money(channelTotal + ipTotal + setupFee);
            const total = Math.round(money(subtotal * (100 + vat) / 100));
            return {
                valid: true, channels, months, commitment, vat, includedIp: options.includedIp,
                billingMode, rental, channelMonthlyTotal,
                additionalIpSeparate: isShort,
                shortTiers: isShort ? rental.tiers.map(tier => ({ ...tier, amount: money(channelMonthlyTotal * tier.days / tier.denominator) })) : [],
                ipv4Blocks, ipv6Subnets, ipv4Monthly, ipv6Monthly, ipMonthly, ipTotal,
                setupIncluded, setupFee, channelTotal, subtotal: Math.round(subtotal),
                tax: total - Math.round(subtotal), total
            };
        } catch (error) {
            return { valid: false, error: error.message };
        }
    };
    window.KDOL_LEASED_LINE_PRICING = { defaults, channelPrice, shortPeriod, quote };
})();
