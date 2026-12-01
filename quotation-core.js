/* Calculations and exports for the QĐ 289 quotation. No customer data leaves the browser. */
(function (root) {
    'use strict';
    const documentFormat = typeof module === 'object' && module.exports ? require('./document-format.js') : root.KDOL_DOCUMENT_FORMAT;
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
            contactName: '', contactPhone: '', contactEmail: '', contactUnit: 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG', validDays: 30, territory: 'TP. Hồ Chí Minh', nationwideReference: '',
            archiveUnit: 'TH, KDOL', archiveOfficer: '', archiveCopies: 1, signingPrefix: 'TUQ.', signerTitle: 'PHÓ GIÁM ĐỐC', directorUnit: '', directorName: '', extraNotes: '', lines: [blankLine()] };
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
            recipientPhone: 'Điện thoại người nhận', contactName: 'Tên đầu mối VNPT',
            contactPhone: 'Điện thoại đầu mối', contactEmail: 'Email VNPT', signerTitle: 'Chức danh người ký', directorName: 'Họ tên người ký' };
        for (const [key, label] of Object.entries(fields)) if (!String(form[key] ?? '').trim()) errors.push({ field: key, message: `Vui lòng nhập ${label.toLocaleLowerCase('vi')}.` });
        if (!documentCode(form)) errors.push({ field: 'documentCode', message: 'Vui lòng nhập ký hiệu văn bản sau dấu /.' });
        for (const key of ['recipientEmail', 'contactEmail']) {
            const email = String(form[key] ?? '').trim();
            if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push({ field: key, message: 'Địa chỉ email chưa hợp lệ.' });
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !Number.isFinite(Date.parse(form.date))
            || new Date(form.date + 'T00:00:00Z').toISOString().slice(0, 10) !== form.date) errors.push({ field: 'date', message: 'Ngày báo giá chưa hợp lệ.' });
        if (!Number.isInteger(Number(form.validDays)) || Number(form.validDays) <= 0) errors.push({ field: 'validDays', message: 'Hiệu lực phải là số ngày nguyên dương.' });
        if (!Number.isInteger(Number(form.archiveCopies ?? 1)) || Number(form.archiveCopies ?? 1) < 1) errors.push({ field: 'archiveCopies', message: 'Số bản lưu phải là số nguyên dương.' });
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
    function headerUnit(form) {
        const text = String(form.salesUnit || '').trim();
        const wrapped = /^TRUNG TÂM\s+CHĂM SÓC KHÁCH HÀNG$/iu.test(text) ? text.replace(/^(TRUNG TÂM)\s+/iu, '$1\n') : text;
        return {
            text: wrapped,
            html: `<span data-quote-field="salesUnit" style="white-space:normal">${htmlText(wrapped)}</span>`,
            xml: xmlText(wrapped)
        };
    }
    function values(form) {
        const { year, month, day } = documentFormat.documentDate(form.date);
        const addresses = form.installationAddresses.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
        const signingPrefix = String(form.signingPrefix ?? 'TUQ.').trim();
        return { ...form, quoteNumber: documentFormat.documentNumber(form.quoteNumber), documentCode: documentCode(form), year, month, day, total: money(totals(form)?.gross ?? 0),
            archiveUnit: String(form.archiveUnit ?? 'TH, KDOL').trim(), archiveOfficer: String(form.archiveOfficer || '').trim() || form.contactName,
            archiveCopies: form.archiveCopies ?? 1,
            recipientEmail: String(form.recipientEmail ?? '').trim(),
            contactUnit: String(form.contactUnit ?? 'TRUNG TÂM CHĂM SÓC KHÁCH HÀNG').trim(),
            signingPrefix: signingPrefix ? signingPrefix + ' ' : '',
            installationSummary: addresses.length > 1 ? 'Theo phụ lục địa chỉ lắp đặt / sử dụng đính kèm.' : addresses[0] || (form.framework ? 'Theo chính sách khung; xác định khi triển khai.' : 'Không áp dụng đối với dịch vụ không có dây.'),
            extraNotes: form.extraNotes.trim(),
            territory: form.territory === 'toàn quốc' && form.nationwideReference.trim() ? `toàn quốc (theo ${form.nationwideReference.trim()})` : form.territory };
    }
    function lineValues(line, index) {
        const result = calculateLine(line);
        return { ...line, index: index + 1, quantity: result ? money(result.quantity) : '—', unitPrice: result ? money(Math.round(result.unitPrice)) : '—', amount: result ? money(result.net) : '—' };
    }
    function ruleParts(form, template, xml) {
        if (!headerMeasureContext && root.document) headerMeasureContext = root.document.createElement('canvas').getContext('2d');
        const make = (role, text, available, size) => {
            if (headerMeasureContext) headerMeasureContext.font = `bold ${size}pt "Times New Roman", Times, serif`;
            const measured = Math.max(...String(text).split(/\r?\n/).map(line => headerMeasureContext ? headerMeasureContext.measureText(line).width * 15 : line.length * size * 10));
            const width = Math.round(Math.min(measured, available) * documentFormat.rules.headerRules[role].lengthRatio);
            const indent = Math.round((available - width) / 2);
            const after = role === 'documentSubject' ? 8 : 3;
            return xml ? `<w:p><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="4" w:color="000000" w:space="0"/></w:pBdr><w:spacing w:before="0" w:after="${after * 20}" w:line="20" w:lineRule="exact"/><w:ind w:left="${indent}" w:right="${indent}"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>`
                : `<p class="quote-rule" aria-hidden="true" style="width:${width / 20}pt;margin:0 auto ${after}pt;height:1pt;line-height:1pt;font-size:1pt;text-indent:0;border-bottom:0.5pt solid #000">&nbsp;</p>`;
        };
        const layout = template.ruleLayout;
        return { ISSUER_RULE: make('issuingOrganization', headerUnit(form).text, layout.issuerWidthTwips, 12), MOTTO_RULE: make('nationalMotto', 'Độc lập - Tự do - Hạnh phúc', layout.mottoWidthTwips, 13), SUBJECT_RULE: make('documentSubject', 'Về việc cung cấp ' + form.subject, layout.bodyWidthTwips, 14) };
    }
    function annex(form, xml, template) {
        if (form.omitInstallationAddress) return '';
        const addresses = form.installationAddresses.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
        if (addresses.length < 2) return '';
        const { year, month, day } = documentFormat.documentDate(form.date);
        const reference = `Kèm theo báo giá số ${documentFormat.documentNumber(form.quoteNumber)}/${documentCode(form)}-VNPT.TPHCM-${form.unitCode} ngày ${day} tháng ${month} năm ${year} của ${form.salesUnit}`;
        if (!xml) return '<section class="quote-annex" data-quote-field="installationAddresses"><p style="text-align:center;text-indent:0;font-size:14pt;font-weight:bold;break-after:avoid">Phụ lục</p><h2 style="text-indent:0;break-after:avoid">ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG</h2><p class="quote-annex-reference">' + htmlText(reference) + '</p>' + addresses.map((address, i) => '<p style="text-indent:0">' + (i + 1) + '. ' + htmlText(address) + '</p>').join('') + '</section>';
        const p = (text, align = 'left', bold = false, italic = false, size = 13) => `<w:p><w:pPr>${bold ? '<w:keepNext/>' : ''}<w:spacing w:before="0" w:after="120" w:line="276" w:lineRule="auto"/><w:ind w:left="0" w:firstLine="0"/><w:jc w:val="${align}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b w:val="${bold ? 1 : 0}"/><w:i w:val="${italic ? 1 : 0}"/><w:color w:val="000000"/><w:sz w:val="${size * 2}"/></w:rPr><w:t xml:space="preserve">${xmlText(text)}</w:t></w:r></w:p>`;
        const boundary = template.sectionXml.replace(/(<w:pgSz\b)/, '<w:type w:val="nextPage"/>$1');
        return '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr>' + boundary + '</w:pPr></w:p>' + p('Phụ lục', 'center', true, false, 14) + p('ĐỊA CHỈ LẮP ĐẶT / SỬ DỤNG', 'center', true, false, 14) + p(reference, 'center', false, true) + addresses.map((address, i) => p(`${i + 1}. ${address}`)).join('');
    }
    function visibleTemplate(source, form, xml) {
        if (!form.omitInstallationAddress) return source;
        const paragraphs = xml ? /<w:p\b[^>]*>[\s\S]*?<\/w:p>/g : /<p\b[^>]*>[\s\S]*?<\/p>/g;
        return source.replace(paragraphs, paragraph => paragraph.includes('{{installationSummary}}') ? '' : paragraph);
    }
    function updatePreviewLineSpacing(doc, template) {
        // Always measure the single-spaced document first, so shortening the
        // form can return it to 1.0 and zoom cannot change the chosen spacing.
        const html = doc?.documentElement;
        if (!html) return 1;
        html.dataset.quoteLineSpacing = '1';
        html.dataset.quoteMeasuring = 'true';
        try {
            const paper = doc.querySelector('.quote-paper');
            if (!paper) return 1;
            const box = paper.getBoundingClientRect();
            const style = doc.defaultView.getComputedStyle(paper);
            const width = parseFloat(style.width);
            const scale = width > 0 ? box.width / width : 1;
            if (!(scale > 0)) return 1;
            const paddingTop = parseFloat(style.paddingTop) || 0;
            let bottom = box.top + paddingTop * scale;
            for (const block of paper.children) {
                // An installation annex has its own pages, independently of whether
                // the quotation itself fits a page.
                if (block.classList.contains('quote-annex')) continue;
                const margin = parseFloat(doc.defaultView.getComputedStyle(block).marginBottom) || 0;
                bottom = Math.max(bottom, block.getBoundingClientRect().bottom + margin * scale);
            }
            const settings = template.formatProfile || documentFormat.rules;
            const available = (settings.page.heightMm - settings.marginsMm.top - settings.marginsMm.bottom) * 96 / 25.4;
            const height = (bottom - box.top) / scale - paddingTop;
            const spacing = height > available + 1 ? 1.5 : 1;
            html.dataset.quoteLineSpacing = String(spacing);
            return spacing;
        } finally {
            delete html.dataset.quoteMeasuring;
        }
    }
    function nativeLineSpacing(entries, spacing) {
        const line = spacing === 1.5 ? 360 : 240;
        const paragraph = /<w:p\b[^>]*>[\s\S]*?<\/w:p>/g;
        const replaceSpacing = xml => xml.replace(/(<w:spacing\b[^>]*\bw:line=")[^"]+"/g, (_, prefix) => prefix + line + '"');
        return { ...entries,
            'word/document.xml': entries['word/document.xml'].replace(paragraph, p => /<w:pStyle\b[^>]*\bw:val="KDOLBody"/.test(p) ? replaceSpacing(p) : p),
            'word/styles.xml': entries['word/styles.xml'].replace(/<w:style\b[^>]*\bw:styleId="KDOLBody"[^>]*>[\s\S]*?<\/w:style>/g, replaceSpacing) };
    }
    function preview(form, template) {
        const rows = form.lines.map((line, i) => fill(template.lineHtml, lineValues(line, i), htmlField).replace(/^<tr\b/, `<tr data-quote-row="${i}"`)).join('');
        const taxes = (totals(form)?.taxes || []).map(tax => fill(template.taxHtml, { rate: tax.rate, taxAmount: money(tax.amount) }, htmlField).replace(/^<tr\b/, `<tr data-quote-tax-rate="${tax.rate}"`)).join('');
        const fields = values(form);
        const header = headerUnit(form, template);
        // Replace each template token once; user content is escaped and never interpreted as a token.
        const extraNote = form.extraNotes.trim() ? fill(template.extraNoteHtml, fields, htmlField) : '<span data-quote-field="extraNotes" class="quote-empty-anchor" aria-hidden="true"></span>';
        const special = { ROWS: rows, TAXES: taxes, ANNEX: annex(form, false, template), EXTRA_NOTE: extraNote, HEADER_SALES_UNIT: header.html, ...ruleParts(form, template, false) };
        const body = visibleTemplate(template.html, form, false).replace(/\{\{(\w+)\}\}/g, (_, key) => special[key] ?? htmlField(fields[key] ?? '', key));
        return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escape(filename(form)) + '</title><style>' + template.css + previewFocusCss + '</style></head><body><main class="quote-paper">' + body + '</main></body></html>';
    }
    function documentEntries(form, template, options = {}) {
        const errors = validate(form);
        if (errors.length) throw new Error(errors[0].message);
        const rows = form.lines.map((line, i) => fill(template.lineXml, lineValues(line, i), xmlText)).join('');
        const taxes = totals(form).taxes.map(tax => fill(template.taxXml, { rate: tax.rate, taxAmount: money(tax.amount) }, xmlText)).join('');
        const fields = values(form);
        const header = headerUnit(form, template);
        const extraNote = form.extraNotes.trim() ? fill(template.extraNoteXml, fields, xmlText) : '';
        const appendix = annex(form, true, template);
        const section = appendix ? template.sectionXml.replace(/<w:titlePg[^>]*\/>/, '<w:titlePg w:val="0"/>') : template.sectionXml;
        const special = { ROWS: rows, TAXES: taxes, ANNEX: appendix, SECTION: section, EXTRA_NOTE: extraNote, HEADER_SALES_UNIT_XML: header.xml, ...ruleParts(form, template, true) };
        const xml = visibleTemplate(template.entries['word/document.xml'], form, true).replace(/\{\{(\w+)\}\}/g, (_, key) => special[key] ?? xmlText(fields[key]));
        return nativeLineSpacing({ ...template.entries, 'word/document.xml': xml }, options.lineSpacing);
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
    const api = { defaults, blankLine, calculateLine, totals, validate, preview, documentEntries, updatePreviewLineSpacing, zip, filename, safeFilename, money, escape, format: documentFormat,
        render: { fill, xmlText, htmlText, htmlField, previewFocusCss } };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.KDOL_QUOTATION = api;
})(globalThis);
