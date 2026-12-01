/* Payment deferral proposal; all native document formatting comes from its source. */
(function (root) {
    'use strict';
    const shared = typeof module === 'object' && module.exports ? require('./quotation-core.js') : root.KDOL_QUOTATION;
    const { xmlText, htmlField, previewFocusCss } = shared.render;
    function defaults() {
        return { documentNumber: '', unitCode: '', salesUnit: '', date: shared.defaults().date,
            customerName: '', taxCode: '', installationAddresses: '', servicePackage: '', transactionCode: '',
            reason: '', amount: '', installationDate: '', paymentDate: '', customerPaymentContact: '', salesResponsible: '',
            archiveUnit: '', archiveOfficer: '', eofficeNumber: '', signerTitle: 'TỔ TRƯỞNG / CHT', signerName: '' };
    }
    function validDate(value) {
        return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
            && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
    }
    function validate(form) {
        const errors = [];
        const required = { documentNumber: 'số tờ trình', unitCode: 'mã tổ / cửa hàng', salesUnit: 'tên tổ / cửa hàng',
            customerName: 'tên khách hàng', taxCode: 'mã số thuế', installationAddresses: 'địa chỉ lắp đặt', servicePackage: 'dịch vụ / gói cước đăng ký',
            transactionCode: 'mã giao dịch', reason: 'lý do đề xuất', customerPaymentContact: 'tên và số điện thoại khách hàng thanh toán',
            salesResponsible: 'nhân viên bán hàng chịu trách nhiệm thanh toán', signerTitle: 'chức danh người ký', signerName: 'họ tên người ký' };
        for (const [field, name] of Object.entries(required)) if (!String(form[field] ?? '').trim()) errors.push({ field, message: `Vui lòng nhập ${name}.` });
        for (const [field, name] of [['date', 'Ngày tờ trình'], ['installationDate', 'Ngày dự kiến hoàn tất lắp đặt'], ['paymentDate', 'Ngày khách hàng cam kết thanh toán']]) {
            if (!validDate(form[field])) errors.push({ field, message: name + ' chưa hợp lệ.' });
        }
        if (String(form.amount).trim() === '' || !Number.isSafeInteger(Number(form.amount)) || Number(form.amount) <= 0) errors.push({ field: 'amount', message: 'Nhập số tiền thanh toán lớn hơn 0, làm tròn đến đồng.' });
        return errors;
    }
    function displayDate(value) { return validDate(value) ? value.split('-').reverse().join('/') : ''; }
    function values(form) {
        const { year, month, day } = shared.format.documentDate(form.date);
        return { ...form, documentNumber: shared.format.documentNumber(form.documentNumber), day, month, year, amount: String(form.amount).trim() !== '' && Number.isSafeInteger(Number(form.amount)) ? shared.money(Number(form.amount)) : '',
            installationDate: displayDate(form.installationDate), paymentDate: displayDate(form.paymentDate), archiveUnit: form.archiveUnit.trim() || form.salesUnit };
    }
    function preview(form, template) {
        const fields = values(form);
        const body = template.html.replace(/\{\{(\w+)\}\}/g, (_, key) => htmlField(fields[key] ?? '', key));
        return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + shared.escape(filename(form)) + '</title><style>' + template.css + previewFocusCss + '</style></head><body><main class="quote-paper">' + body + '</main></body></html>';
    }
    function documentEntries(form, template) {
        const errors = validate(form);
        if (errors.length) throw new Error(errors[0].message);
        const fields = values(form);
        return { ...template.entries, 'word/document.xml': template.entries['word/document.xml'].replace(/\{\{(\w+)\}\}/g, (_, key) => xmlText(fields[key] ?? '')) };
    }
    function filename(form) { return ('To_trinh_hen_thanh_toan_' + (form.documentNumber || 'VNPT') + '_' + form.date).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 150); }
    const api = { defaults, validate, preview, documentEntries, filename };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.KDOL_PAYMENT_PROPOSAL = api;
})(globalThis);
