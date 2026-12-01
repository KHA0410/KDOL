/* Payment notice model and exports; document layout comes from the supplied DOCX. */
(function (root) {
    'use strict';
    const shared = typeof module === 'object' && module.exports ? require('./quotation-core.js') : root.KDOL_QUOTATION;
    const { fill, xmlText, htmlField, previewFocusCss } = shared.render;
    const bankDetails = Object.freeze({
        beneficiaryName: 'VNPT THÀNH PHỐ HỒ CHÍ MINH',
        beneficiaryTaxCode: '0300954529',
        bankAccount: '1058561111',
        bankName: 'Ngân Hàng TMCP Ngoại Thương Việt Nam (VCB) CN TP.Hồ Chí Minh'
    });
    function defaults() {
        return { documentNumber: '', date: shared.defaults().date, serviceName: '', customerName: '', customerAddress: '', taxCode: '', contractNumber: '',
            paymentCode: '', customerPaymentPhone: '', archiveOfficer: '', eofficeNumber: '',
            signingAuthority: 'TUQ. GIÁM ĐỐC TT CSKH', signerTitle: 'PHÓ GIÁM ĐỐC', signerName: 'Nguyễn Đặng Anh Tuấn',
            contactName: '', contactPhone: '', contactEmail: '', customAmountWords: false, amountWords: '',
            lines: [{ ...shared.blankLine(), priceBasis: 'included' }] };
    }
    function amountInWords(amount) {
        if (!Number.isSafeInteger(amount) || amount < 0) return '';
        if (!amount) return 'Không đồng chẵn';
        const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
        const scales = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];
        const groups = [];
        for (let value = amount; value; value = Math.floor(value / 1000)) groups.push(value % 1000);
        const words = [];
        for (let i = groups.length - 1; i >= 0; i--) {
            const group = groups[i];
            if (!group) continue;
            const hundreds = Math.floor(group / 100), tens = Math.floor(group / 10) % 10, units = group % 10;
            const full = hundreds > 0 || i < groups.length - 1;
            if (full) words.push(digits[hundreds], 'trăm');
            if (tens > 1) words.push(digits[tens], 'mươi');
            else if (tens === 1) words.push('mười');
            else if (units && full) words.push('lẻ');
            if (units) words.push(units === 1 && tens > 1 ? 'mốt' : units === 5 && tens > 0 ? 'lăm' : digits[units]);
            if (scales[i]) words.push(scales[i]);
        }
        const text = words.join(' ') + ' đồng chẵn';
        return text[0].toLocaleUpperCase('vi') + text.slice(1);
    }
    function validate(form) {
        const errors = [];
        const required = { documentNumber: 'số thông báo', serviceName: 'dịch vụ cần thanh toán', customerName: 'tên khách hàng', customerAddress: 'địa chỉ giao dịch',
            taxCode: 'mã số thuế', contractNumber: 'số hợp đồng', paymentCode: 'mã thanh toán / username', customerPaymentPhone: 'điện thoại phụ trách thanh toán',
            contactName: 'tên nhân viên liên hệ', contactPhone: 'điện thoại liên hệ', contactEmail: 'email liên hệ', signingAuthority: 'dòng ủy quyền ký', signerTitle: 'chức danh người ký', signerName: 'họ tên người ký' };
        for (const [field, name] of Object.entries(required)) if (!String(form[field] ?? '').trim()) errors.push({ field, message: `Vui lòng nhập ${name}.` });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !Number.isFinite(Date.parse(form.date)) || new Date(form.date + 'T00:00:00Z').toISOString().slice(0, 10) !== form.date) errors.push({ field: 'date', message: 'Ngày thông báo chưa hợp lệ.' });
        if (form.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail)) errors.push({ field: 'contactEmail', message: 'Email liên hệ chưa hợp lệ.' });
        if (form.customAmountWords && !form.amountWords.trim()) errors.push({ field: 'amountWords', message: 'Nhập số tiền bằng chữ hoặc dùng cách đọc tự động.' });
        if (!form.lines.length) errors.push({ field: 'lines', message: 'Cần ít nhất một khoản thanh toán.' });
        form.lines.forEach((line, index) => {
            if (!line.description.trim() || !shared.calculateLine(line)) errors.push({ field: `line-${index}`, message: `Khoản ${index + 1}: nhập nội dung, số lượng và đơn giá hợp lệ.` });
        });
        const total = shared.totals(form);
        if (!total || total.gross <= 0) errors.push({ field: 'lines', message: 'Tổng thanh toán phải lớn hơn 0 và trong giới hạn tính toán.' });
        return errors;
    }
    function values(form) {
        const { year, month, day } = shared.format.documentDate(form.date);
        const total = shared.totals(form)?.gross;
        return { ...form, ...bankDetails, documentNumber: shared.format.documentNumber(form.documentNumber), day, month, year, total: total === undefined ? '—' : shared.money(total),
            amountWords: form.customAmountWords ? form.amountWords : amountInWords(total), archiveOfficer: form.archiveOfficer.trim() || form.contactName };
    }
    function lineValues(line) {
        const result = shared.calculateLine(line);
        return { description: line.description, amount: result ? shared.money(result.gross) : '—' };
    }
    function preview(form, template) {
        const lines = form.lines.map((line, index) => fill(template.lineHtml, lineValues(line), htmlField).replace(/^<p\b/, `<p data-quote-row="${index}"`)).join('');
        const fields = values(form);
        const body = template.html.replace(/\{\{(\w+)\}\}/g, (_, key) => key === 'LINES' ? lines : htmlField(fields[key] ?? '', key));
        return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + shared.escape(filename(form)) + '</title><style>' + template.css + previewFocusCss + '</style></head><body><main class="quote-paper">' + body + '</main></body></html>';
    }
    function documentEntries(form, template) {
        const errors = validate(form);
        if (errors.length) throw new Error(errors[0].message);
        const lines = form.lines.map(line => fill(template.lineXml, lineValues(line), xmlText)).join('');
        const fields = values(form);
        const xml = template.entries['word/document.xml'].replace(/\{\{(\w+)\}\}/g, (_, key) => key === 'LINES' ? lines : xmlText(fields[key] ?? ''));
        return { ...template.entries, 'word/document.xml': xml };
    }
    function filename(form) { return ('Thong_bao_thanh_toan_' + (form.documentNumber || 'VNPT') + '_' + form.date).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 150); }
    const api = { defaults, bankDetails, amountInWords, validate, preview, documentEntries, filename };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.KDOL_PAYMENT_NOTICE = api;
})(globalThis);
