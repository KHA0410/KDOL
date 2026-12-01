(function () {
    'use strict';
    const core = window.KDOL_QUOTATION;
    let sequence = 0;
    let previewResizeObserver;
    let restorePrintTitle;
    const makeLine = data => ({ ...core.blankLine(), ...data, key: ++sequence });
    Vue.createApp({
        data() {
            const form = core.defaults();
            form.lines = form.lines.map(makeLine);
            const noticeForm = window.KDOL_PAYMENT_NOTICE.defaults();
            noticeForm.lines = noticeForm.lines.map(makeLine);
            const proposalForm = window.KDOL_PAYMENT_PROPOSAL.defaults();
            return { form, noticeForm, proposalForm, documentTypes: window.KDOL_DOCUMENT_TYPES, documentType: 'quotation', packages: window.KDOL_QUOTE_CATALOG.build(window.KDOL_QUOTE_PLANS || []), service: '', query: '',
                selectedPackage: '', catalogStatus: 'Đang kiểm tra giá danh mục…', errors: [], message: '', previewReady: false,
                activePreview: null, previewScroll: { top: 0, left: 0 }, resetPreviewScroll: false, showExportMenu: false,
                previewZoom: 100, previewFit: false, quotationLineSpacing: 1, exportNames: {} };
        },
        computed: {
            currentDocument() { return this.documentTypes.find(type => type.id === this.documentType) || this.documentTypes[0]; },
            activeForm() { return this[this.currentDocument.formKey]; },
            suggestedFilename() { return this.currentDocument.model.filename(this.activeForm); },
            exportFilename: {
                get() { return this.exportNames[this.documentType] ?? this.suggestedFilename; },
                set(value) { this.exportNames[this.documentType] = value; }
            },
            outputFilename() { return core.safeFilename(this.exportFilename, this.suggestedFilename); },
            noticeAmountWords() { return window.KDOL_PAYMENT_NOTICE.amountInWords(core.totals(this.noticeForm)?.gross); },
            documentPackages() { return this.documentType === 'payment-proposal' ? this.packages.filter(plan => /^Internet/.test(plan.service)) : this.packages; },
            services() { return [...new Set(this.documentPackages.map(plan => plan.service))]; },
            matchingPackages() {
                const normalize = value => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
                const query = normalize(this.query.trim());
                const words = query.split(/\s+/).filter(Boolean);
                const matches = this.documentPackages.filter(plan => {
                    if (this.service && plan.service !== this.service) return false;
                    const searchable = normalize(plan.label + ' ' + plan.service);
                    return words.every(word => searchable.includes(word));
                });
                const rank = plan => normalize(plan.label).startsWith(query) ? 0 : normalize(plan.label).includes(query) ? 1 : 2;
                return query ? matches.sort((a, b) => rank(a) - rank(b)) : matches;
            },
            total() { return this.activeForm.lines ? core.totals(this.activeForm) : null; },
            previewHtml() { return this.currentDocument.model.preview(this.activeForm, this.currentDocument.template); },
            needsInstallation() { return !this.form.omitInstallationAddress && this.form.lines.some(line => line.wired) && !this.form.framework; }
        },
        watch: {
            documentType(next, previous) {
                restorePrintTitle?.();
                this.closeExportMenu();
                const sourceType = this.documentTypes.find(type => type.id === previous);
                const targetType = this.documentTypes.find(type => type.id === next);
                if (sourceType && targetType) {
                    const source = this[sourceType.formKey], target = this[targetType.formKey];
                    for (const key of ['customerName', 'customerAddress', 'taxCode', 'contactName', 'contactPhone', 'contactEmail', 'installationAddresses']) {
                        if (key in target && !target[key] && source[key]) target[key] = source[key];
                    }
                }
                this.activePreview = null;
                this.previewScroll = { top: 0, left: 0 };
                this.resetPreviewScroll = true;
                this.errors = [];
                this.message = '';
                this.selectedPackage = '';
                this.service = '';
                this.query = '';
            },
            service() { this.selectedPackage = ''; this.$refs.packageSearch?.closeSuggestions(); },
            query() { if (!this.matchingPackages.some(plan => plan.id === this.selectedPackage)) this.selectedPackage = ''; },
            previewHtml() {
                const frame = this.$refs.previewFrame?.contentWindow;
                if (!this.resetPreviewScroll && this.previewReady && frame) this.previewScroll = { top: frame.scrollY, left: frame.scrollX };
                this.previewReady = false;
            }
        },
        methods: {
            prepareQuotationLayout() {
                if (this.documentType !== 'quotation') return 1;
                const doc = this.$refs.previewFrame?.contentDocument;
                this.quotationLineSpacing = core.updatePreviewLineSpacing(doc, this.currentDocument.template);
                return this.quotationLineSpacing;
            },
            setPreviewZoom(value) {
                const next = Number(value);
                if (!Number.isFinite(next)) return;
                this.previewFit = false;
                this.previewZoom = Math.min(200, Math.max(25, Math.round(next)));
                this.applyPreviewZoom(true);
            },
            fitPreviewToWidth() {
                this.previewFit = true;
                this.applyPreviewZoom(true);
            },
            handlePreviewResize() {
                if (this.previewFit && this.previewReady) this.applyPreviewZoom(true);
            },
            applyPreviewZoom(preservePosition = false) {
                if (!this.previewReady) return;
                const frame = this.$refs.previewFrame?.contentWindow;
                const doc = frame?.document;
                const paper = doc?.querySelector('.quote-paper');
                if (!paper) return;
                const previousScale = parseFloat(frame.getComputedStyle(paper).zoom) || 1;
                const previousRect = paper.getBoundingClientRect();
                const centerX = Math.min(paper.offsetWidth, Math.max(0, (frame.innerWidth / 2 - previousRect.left) / previousScale));
                const centerY = Math.min(paper.offsetHeight, Math.max(0, (frame.innerHeight / 2 - previousRect.top) / previousScale));
                if (this.previewFit) {
                    this.previewZoom = Math.min(200, Math.max(25, Math.floor((doc.documentElement.clientWidth - 32) / paper.offsetWidth * 100)));
                }
                let style = doc.getElementById('quote-preview-zoom-style');
                if (!style) {
                    style = doc.createElement('style');
                    style.id = 'quote-preview-zoom-style';
                    style.textContent = '@media screen{.quote-paper{zoom:var(--kdol-preview-zoom,1)}}';
                    doc.head.append(style);
                }
                doc.documentElement.style.setProperty('--kdol-preview-zoom', String(this.previewZoom / 100));
                if (preservePosition) {
                    const rect = paper.getBoundingClientRect();
                    const scale = this.previewZoom / 100;
                    frame.scrollTo({ left: Math.max(0, frame.scrollX + rect.left + centerX * scale - frame.innerWidth / 2),
                        top: Math.max(0, frame.scrollY + rect.top + centerY * scale - frame.innerHeight / 2), behavior: 'auto' });
                }
                this.previewScroll = { top: frame.scrollY, left: frame.scrollX };
            },
            openExportMenu(last = false) {
                this.showExportMenu = true;
                this.$nextTick(() => {
                    const items = this.$refs.exportMenu?.querySelectorAll('[role="menuitem"]:not(:disabled)');
                    if (items?.length) items[last ? items.length - 1 : 0].focus();
                });
            },
            toggleExportMenu() {
                if (this.showExportMenu) this.closeExportMenu(true);
                else this.openExportMenu();
            },
            closeExportMenu(restoreFocus = false) {
                this.showExportMenu = false;
                if (restoreFocus) this.$refs.exportTrigger?.focus();
            },
            dismissExportMenu(event) {
                if (this.showExportMenu && !this.$refs.exportMenu?.contains(event.target)) this.closeExportMenu();
            },
            handleExportMenuKeys(event) {
                if (event.key === 'Escape' && this.showExportMenu) {
                    event.preventDefault(); event.stopPropagation(); this.closeExportMenu(true); return;
                }
                if (event.key === 'Tab' && this.showExportMenu) {
                    const controls = [...this.$refs.exportPopover.querySelectorAll('input, button:not(:disabled)')];
                    const index = controls.indexOf(document.activeElement);
                    const next = index + (event.shiftKey ? -1 : 1);
                    if (index >= 0 && next >= 0 && next < controls.length) {
                        event.preventDefault(); controls[next].focus();
                    } else {
                        this.closeExportMenu(true);
                        if (event.shiftKey) event.preventDefault();
                    }
                    return;
                }
                if (event.target.matches('input, .kdol-export-filename-reset')) return;
                if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
                if (!this.showExportMenu && !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
                event.preventDefault();
                if (!this.showExportMenu) { this.openExportMenu(event.key === 'ArrowUp'); return; }
                const items = [...this.$refs.exportMenu.querySelectorAll('[role="menuitem"]:not(:disabled)')];
                if (!items.length) return;
                const index = items.indexOf(document.activeElement);
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
                items[next].focus();
            },
            money: core.money,
            lineResult: core.calculateLine,
            hasError(field) { return this.errors.some(error => error.field === field); },
            followInput(event) {
                const input = event.target.closest('input, textarea, select');
                if (!input) return;
                const row = input.closest('[data-preview-row]');
                const field = input.dataset.previewField || input.id.replace(/^quote-/, '');
                if (!field) return;
                const label = input.labels?.[0];
                const name = input.getAttribute('aria-label') || (label ? [...label.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').replace(/\*/g, '').trim() : field);
                const index = row ? Number(row.dataset.previewRow) : null;
                this.activePreview = { field, row: index, label: (index === null ? '' : `Dòng ${index + 1} · `) + name };
                this.syncPreviewFocus(true);
            },
            previewSelector() {
                const active = this.activePreview;
                if (!active) return '';
                const field = active.field;
                if (this.documentType === 'payment-proposal') {
                    if (['service', 'search', 'package'].includes(field)) return '[data-quote-field="servicePackage"], [data-quote-field="amount"]';
                    if (field === 'date') return '[data-quote-field="day"], [data-quote-field="month"], [data-quote-field="year"]';
                    return /^[a-zA-Z]+$/.test(field) ? `[data-quote-field="${field}"]` : '';
                }
                if (this.documentType === 'payment-notice') {
                    if (['service', 'search', 'package'].includes(field)) return '.document-payment-lines';
                    if (['customAmountWords', 'amountWords'].includes(field)) return '[data-quote-field="amountWords"]';
                    if (active.row !== null) return `[data-quote-row="${active.row}"] [data-quote-field="${field === 'description' ? 'description' : 'amount'}"]`;
                }
                if (['service', 'search', 'package'].includes(field)) return '.quote-price-table';
                if (field === 'taxRate' && active.row !== null) {
                    const rate = Number(this.form.lines[active.row]?.taxRate);
                    return `[data-quote-tax-rate="${rate}"] [data-quote-field="rate"]`;
                }
                if (['wired', 'installationAddresses', 'framework', 'omitInstallationAddress'].includes(field)) {
                    if (this.form.omitInstallationAddress) return '';
                    const multiple = this.form.installationAddresses.split(/\r?\n/).filter(address => address.trim()).length > 1;
                    return `[data-quote-field="${multiple ? 'installationAddresses' : 'installationSummary'}"]`;
                }
                if (active.row !== null) {
                    const target = field === 'priceBasis' ? 'unitPrice' : field;
                    return `[data-quote-row="${active.row}"] [data-quote-field="${target}"]`;
                }
                if (field === 'date') return '[data-quote-field="day"], [data-quote-field="month"], [data-quote-field="year"]';
                if (field === 'nationwideReference') return '[data-quote-field="territory"]';
                return /^[a-zA-Z]+$/.test(field) ? `[data-quote-field="${field}"]` : '';
            },
            syncPreviewFocus(forceScroll = false) {
                if (!this.previewReady) return;
                const window = this.$refs.previewFrame?.contentWindow;
                const document = window?.document;
                if (!document) return;
                document.querySelectorAll('.quote-preview-active').forEach(element => element.classList.remove('quote-preview-active'));
                const selector = this.previewSelector();
                const targets = selector ? [...document.querySelectorAll(selector)] : [];
                if (!targets.length && this.activePreview?.row !== null && this.activePreview?.row !== undefined) {
                    const row = document.querySelector(`[data-quote-row="${this.activePreview.row}"]`);
                    if (row) targets.push(row);
                }
                if (!targets.length) return;
                targets.forEach(element => element.classList.add('quote-preview-active'));
                const rect = targets[0].getBoundingClientRect();
                const height = window.innerHeight;
                const width = window.innerWidth;
                const vertical = forceScroll || rect.top < 24 || rect.bottom > height - 24;
                const horizontal = rect.left < 24 || rect.right > width - 24;
                if (vertical || horizontal) {
                    const offset = rect.height > height * 0.6 ? 32 : Math.max(32, (height - rect.height) / 2);
                    const offsetX = rect.width > width * 0.8 ? 24 : Math.max(24, (width - rect.width) / 2);
                    window.scrollTo({ top: vertical ? Math.max(0, window.scrollY + rect.top - offset) : window.scrollY,
                        left: horizontal ? Math.max(0, window.scrollX + rect.left - offsetX) : window.scrollX, behavior: 'auto' });
                }
                this.previewScroll = { top: window.scrollY, left: window.scrollX };
            },
            onPreviewLoad() {
                const frame = this.$refs.previewFrame;
                const doc = frame?.contentDocument;
                const finish = () => {
                    if (!doc || frame.contentDocument !== doc) return;
                    this.previewReady = true;
                    const savedScroll = { ...this.previewScroll };
                    this.prepareQuotationLayout();
                    this.applyPreviewZoom();
                    const window = frame.contentWindow;
                    window.scrollTo(savedScroll.left, savedScroll.top);
                    doc.addEventListener('pointerdown', () => { this.closeExportMenu(); this.$refs.packageSearch?.closeSuggestions(); });
                    this.resetPreviewScroll = false;
                    this.syncPreviewFocus();
                };
                if (doc?.fonts?.status === 'loading') doc.fonts.ready.then(finish, finish);
                else finish();
            },
            focusError(field) {
                const element = document.getElementById('quote-' + field);
                if (element) { (element.querySelector('textarea, input, select') || element).focus(); element.scrollIntoView({ block: 'center' }); }
            },
            addPackage() {
                const selected = this.matchingPackages.find(plan => plan.id === this.selectedPackage);
                if (!selected) return;
                if (this.documentType === 'payment-proposal') {
                    const result = core.calculateLine({ ...core.blankLine(), ...selected });
                    if (!result) return;
                    this.proposalForm.servicePackage = selected.label;
                    this.proposalForm.amount = result.gross;
                    this.message = 'Đã điền gói ' + selected.label + ' và số tiền đã gồm VAT. Bạn có thể điều chỉnh theo giao dịch thực tế.';
                    return;
                }
                const line = makeLine(selected);
                const form = this.activeForm;
                if (form.lines.length === 1 && !form.lines[0].description.trim() && form.lines[0].unitPrice === '') form.lines.splice(0, 1, line);
                else form.lines.push(line);
                const subject = this.documentType === 'payment-notice' ? 'serviceName' : 'subject';
                if (!form[subject].trim()) form[subject] = selected.service;
                this.message = 'Đã thêm ' + selected.label + '. Bạn có thể chỉnh nội dung và giá trong dòng báo giá.';
            },
            selectSuggestedPackage(plan) { this.selectedPackage = plan.id; },
            closePackageSuggestions() { this.$refs.packageSearch?.closeSuggestions(); },
            resetExportFilename() { delete this.exportNames[this.documentType]; },
            addManual() {
                this.activeForm.lines.push(makeLine(this.documentType === 'payment-notice' ? { priceBasis: 'included' } : {}));
                this.$nextTick(() => this.focusError('line-' + (this.activeForm.lines.length - 1)));
            },
            moveLine(index, direction) {
                const lines = this.activeForm.lines;
                const destination = index + direction;
                if (!lines || !Number.isInteger(index) || ![-1, 1].includes(direction) || index < 0 || index >= lines.length || destination < 0 || destination >= lines.length) return;
                const [line] = lines.splice(index, 1);
                lines.splice(destination, 0, line);
                const active = this.activePreview;
                if (active?.row !== null && active?.row !== undefined) {
                    const row = active.row === index ? destination : active.row === destination ? index : active.row;
                    this.activePreview = { ...active, row, label: active.label.replace(/^Dòng \d+/, `Dòng ${row + 1}`) };
                } else {
                    this.activePreview = { field: 'description', row: destination, label: `Dòng ${destination + 1} · Nội dung` };
                }
                if (this.errors.length) this.errors = this.currentDocument.model.validate(this.activeForm);
                this.message = `Đã chuyển ${this.documentType === 'payment-notice' ? 'khoản' : 'dòng'} ${index + 1} đến vị trí ${destination + 1}.`;
                this.$nextTick(() => {
                    const row = document.getElementById('quote-line-' + destination);
                    const button = row?.querySelector(`[data-line-move="${direction < 0 ? 'up' : 'down'}"]:not(:disabled)`);
                    (button || row)?.focus({ preventScroll: true });
                    row?.querySelector('.kdol-quote-line-heading')?.scrollIntoView({ block: 'nearest' });
                });
            },
            removeLine(index) {
                this.activeForm.lines.splice(index, 1);
                if (!this.activeForm.lines.length) this.activeForm.lines.push(makeLine(this.documentType === 'payment-notice' ? { priceBasis: 'included' } : {}));
                if (this.activePreview?.row !== null && this.activePreview?.row !== undefined && this.activePreview.row >= index) {
                    const row = Math.min(Math.max(0, this.activePreview.row - (this.activePreview.row > index ? 1 : 0)), this.activeForm.lines.length - 1);
                    this.activePreview = { ...this.activePreview, row, label: this.activePreview.label.replace(/^Dòng \d+/, `Dòng ${row + 1}`) };
                }
            },
            check() {
                this.message = '';
                this.errors = this.currentDocument.model.validate(this.activeForm);
                if (!this.errors.length) return true;
                this.$nextTick(() => { this.$refs.errorSummary?.focus(); this.$refs.errorSummary?.scrollIntoView({ block: 'start' }); });
                return false;
            },
            async exportWord() {
                restorePrintTitle?.();
                this.closeExportMenu(true);
                if (!this.check()) return;
                await this.$nextTick();
                if (this.documentType === 'quotation' && !this.previewReady) {
                    this.message = 'Bản xem trước đang cập nhật, vui lòng xuất lại khi đã hiển thị xong.';
                    return;
                }
                try {
                    const options = { lineSpacing: this.prepareQuotationLayout() };
                    const bytes = core.zip(this.currentDocument.model.documentEntries(this.activeForm, this.currentDocument.template, options));
                    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
                    const url = URL.createObjectURL(blob), link = document.createElement('a');
                    link.href = url; link.download = this.outputFilename + '.docx';
                    document.body.append(link); link.click(); link.remove();
                    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
                    this.message = 'Đã xuất Word. Kiểm tra nội dung và thực hiện ký số, đóng dấu trước khi phát hành.';
                } catch (error) { this.message = 'Chưa xuất được Word: ' + error.message; }
            },
            exportPdf() {
                this.closeExportMenu(true);
                if (!this.check() || !this.previewReady) return;
                this.prepareQuotationLayout();
                this.message = 'Chọn “Lưu dưới dạng PDF” trong hộp thoại in; khổ ' + this.currentDocument.paper + ', tỉ lệ 100%, tắt đầu trang/chân trang.';
                restorePrintTitle?.();
                const frame = this.$refs.previewFrame.contentWindow;
                const frameDocument = frame.document;
                const pageTitle = document.title, frameTitle = frameDocument.title;
                let timer;
                const restore = () => {
                    document.title = pageTitle;
                    frameDocument.title = frameTitle;
                    window.removeEventListener('afterprint', restore);
                    frame.removeEventListener('afterprint', restore);
                    window.clearTimeout(timer);
                    if (restorePrintTitle === restore) restorePrintTitle = null;
                };
                restorePrintTitle = restore;
                document.title = frameDocument.title = this.outputFilename;
                window.addEventListener('afterprint', restore);
                frame.addEventListener('afterprint', restore);
                timer = window.setTimeout(restore, 60000);
                try { frame.focus(); frame.print(); }
                catch { restore(); this.message = 'Trình duyệt chưa mở được hộp thoại in. Hãy thử lại trên Chrome hoặc Edge.'; }
            },
            async loadCatalog() {
                const source = window.KDOL_DATA_SOURCE;
                if (!source) { this.catalogStatus = 'Danh mục cục bộ'; return; }
                const controller = new AbortController(), timeout = window.setTimeout(() => controller.abort(), 10000);
                try {
                    const response = await fetch(source.url + '/rest/v1/plans?select=*', { headers: { apikey: source.anonKey, Authorization: 'Bearer ' + source.anonKey }, signal: controller.signal });
                    if (!response.ok) throw new Error('Không tải được danh mục');
                    const plans = await response.json();
                    if (!Array.isArray(plans) || !plans.length) throw new Error('Danh mục trống');
                    this.packages = window.KDOL_QUOTE_CATALOG.build(plans);
                    this.selectedPackage = '';
                    this.catalogStatus = 'Đã cập nhật giá từ danh mục KDOL';
                } catch { this.catalogStatus = 'Đang dùng danh mục cục bộ; vui lòng kiểm tra giá trước khi xuất'; }
                finally { window.clearTimeout(timeout); }
            }
        },
        mounted() {
            this.loadCatalog();
            document.addEventListener('pointerdown', this.dismissExportMenu);
            window.addEventListener('resize', this.handlePreviewResize);
            if (typeof ResizeObserver !== 'undefined') {
                previewResizeObserver = new ResizeObserver(this.handlePreviewResize);
                previewResizeObserver.observe(this.$refs.previewFrame);
            }
        },
        beforeUnmount() {
            restorePrintTitle?.();
            document.removeEventListener('pointerdown', this.dismissExportMenu);
            window.removeEventListener('resize', this.handlePreviewResize);
            previewResizeObserver?.disconnect();
        }
    }).component('kdol-package-search', window.KDOL_PACKAGE_SEARCH).mount('#quotation-app');
})();
