/* Accessible package suggestions, shared by all document editors. */
window.KDOL_PACKAGE_SEARCH = {
    props: {
        modelValue: { type: String, default: '' },
        plans: { type: Array, default: () => [] },
        selectedId: { type: String, default: '' }
    },
    emits: ['update:modelValue', 'select'],
    data() { return { open: false, activeIndex: -1, composing: false, above: false, suggestionHeight: 400 }; },
    computed: {
        suggestions() { return this.plans.slice(0, 30); },
        expanded() { return this.open && Boolean(this.modelValue.trim()); },
        activeId() { return this.expanded && this.activeIndex >= 0 && this.suggestions[this.activeIndex] ? 'quote-suggestion-' + this.suggestions[this.activeIndex].id : undefined; }
    },
    watch: {
        modelValue() { this.activeIndex = -1; },
        plans() { this.activeIndex = -1; if (this.expanded) this.$nextTick(this.positionSuggestions); },
        expanded(value) { if (value) this.$nextTick(this.positionSuggestions); }
    },
    methods: {
        money(value) { return window.KDOL_QUOTATION.money(value); },
        positionSuggestions() {
            if (!this.expanded) return;
            const rect = this.$el.getBoundingClientRect();
            const viewport = window.visualViewport;
            const top = Math.max((viewport?.offsetTop || 0) + 8, (document.querySelector('.kdol-quote-header')?.getBoundingClientRect().bottom || 0) + 8);
            const bottom = (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) - 8;
            const below = bottom - rect.bottom - 6;
            const above = rect.top - top - 6;
            this.above = below < 250 && above > below;
            this.suggestionHeight = Math.max(100, Math.floor(this.above ? above : below));
        },
        closeSuggestions() { this.open = false; this.activeIndex = -1; },
        onInput(event) {
            if (this.composing || event.isComposing) return;
            this.open = true;
            this.activeIndex = -1;
            this.$emit('update:modelValue', event.target.value);
        },
        choose(plan) {
            this.$emit('update:modelValue', plan.label);
            this.$emit('select', plan);
            this.$refs.input.focus({ preventScroll: true });
            this.closeSuggestions();
        },
        onKeydown(event) {
            if (event.isComposing || this.composing || event.keyCode === 229) return;
            if (event.key === 'Enter') {
                // Searching must never submit the surrounding document form.
                event.preventDefault();
                if (this.expanded && this.suggestions.length) this.choose(this.suggestions[this.activeIndex < 0 ? 0 : this.activeIndex]);
            } else if (event.key === 'Escape' && this.expanded) {
                event.preventDefault();
                event.stopPropagation();
                this.closeSuggestions();
            } else if (event.key === 'Tab') {
                this.closeSuggestions();
            } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && this.modelValue.trim() && this.suggestions.length) {
                event.preventDefault();
                this.open = true;
                this.activeIndex = this.activeIndex < 0 ? (event.key === 'ArrowDown' ? 0 : this.suggestions.length - 1)
                    : (this.activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + this.suggestions.length) % this.suggestions.length;
                this.$nextTick(() => {
                    const option = document.getElementById(this.activeId);
                    const list = this.$refs.listbox;
                    if (!option || !list) return;
                    const row = option.getBoundingClientRect(), bounds = list.getBoundingClientRect();
                    if (row.top < bounds.top) list.scrollTop -= bounds.top - row.top;
                    else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
                });
            }
        },
        onFocusOut(event) { if (!this.$el.contains(event.relatedTarget)) this.closeSuggestions(); },
        onOutsidePointer(event) { if (!this.$el.contains(event.target)) this.closeSuggestions(); }
    },
    mounted() {
        document.addEventListener('pointerdown', this.onOutsidePointer);
        window.addEventListener('scroll', this.positionSuggestions, true);
        window.addEventListener('resize', this.positionSuggestions);
        window.visualViewport?.addEventListener('resize', this.positionSuggestions);
        window.visualViewport?.addEventListener('scroll', this.positionSuggestions);
    },
    beforeUnmount() {
        document.removeEventListener('pointerdown', this.onOutsidePointer);
        window.removeEventListener('scroll', this.positionSuggestions, true);
        window.removeEventListener('resize', this.positionSuggestions);
        window.visualViewport?.removeEventListener('resize', this.positionSuggestions);
        window.visualViewport?.removeEventListener('scroll', this.positionSuggestions);
    },
    template: `
        <div class="kdol-package-search" @focusout="onFocusOut">
            <label class="kdol-quote-field" for="quote-search">Tìm gói
                <input ref="input" id="quote-search" :value="modelValue" type="search" role="combobox" autocomplete="off"
                    aria-autocomplete="list" aria-haspopup="listbox" :aria-expanded="expanded" aria-controls="quote-package-suggestions" :aria-activedescendant="activeId"
                    placeholder="Tên gói, kỳ hạn, khu vực…" @input="onInput" @focus="open = true" @click="open = true" @keydown="onKeydown"
                    @compositionstart="composing = true" @compositionend="composing = false; onInput($event)">
            </label>
            <div v-if="expanded" class="kdol-package-suggestions" :class="{ 'is-above': above }" :style="{ maxHeight: suggestionHeight + 'px' }">
                <p class="kdol-package-suggestions-status" role="status">{{ plans.length ? plans.length + ' gói phù hợp' : 'Không tìm thấy gói phù hợp.' }}</p>
                <ul id="quote-package-suggestions" ref="listbox" role="listbox" aria-label="Gợi ý gói cước">
                    <li v-for="(plan, index) in suggestions" :key="plan.id" role="presentation">
                        <button type="button" role="option" tabindex="-1" :id="'quote-suggestion-' + plan.id" :aria-selected="plan.id === selectedId"
                            :class="{ 'is-active': activeIndex === index }" @mousedown.prevent @click="choose(plan)">
                            <strong>{{ plan.label }}</strong>
                            <small><span>{{ plan.service }}</span><b>{{ money(plan.unitPrice) }}đ</b><span>{{ plan.priceBasis === 'included' ? 'Đã VAT' : 'Chưa VAT' }}</span></small>
                        </button>
                    </li>
                </ul>
                <p v-if="plans.length > suggestions.length" class="kdol-package-suggestions-hint">Đang hiện {{ suggestions.length }} / {{ plans.length }} gói. Nhập thêm từ khóa để thu hẹp.</p>
                <p v-else-if="!plans.length" class="kdol-package-suggestions-hint">Thử từ khóa khác hoặc tự nhập nội dung.</p>
            </div>
        </div>`
};
