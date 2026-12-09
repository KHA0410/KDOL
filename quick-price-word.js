/* Editable Word export for the customer price sheet. Everything is generated in the browser. */
(function (root) {
    'use strict';
    const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
        .replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);
    const run = (value, { bold = false, color = '1E293B', size = 21 } = {}) =>
        `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:color w:val="${color}"/><w:sz w:val="${size}"/>${bold ? '<w:b/>' : ''}</w:rPr>`
        + String(value ?? '').split('\n').map((part, index) => `${index ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(part)}</w:t>`).join('') + '</w:r>';
    const paragraph = (value, options = {}) => `<w:p><w:pPr>${options.keepNext ? '<w:keepNext/>' : ''}`
        + (options.after === undefined ? '' : `<w:spacing w:after="${options.after}"/>`)
        + (options.align ? `<w:jc w:val="${options.align}"/>` : '')
        + (options.shade ? `<w:shd w:fill="${options.shade}"/>` : '')
        + '</w:pPr>' + run(value, options) + '</w:p>';
    function widths(group) {
        const count = root.KDOL_QUICK_PRICE.tableColumns(group).length;
        if (group.service === 'Internet doanh nghiệp') return [2000, 1400, 1300, 2600, 2780];
        if (group.service === 'Camera') return [3000, 2600, 2200, 2280];
        if (group.service === 'Internet gia đình' && group.label.includes('Kèm di động')) return [2500, 5200, 2380];
        if (group.service === 'Internet gia đình') {
            const prices = count - 3;
            const name = prices === 3 ? 1450 : prices === 2 ? 1600 : 1700;
            const speed = prices === 3 ? 1200 : prices === 2 ? 1300 : 1350;
            const benefits = prices === 3 ? 2600 : prices === 2 ? 3500 : 4600;
            const price = Math.floor((10080 - name - speed - benefits) / prices);
            return [name, speed, benefits, ...Array.from({ length: prices }, (_, index) => index === prices - 1 ? 10080 - name - speed - benefits - price * (prices - 1) : price)];
        }
        return [3000, 4800, 2280];
    }
    function cell(value, width, { header = false, shade = '', price = false, emphasis = false } = {}) {
        return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${shade ? `<w:shd w:fill="${shade}"/>` : ''}</w:tcPr>`
            + paragraph(value, { bold: header || price || emphasis, color: header ? 'FFFFFF' : price ? '07569F' : '1E293B', size: header ? 20 : 21, align: price ? 'right' : '', after: 0 }) + '</w:tc>';
    }
    function table(group) {
        const columns = root.KDOL_QUICK_PRICE.tableColumns(group), sizes = widths(group), rows = root.KDOL_QUICK_PRICE.tableRows(group);
        const rowXml = (values, index, header = false) => `<w:tr>${header ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}`
            + values.map((value, column) => cell(value, sizes[column], { header, shade: header ? '143672' : index % 2 ? 'FFFFFF' : 'F8FBFF',
                price: !header && (group.service === 'Internet gia đình' && !group.label.includes('Kèm di động') ? column >= 3 : column === values.length - 1),
                emphasis: !header && group.service === 'Internet gia đình' && !group.label.includes('Kèm di động') && column < 2 })).join('') + '</w:tr>';
        return '<w:tbl><w:tblPr><w:tblW w:w="10080" w:type="dxa"/><w:tblLayout w:type="fixed"/>'
            + '<w:tblCellMar><w:top w:w="85" w:type="dxa"/><w:left w:w="85" w:type="dxa"/><w:bottom w:w="85" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar>'
            + '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="BDCDE2"/><w:left w:val="single" w:sz="4" w:color="BDCDE2"/><w:bottom w:val="single" w:sz="4" w:color="BDCDE2"/><w:right w:val="single" w:sz="4" w:color="BDCDE2"/><w:insideH w:val="single" w:sz="4" w:color="BDCDE2"/><w:insideV w:val="single" w:sz="4" w:color="BDCDE2"/></w:tblBorders></w:tblPr>'
            + `<w:tblGrid>${sizes.map(width => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>`
            + rowXml(columns, 0, true) + rows.map((row, index) => rowXml(row.cells, index)).join('') + '</w:tbl>';
    }
    function topTable(contact) {
        return '<w:tbl><w:tblPr><w:tblW w:w="10080" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>'
            + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(side => `<w:${side} w:val="nil"/>`).join('')
            + '</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="6200"/><w:gridCol w:w="3880"/></w:tblGrid><w:tr>'
            + '<w:tc><w:tcPr><w:tcW w:w="6200" w:type="dxa"/></w:tcPr>'
            + paragraph('BẢNG GIÁ DỊCH VỤ VNPT', { bold: true, color: '07569F', size: 30, after: 0 }) + '</w:tc>'
            + '<w:tc><w:tcPr><w:tcW w:w="3880" w:type="dxa"/></w:tcPr>'
            + paragraph(contact ? `Liên hệ: ${contact}` : '', { bold: true, color: '07569F', size: 19, align: 'right', after: 0 }) + '</w:tc>'
            + '</w:tr></w:tbl>';
    }
    function documentXml(pages, customer = '', contact = '') {
        if (!pages?.length) throw new Error('Chưa chọn gói cho bảng giá.');
        const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
        const body = pages.map((page, pageIndex) => (pageIndex ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '')
            + topTable(contact) + paragraph('', { after: 70 })
            + (customer ? paragraph(`Khách hàng: ${customer}`, { after: 90 }) : '')
            + paragraph(`Ngày lập: ${date}`, { after: 180 })
            + page.map(group => paragraph(group.label, { bold: true, color: '07569F', size: 24, shade: 'E6F1FB', keepNext: true, after: 30 })
                + (group.term ? paragraph(group.term, { color: '334155', size: 18, shade: 'E6F1FB', keepNext: true, after: 110 }) : '')
                + table(group) + paragraph('', { after: 100 })).join('')).join('');
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body
            + '<w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="450" w:footer="450"/></w:sectPr>'
            + '</w:body></w:document>';
    }
    function footerXml() {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            + '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="right"/></w:pPr>'
            + run('Trang ', { bold: true, color: '07569F', size: 19 })
            + '<w:fldSimple w:instr="PAGE"><w:r><w:rPr><w:b/><w:color w:val="07569F"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'
            + run('/', { bold: true, color: '07569F', size: 19 })
            + '<w:fldSimple w:instr="NUMPAGES"><w:r><w:rPr><w:b/><w:color w:val="07569F"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'
            + '</w:p></w:ftr>';
    }
    function zip(entries) {
        const encoder = new TextEncoder(), chunks = [], central = [];
        let offset = 0, centralLength = 0;
        const header = length => { const bytes = new Uint8Array(length); return { bytes, view: new DataView(bytes.buffer) }; };
        const crc32 = bytes => {
            let crc = 0xffffffff;
            for (const byte of bytes) { crc ^= byte; for (let index = 0; index < 8; index++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
            return (crc ^ 0xffffffff) >>> 0;
        };
        for (const [path, source] of Object.entries(entries)) {
            const name = encoder.encode(path), data = encoder.encode(source), crc = crc32(data);
            const local = header(30), directory = header(46);
            local.view.setUint32(0, 0x04034b50, true); local.view.setUint16(4, 20, true); local.view.setUint16(6, 0x800, true);
            local.view.setUint16(12, 33, true); local.view.setUint32(14, crc, true); local.view.setUint32(18, data.length, true); local.view.setUint32(22, data.length, true); local.view.setUint16(26, name.length, true);
            directory.view.setUint32(0, 0x02014b50, true); directory.view.setUint16(4, 20, true); directory.view.setUint16(6, 20, true); directory.view.setUint16(8, 0x800, true);
            directory.view.setUint16(14, 33, true); directory.view.setUint32(16, crc, true); directory.view.setUint32(20, data.length, true); directory.view.setUint32(24, data.length, true); directory.view.setUint16(28, name.length, true); directory.view.setUint32(42, offset, true);
            chunks.push(local.bytes, name, data); central.push(directory.bytes, name);
            offset += 30 + name.length + data.length; centralLength += 46 + name.length;
        }
        const end = header(22), count = Object.keys(entries).length;
        end.view.setUint32(0, 0x06054b50, true); end.view.setUint16(8, count, true); end.view.setUint16(10, count, true); end.view.setUint32(12, centralLength, true); end.view.setUint32(16, offset, true);
        const output = new Uint8Array(offset + centralLength + 22);
        let position = 0;
        for (const chunk of [...chunks, ...central, end.bytes]) { output.set(chunk, position); position += chunk.length; }
        return output;
    }
    function bytes(pages, customer = '', contact = '') {
        return zip({
            '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>',
            '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
            'word/document.xml': documentXml(pages, customer, contact),
            'word/_rels/document.xml.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>',
            'word/footer1.xml': footerXml()
        });
    }
    function download(pages, customer = '', contact = '') {
        const blob = new Blob([bytes(pages, customer, contact)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = 'bang-gia-vnpt.docx';
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    root.KDOL_QUICK_PRICE_WORD = Object.freeze({ bytes, download });
})(globalThis);
