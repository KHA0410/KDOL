/* Standard templates use document-format-rules.json. The remaining source
   templates explicitly retain their supplied formatting pending migration. */
window.KDOL_DOCUMENT_TYPES = [
    { id: 'quotation', name: 'Báo giá', subtitle: 'QĐ 289 · Thể thức VNPT', paper: 'A4', typography: 'Times New Roman · 13 pt', formKey: 'form', formatOverrides: { body: { lineSpacing: 1 } },
        model: window.KDOL_QUOTATION, template: window.KDOL_QUOTE_TEMPLATE },
    { id: 'payment-notice', name: 'Thông báo thanh toán', subtitle: 'Mẫu TBCK 2026', paper: 'Letter', typography: 'Times New Roman', formKey: 'noticeForm', formatPolicy: 'preserve-source',
        model: window.KDOL_PAYMENT_NOTICE, template: window.KDOL_PAYMENT_NOTICE_TEMPLATE },
    { id: 'payment-proposal', name: 'Tờ trình hẹn thanh toán', subtitle: 'Thanh toán sau lắp đặt · KHDN BRCĐ', paper: 'A4', typography: 'Times New Roman', formKey: 'proposalForm', formatPolicy: 'preserve-source',
        model: window.KDOL_PAYMENT_PROPOSAL, template: window.KDOL_PAYMENT_PROPOSAL_TEMPLATE }
].map(window.KDOL_DOCUMENT_FORMAT.registerDocumentType);
