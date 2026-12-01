/* Calculations and exports for the QĐ 289 quotation. No customer data leaves the browser. */
(function (root) {
    'use strict';
    const money = value => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
    const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
    const today = () => {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(part => [part.type, part.value]));
        return `${parts.year}-${parts.month}-${parts.day}`;
    };
    const blankLine = () => ({ description: '', unit: 'Gói', quantity: 1, unitPrice: '', taxRate: 10, priceBasis: 'excluded', note: '', wired: false });
    function defaults() {
        return { salesUnit: 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG', unitCode: 'CSKH', quoteNumber: '', documentCode: 'BG', date: today(), subject: '', customerName: '', customerAddress: '',
            installationAddresses: '', omitInstallationAddress: false, framework: false, taxCode: '', recipientName: '', recipientPhone: '', recipientEmail: '',
            contactName: '', contactPhone: '', contactEmail: '', validDays: 30, territory: 'TP. Hồ Chí Minh', nationwideReference: '',
            archiveUnit: 'VT, ĐVBH', archiveOfficer: '', signingPrefix: 'TUQ.', signerTitle: 'PHÓ GIÁM ĐỐC', directorUnit: '', directorName: '', extraNotes: '', lines: [blankLine()] };
    }
    function calculateLine(line) {
        const quantity = Number(line.quantity), price = Number(line.unitPrice), rate = Number(line.taxRate);
        if (line.quantity === '' || line.unitPrice === '' || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price < 0
            || ![0, 5, 8, 10].includes(rate) || !['included', 'excluded'].includes(line.priceBasis)) return null;
        const inputTotal = quantity * price;
        const net = Math.round(line.priceBasis === 'included' ? inputTotal * 100 / (100 + rate) : inputTotal);
        const tax = line.priceBasis === 'included' ? Math.round(inputTotal) - net : Math.round(net * rate / 100);
        const gross = net + tax;
        if (![net, tax, gross].every(Number.isSafeInteger)) return null;
        return { quantity, unitPrice: line.priceBasis === 'included' ? price * 100 / (100 + rate) : price, rate, net, tax, gross };
    }
    function totals(form) {
        let net = 0, tax = 0;
        const taxes = new Map();
        for (const line of form.lines) {
            const result = calculateLine(line);
            if (!result) return null;
            net += result.net; tax += result.tax;
            taxes.set(result.rate, (taxes.get(result.rate) || 0) + result.tax);
        }
        if (![net, tax, net + tax].every(Number.isSafeInteger)) return null;
        return { net, tax, gross: net + tax, taxes: [...taxes].sort((a, b) => a[0] - b[0]).map(([rate, amount]) => ({ rate, amount })) };
    }
    function validate(form) {
        const errors = [];
        const fields = { salesUnit: 'Đơn vị bán hàng', unitCode: 'Mã đơn vị', quoteNumber: 'Số báo giá', archiveUnit: 'Đơn vị lưu văn bản', subject: 'Sản phẩm, dịch vụ hoặc giải pháp',
            customerName: 'Kính gửi', customerAddress: 'Địa chỉ giao dịch', taxCode: 'Mã số thuế', recipientName: 'Tên người nhận',
            recipientPhone: 'Điện thoại người nhận', recipientEmail: 'Email người nhận', contactName: 'Tên đầu mối VNPT',
            contactPhone: 'Điện thoại đầu mối', contactEmail: 'Email VNPT', signerTitle: 'Chức danh người ký', directorName: 'Họ tên người ký' };
        for (const [key, label] of Object.entries(fields)) if (!String(form[key] ?? '').trim()) errors.push({ field: key, message: `Vui lòng nhập ${label.toLocaleLowerCase('vi')}.` });
        if (!documentCode(form)) errors.push({ field: 'documentCode', message: 'Vui lòng nhập ký hiệu văn bản sau dấu /.' });
        for (const key of ['recipientEmail', 'contactEmail']) {
            if (form[key] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form[key])) errors.push({ field: key, message: 'Địa chỉ email chưa hợp lệ.' });
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !Number.isFinite(Date.parse(form.date))
            || new Date(form.date + 'T00:00:00Z').toISOString().slice(0, 10) !== form.date) errors.push({ field: 'date', message: 'Ngày báo giá chưa hợp lệ.' });
        if (!Number.isInteger(Number(form.validDays)) || Number(form.validDays) <= 0) errors.push({ field: 'validDays', message: 'Hiệu lực phải là số ngày nguyên dương.' });
        if (!['TP. Hồ Chí Minh', 'toàn quốc'].includes(form.territory)) errors.push({ field: 'territory', message: 'Vui lòng chọn địa bàn báo giá.' });
        if (form.territory === 'toàn quốc' && !form.nationwideReference.trim()) errors.push({ field: 'nationwideReference', message: 'Nhập văn bản hướng dẫn áp dụng toàn quốc hoặc triển khai đa điểm theo mẫu.' });
        if (!form.omitInstallationAddress && form.lines.some(line => line.wired) && !form.framework && !form.installationAddresses.trim()) errors.push({ field: 'installationAddresses', message: 'Dịch vụ có dây cần địa chỉ lắp đặt; nhiều địa chỉ nhập mỗi địa chỉ một dòng.' });
        if (!form.lines.length) errors.push({ field: 'lines', message: 'Báo giá cần ít nhất một dòng nội dung.' });
        form.lines.forEach((line, index) => {
            if (!line.description.trim() || !line.unit.trim() || !calculateLine(line)) errors.push({ field: `line-${index}`, message: `Dòng ${index + 1}: cần nội dung, đơn vị tính, số lượng lớn hơn 0 và đơn giá không âm hợp lệ.` });
        });
        if (form.lines.length && !totals(form) && !errors.some(error => error.field.startsWith('line-'))) errors.push({ field: 'lines', message: 'Tổng tiền vượt giới hạn tính toán.' });
        return errors;
    }
    function fill(template, values, encode) {
        return template.replace(/\{\{(\w+)\}\}/g, (_, key) => encode(values[key] ?? '', key));
    }
    const xmlText = value => escape(value).replace(/\r?\n/g, '</w:t><w:br/><w:t xml:space="preserve">');
    const htmlText = value => escape(value).replace(/\r?\n/g, '<br>');
    const htmlField = (value, key) => `<span data-quote-field="${key}">${htmlText(value)}</span>`;
    // The focus marker is visible only on screen; it cannot change the printed PDF.
    const previewFocusCss = '@media screen{.quote-preview-active{background:#dbeafe;outline:2px solid #2563eb;outline-offset:2px;border-radius:2px;box-decoration-break:clone;-webkit-box-decoration-break:clone}.quote-preview-active:empty{display:inline-block;min-width:1.5ch;min-height:1em;vertical-align:baseline}}@media print{.quote-empty-anchor{display:none}}';
    const documentCode = form => String(form.documentCode ?? 'BG').trim().replace(/^\/+/, '').trim();
    let headerMeasureContext;
    function headerUnit(form, template) {
        const text = String(form.salesUnit || '');
        const layout = template.salesUnitLayout;
        if (!headerMeasureContext && root.document) headerMeasureContext = root.document.createElement('canvas').getContext('2d');
        if (headerMeasureContext) headerMeasureContext.font = `bold ${layout.fontPoints}pt "Times New Roman", Times, serif`;
        // Browser font metrics match the rendered text. Native Word fits long runs
        // to the same width; the fallback also supports exports without a DOM.
        const measured = headerMeasureContext ? headerMeasureContext.measureText(text).width * 0.75 : text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').length * layout.fontPoints * 0.65;
        const available = layout.widthTwips / 20;
        const width = Math.min(available, measured);
        const scale = measured > available ? available / measured : 1;
        return {
            html: `<span data-quote-field="salesUnit" style="display:inline-block;white-space:nowrap;text-align:left;width:${width.toFixed(3)}pt"><span style="display:inline-block;white-space:pre;font-weight:bold;text-decoration:underline;transform-origin:left center;transform:scaleX(${scale.toFixed(6)})">${htmlText(text)}</span></span>`,
            xml: scale < 1 ? `<w:fitText w:val="${layout.widthTwips}"/>` : ''
        };
    }
    function values(form) {
        const [year, month, day] = String(form.date).split('-');
        const addresses = form.installationAddresses.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
        const signingPrefix = String(form.signingPrefix ?? 'TUQ.').trim();
        return { ...form, documentCode: documentCode(form), year, month, day, total: money(totals(form)?.gross ?? 0),
            archiveUnit: String(form.archiveUnit ?? 'VT, ĐVBH').trim(), archiveOfficer: String(form.archiveOfficer || '').trim() || form.contactName,
            signingPrefix: signingPrefix ? signingPrefix + ' ' : '',
            installationSummary: addresses.length > 1 ? 'Theo phụ lục địa chỉ lắp đặt / sử dụng đính kèm.' : addresses[0] || (form.framework ? 'Theo chính sách khung; xác định khi triển khai.' : 'Không áp dụng đối với dịch vụ không có dây.'),
            extraNotes: form.extraNotes.trim(),
            territory: form.territory === 'toàn quốc' && form.nationwideReference.trim() ? `toàn quốc (theo ${form.nationwideReference.trim()})` : form.territory };
    }
    function lineValues(line, index) {
        const result = calculateLine(line);
        return { ...line, index: index + 1, quantity: result ? money(result.quantity) : '—', unitPrice: result ? money(Math.round(result.unitPrice)) : '—', amount: result ? money(result.net) : '—' };
    }
    function annex(form, xml) {
        if (form.omitInstallationAddress) return '';
        const addresses = form.installationAddresses.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
        if (addresses.length < 2) return '';
        if (!xml) return '<section class="quote-annex" data-quote-field="installationAddresses"><h2>PHỤ LỤC ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG</h2><p>Kèm theo báo giá số ' + htmlText(form.quoteNumber) + '/' + htmlText(documentCode(form)) + '-VNPT.TPHCM-' + htmlText(form.unitCode) + '</p>' + addresses.map((address, i) => '<p>' + (i + 1) + '. ' + htmlText(address) + '</p>').join('') + '</section>';
        const p = text => '<w:p><w:r><w:rPr><w:color w:val="000000"/></w:rPr><w:t xml:space="preserve">' + xmlText(text) + '</w:t></w:r></w:p>';
        return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + p('PHỤ LỤC ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG') + p(`Kèm theo báo giá số ${form.quoteNumber}/${documentCode(form)}-VNPT.TPHCM-${form.unitCode}`) + addresses.map((address, i) => p(`${i + 1}. ${address}`)).join('');
    }
    function visibleTemplate(source, form, xml) {
        if (!form.omitInstallationAddress) return source;
        const paragraphs = xml ? /<w:p\b[^>]*>[\s\S]*?<\/w:p>/g : /<p\b[^>]*>[\s\S]*?<\/p>/g;
        return source.replace(paragraphs, paragraph => paragraph.includes('{{installationSummary}}') ? '' : paragraph);
    }
    function preview(form, template) {
        const rows = form.lines.map((line, i) => fill(template.lineHtml, lineValues(line, i), htmlField).replace(/^<tr\b/, `<tr data-quote-row="${i}"`)).join('');
        const taxes = (totals(form)?.taxes || []).map(tax => fill(template.taxHtml, { rate: tax.rate, taxAmount: money(tax.amount) }, htmlField).replace(/^<tr\b/, `<tr data-quote-tax-rate="${tax.rate}"`)).join('');
        const fields = values(form);
        const header = headerUnit(form, template);
        // Replace each template token once; user content is escaped and never interpreted as a token.
        const extraNote = form.extraNotes.trim() ? fill(template.extraNoteHtml, fields, htmlField) : '<span data-quote-field="extraNotes" class="quote-empty-anchor" aria-hidden="true"></span>';
        const body = visibleTemplate(template.html, form, false).replace(/\{\{(\w+)\}\}/g, (_, key) => ({ ROWS: rows, TAXES: taxes, ANNEX: annex(form, false), EXTRA_NOTE: extraNote, HEADER_SALES_UNIT: header.html })[key] ?? htmlField(fields[key] ?? '', key));
        return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escape(filename(form)) + '</title><style>' + template.css + previewFocusCss + '</style></head><body><main class="quote-paper">' + body + '</main></body></html>';
    }
    function documentEntries(form, template) {
        const errors = validate(form);
        if (errors.length) throw new Error(errors[0].message);
        const rows = form.lines.map((line, i) => fill(template.lineXml, lineValues(line, i), xmlText)).join('');
        const taxes = totals(form).taxes.map(tax => fill(template.taxXml, { rate: tax.rate, taxAmount: money(tax.amount) }, xmlText)).join('');
        const fields = values(form);
        const header = headerUnit(form, template);
        const extraNote = form.extraNotes.trim() ? fill(template.extraNoteXml, fields, xmlText) : '';
        const xml = visibleTemplate(template.entries['word/document.xml'], form, true).replace(/\{\{(\w+)\}\}/g, (_, key) => ({ ROWS: rows, TAXES: taxes, ANNEX: annex(form, true), EXTRA_NOTE: extraNote, SALES_UNIT_FIT: header.xml })[key] ?? xmlText(fields[key]));
        return { ...template.entries, 'word/document.xml': xml };
    }
    // A standard, uncompressed ZIP container: DOCX stays native and editable in Word.
    function zip(entries) {
        const encoder = new TextEncoder(), chunks = [], central = [];
        let offset = 0, count = 0, centralLength = 0;
        function header(length) { const bytes = new Uint8Array(length); return { bytes, view: new DataView(bytes.buffer) }; }
        function crc32(bytes) {
            let crc = 0xffffffff;
            for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
            return (crc ^ 0xffffffff) >>> 0;
        }
        for (const [path, text] of Object.entries(entries)) {
            const name = encoder.encode(path), data = encoder.encode(text), crc = crc32(data);
            const local = header(30), directory = header(46);
            local.view.setUint32(0, 0x04034b50, true); local.view.setUint16(4, 20, true); local.view.setUint16(6, 0x800, true);
            local.view.setUint16(12, 33, true); local.view.setUint32(14, crc, true); local.view.setUint32(18, data.length, true); local.view.setUint32(22, data.length, true); local.view.setUint16(26, name.length, true);
            directory.view.setUint32(0, 0x02014b50, true); directory.view.setUint16(4, 20, true); directory.view.setUint16(6, 20, true); directory.view.setUint16(8, 0x800, true);
            directory.view.setUint16(14, 33, true); directory.view.setUint32(16, crc, true); directory.view.setUint32(20, data.length, true); directory.view.setUint32(24, data.length, true); directory.view.setUint16(28, name.length, true); directory.view.setUint32(42, offset, true);
            chunks.push(local.bytes, name, data); central.push(directory.bytes, name);
            offset += 30 + name.length + data.length; centralLength += 46 + name.length; count++;
        }
        const end = header(22);
        end.view.setUint32(0, 0x06054b50, true); end.view.setUint16(8, count, true); end.view.setUint16(10, count, true); end.view.setUint32(12, centralLength, true); end.view.setUint32(16, offset, true);
        const output = new Uint8Array(offset + centralLength + 22);
        let position = 0;
        for (const chunk of [...chunks, ...central, end.bytes]) { output.set(chunk, position); position += chunk.length; }
        return output;
    }
    function filename(form) { return ('Bao_gia_' + (form.quoteNumber || form.customerName || 'VNPT') + '_' + form.date).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 150); }
    function safeFilename(value, fallback) {
        const clean = name => String(name ?? '').normalize('NFC').trim().replace(/(?:\.(?:docx|pdf))+$/i, '')
            .replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, '_').slice(0, 150).replace(/[. ]+$/, '');
        const name = clean(value) || clean(fallback) || 'Van_ban';
        return /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? '_' + name : name;
    }
    const api = { defaults, blankLine, calculateLine, totals, validate, preview, documentEntries, zip, filename, safeFilename, money, escape,
        render: { fill, xmlText, htmlText, htmlField, previewFocusCss } };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.KDOL_QUOTATION = api;
})(globalThis);
