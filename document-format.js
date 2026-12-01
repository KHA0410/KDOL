/* Shared format contract. Business content and editable field values stay in each model. */
(function (root) {
    'use strict';
    const rules = typeof module === 'object' && module.exports ? require('./document-format-rules.json') : root.KDOL_DOCUMENT_FORMAT_RULES;
    function freeze(value) {
        if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
        return value;
    }
    freeze(rules);
    function merge(base, overrides) {
        const result = JSON.parse(JSON.stringify(base));
        for (const [key, value] of Object.entries(overrides || {})) {
            if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Khóa cấu hình không hợp lệ.');
            result[key] = value && typeof value === 'object' && !Array.isArray(value) ? merge(result[key] || {}, value) : value;
        }
        return result;
    }
    function validateProfile(profile) {
        const issues = [];
        const within = (value, range) => Number.isFinite(value) && value >= range[0] && value <= range[1];
        if (profile.page.paper !== rules.page.paper) issues.push('Khổ giấy phải là A4.');
        if (!['portrait', 'landscape'].includes(profile.page.orientation)) issues.push('Hướng giấy chưa hợp lệ.');
        if (profile.page.widthMm !== rules.page.widthMm || profile.page.heightMm !== rules.page.heightMm) issues.push('Kích thước A4 phải là 210 × 297 mm.');
        for (const side of Object.keys(rules.marginRangesMm)) if (!within(profile.marginsMm[side], rules.marginRangesMm[side])) issues.push(`Lề ${side} nằm ngoài khoảng quy định.`);
        if (profile.font.family !== rules.font.family || profile.font.color !== rules.font.color) issues.push('Phông chữ phải là Times New Roman, màu đen.');
        if (!within(profile.body.sizePt, rules.body.sizeRangePt) || !within(profile.body.lineSpacing, rules.body.lineSpacingRange)
            || !Number.isFinite(profile.body.afterPt) || profile.body.afterPt < rules.body.minAfterPt || !rules.body.allowedFirstLineMm.includes(profile.body.firstLineMm)
            || profile.body.align !== rules.body.align) issues.push('Định dạng đoạn nội dung nằm ngoài quy định.');
        for (const [name, role] of Object.entries(rules.roles)) {
            if (!profile.roles[name] || !within(profile.roles[name].sizePt, role.sizeRangePt)) issues.push(`Cỡ chữ của ${name} nằm ngoài quy định.`);
            for (const flag of ['bold', 'italic', 'uppercase', 'align']) if (flag in role && profile.roles[name]?.[flag] !== role[flag]) issues.push(`Kiểu chữ của ${name} khác quy định.`);
        }
        if (!within(profile.signature.clearanceMm, rules.signature.clearanceRangeMm)) issues.push('Vùng ký phải từ 45 đến 50 mm.');
        if (!within(profile.pageNumber.sizePt, rules.pageNumber.sizeRangePt) || profile.pageNumber.position !== 'top-center' || !profile.pageNumber.hideFirstPage
            || profile.pageNumber.bold || profile.pageNumber.italic || profile.pageNumber.start !== 1 || profile.pageNumber.numerals !== 'arabic') issues.push('Số trang phải ở giữa lề trên, ẩn trang đầu.');
        return issues;
    }
    function profile(overrides) {
        const value = merge(rules, overrides);
        const issues = validateProfile(value);
        if (issues.length) throw new Error(issues.join(' '));
        return freeze(value);
    }
    function documentDate(value) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
        if (!match || !Number.isFinite(Date.parse(value)) || new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) !== value) return { year: '', month: '', day: '' };
        const month = Number(match[2]);
        return { year: match[1], month: rules.date.padMonths.includes(month) ? String(month).padStart(2, '0') : String(month), day: String(Number(match[3])).padStart(2, '0') };
    }
    function documentNumber(value) {
        const number = String(value ?? '').trim();
        return rules.numbering.padBelowTen && /^\d+$/.test(number) && Number(number) < 10 ? number.padStart(2, '0') : number;
    }
    function inspectGeometry(template) {
        const page = /@page\s*\{\s*size:\s*([\d.]+)(pt|mm)\s+([\d.]+)(pt|mm);\s*margin:([^;}]+)/.exec(template.css || '');
        if (!page) return ['Mẫu chưa cung cấp kích thước và lề trang để đối chiếu.'];
        const mm = (value, unit) => Number(value) * (unit === 'pt' ? 25.4 / 72 : 1);
        const dimensions = [mm(page[1], page[2]), mm(page[3], page[4])].sort((a, b) => a - b);
        const issues = [];
        if (Math.abs(dimensions[0] - 210) > 0.2 || Math.abs(dimensions[1] - 297) > 0.2) issues.push('Khổ giấy của mẫu khác A4.');
        const margins = [...page[5].matchAll(/([\d.]+)(pt|mm)/g)];
        if (margins.length !== 4) return [...issues, 'Cần khai báo đủ bốn lề trang.'];
        ['top', 'right', 'bottom', 'left'].forEach((side, index) => {
            const value = mm(margins[index][1], margins[index][2]), range = rules.marginRangesMm[side];
            if (value < range[0] - 0.1 || value > range[1] + 0.1) issues.push(`Lề ${side} của mẫu khác quy định.`);
        });
        return issues;
    }
    function registerDocumentType(definition) {
        if (!definition.id || !definition.model || !definition.template) throw new Error('Loại văn bản thiếu mã, mô hình hoặc mẫu.');
        const settings = profile(definition.formatOverrides);
        const preserve = definition.formatPolicy === 'preserve-source';
        if (!preserve && definition.formatPolicy && definition.formatPolicy !== 'standard') throw new Error('Chính sách thể thức không hợp lệ.');
        const issues = inspectGeometry(definition.template);
        if (!preserve && (definition.template.formatStandard !== rules.id || issues.length)) throw new Error(`Mẫu ${definition.id} chưa được chuẩn hóa: ${issues.join(' ') || 'Thiếu phiên bản bộ thể thức.'}`);
        return { ...definition, paper: preserve ? definition.paper : settings.page.paper,
            typography: preserve ? definition.typography : `${settings.font.family} · ${settings.body.sizePt} pt`,
            format: freeze({ standardId: rules.id, version: rules.version, policy: preserve ? 'preserve-source' : 'standard', settings, geometryIssues: issues }) };
    }
    const api = { rules, profile, validateProfile, documentDate, documentNumber, inspectGeometry, registerDocumentType };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.KDOL_DOCUMENT_FORMAT = api;
})(globalThis);
