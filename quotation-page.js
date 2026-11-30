(function () {
    'use strict';
    const core = window.KDOL_QUOTATION;
    let sequence = 0;
    const makeLine = data => ({ ...core.blankLine(), ...data, key: ++sequence });
    Vue.createApp({
        data() {
            const form = core.defaults();
            form.lines = form.lines.map(makeLine);
            return { form, packages: window.KDOL_QUOTE_CATALOG.build(window.KDOL_QUOTE_PLANS || []), service: '', query: '',
                selectedPackage: '', catalogStatus: 'Đang kiểm tra giá danh mục…', errors: [], message: '', previewReady: false,
                activePreview: null, previewScroll: { top: 0, left: 0 } };
        },
        computed: {
            services() { return [...new Set(this.packages.map(plan => plan.service))]; },
            matchingPackages() {
                const normalize = value => String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
                const query = normalize(this.query.trim());
                return this.packages.filter(plan => (!this.service || plan.service === this.service) && (!query || normalize(plan.label).includes(query)));
            },
            total() { return core.totals(this.form); },
            previewHtml() { return core.preview(this.form, window.KDOL_QUOTE_TEMPLATE); },
            needsInstallation() { return !this.form.omitInstallationAddress && this.form.lines.some(line => line.wired) && !this.form.framework; }
        },
        watch: {
            service() { this.selectedPackage = ''; },
            query() { if (!this.matchingPackages.some(plan => plan.id === this.selectedPackage)) this.selectedPackage = ''; },
            previewHtml() {
                const frame = this.$refs.previewFrame?.contentWindow;
                if (this.previewReady && frame) this.previewScroll = { top: frame.scrollY, left: frame.scrollX };
                this.previewReady = false;
            }
        },
        methods: {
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
                if (forceScroll || rect.top < 24 || rect.bottom > height - 24) {
                    const offset = rect.height > height * 0.6 ? 32 : Math.max(32, (height - rect.height) / 2);
                    window.scrollTo({ top: Math.max(0, window.scrollY + rect.top - offset), left: 0, behavior: 'auto' });
                }
                this.previewScroll = { top: window.scrollY, left: window.scrollX };
            },
            onPreviewLoad() {
                this.previewReady = true;
                const window = this.$refs.previewFrame?.contentWindow;
                if (window) window.scrollTo(this.previewScroll.left, this.previewScroll.top);
                this.syncPreviewFocus();
            },
            focusError(field) {
                const element = document.getElementById('quote-' + field);
                if (element) { (element.querySelector('textarea, input, select') || element).focus(); element.scrollIntoView({ block: 'center' }); }
            },
            addPackage() {
                const selected = this.matchingPackages.find(plan => plan.id === this.selectedPackage);
                if (!selected) return;
                const line = makeLine(selected);
                if (this.form.lines.length === 1 && !this.form.lines[0].description.trim() && this.form.lines[0].unitPrice === '') this.form.lines.splice(0, 1, line);
                else this.form.lines.push(line);
                if (!this.form.subject.trim()) this.form.subject = selected.service;
                this.message = 'Đã thêm ' + selected.label + '. Bạn có thể chỉnh nội dung và giá trong dòng báo giá.';
            },
            addManual() {
                this.form.lines.push(makeLine());
                this.$nextTick(() => this.focusError('line-' + (this.form.lines.length - 1)));
            },
            removeLine(index) {
                this.form.lines.splice(index, 1);
                if (!this.form.lines.length) this.form.lines.push(makeLine());
                if (this.activePreview?.row !== null && this.activePreview?.row !== undefined && this.activePreview.row >= index) {
                    const row = Math.min(Math.max(0, this.activePreview.row - (this.activePreview.row > index ? 1 : 0)), this.form.lines.length - 1);
                    this.activePreview = { ...this.activePreview, row, label: this.activePreview.label.replace(/^Dòng \d+/, `Dòng ${row + 1}`) };
                }
            },
            check() {
                this.message = '';
                this.errors = core.validate(this.form);
                if (!this.errors.length) return true;
                this.$nextTick(() => { this.$refs.errorSummary?.focus(); this.$refs.errorSummary?.scrollIntoView({ block: 'start' }); });
                return false;
            },
            exportWord() {
                if (!this.check()) return;
                try {
                    const bytes = core.zip(core.documentEntries(this.form, window.KDOL_QUOTE_TEMPLATE));
                    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
                    const url = URL.createObjectURL(blob), link = document.createElement('a');
                    link.href = url; link.download = core.filename(this.form) + '.docx';
                    document.body.append(link); link.click(); link.remove();
                    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
                    this.message = 'Đã xuất Word. Kiểm tra nội dung và thực hiện ký số, đóng dấu trước khi phát hành.';
                } catch (error) { this.message = 'Chưa xuất được Word: ' + error.message; }
            },
            exportPdf() {
                if (!this.check() || !this.previewReady) return;
                this.message = 'Chọn “Lưu dưới dạng PDF” trong hộp thoại in; khổ A4, tỉ lệ 100%, tắt đầu trang/chân trang.';
                try { this.$refs.previewFrame.contentWindow.focus(); this.$refs.previewFrame.contentWindow.print(); }
                catch { this.message = 'Trình duyệt chưa mở được hộp thoại in. Hãy thử lại trên Chrome hoặc Edge.'; }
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
        mounted() { this.loadCatalog(); }
    }).mount('#quotation-app');
})();
