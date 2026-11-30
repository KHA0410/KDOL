/* Register document types here; each model owns its fields, validation and template. */
window.KDOL_DOCUMENT_TYPES = [
    { id: 'quotation', name: 'Báo giá', subtitle: 'Mẫu KHTCDN · QĐ 289', paper: 'A4', typography: 'Times New Roman · 13 pt', formKey: 'form',
        model: window.KDOL_QUOTATION, template: window.KDOL_QUOTE_TEMPLATE },
    { id: 'payment-notice', name: 'Thông báo thanh toán', subtitle: 'Mẫu TBCK 2026', paper: 'Letter', typography: 'Times New Roman', formKey: 'noticeForm',
        model: window.KDOL_PAYMENT_NOTICE, template: window.KDOL_PAYMENT_NOTICE_TEMPLATE },
    { id: 'payment-proposal', name: 'Tờ trình hẹn thanh toán', subtitle: 'Thanh toán sau lắp đặt · KHDN BRCĐ', paper: 'A4', typography: 'Times New Roman', formKey: 'proposalForm',
        model: window.KDOL_PAYMENT_PROPOSAL, template: window.KDOL_PAYMENT_PROPOSAL_TEMPLATE }
];
