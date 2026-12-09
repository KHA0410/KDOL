(() => {
    const form = document.querySelector('#fiber-form');
    const query = document.querySelector('#fiber-query');
    const ip = document.querySelector('#fiber-ip');
    const service = document.querySelector('#fiber-service');
    const groupList = document.querySelector('#fiber-groups');
    const engine = window.KDOL_FIBER_LIBRARY;
    const groupButtons = new Map();
    const serviceLabels = { mytv: 'MyTV', familysafe: 'FamilySafe' };
    const results = document.querySelector('#fiber-results');
    const status = document.querySelector('#fiber-status');
    const error = document.querySelector('#fiber-error');
    const empty = document.querySelector('#fiber-empty');
    const table = document.querySelector('#fiber-table');
    const rows = document.querySelector('#fiber-rows');
    const more = document.querySelector('#fiber-more');
    const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
    const missing = 'Chưa có thông tin';
    const ipLabels = { static: 'IP tĩnh', dynamic: 'IP động', unknown: missing };
    let catalog = null, limit = 50, loading = false, activeGroup = '';

    for (const group of [{ id: '', label: 'Tất cả' }, ...engine.groups]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'kdol-fiber-group';
        button.dataset.group = group.id;
        button.setAttribute('aria-pressed', String(group.id === activeGroup));
        button.textContent = group.label;
        button.addEventListener('click', () => { activeGroup = group.id; limit = 50; render(); });
        groupButtons.set(group.id, { button, label: group.label });
        groupList.append(button);
    }

    function render() {
        if (!catalog || loading) return;
        const available = engine.search(catalog.records, query.value, ip.value, '', service.value);
        const counts = new Map(engine.groups.map(group => [group.id, 0]));
        for (const record of available) {
            const group = engine.classify(record);
            counts.set(group, counts.get(group) + 1);
        }
        for (const [id, { button, label }] of groupButtons) {
            button.textContent = `${label} (${format.format(id ? counts.get(id) : available.length)})`;
            button.setAttribute('aria-pressed', String(id === activeGroup));
        }
        const matches = activeGroup ? available.filter(record => engine.classify(record) === activeGroup) : available;
        table.hidden = !matches.length;
        empty.hidden = !!matches.length;
        empty.textContent = 'Không tìm thấy cấu hình phù hợp. Hãy đổi nhóm, bộ lọc hoặc xóa tìm kiếm để xem lại danh sách.';
        status.textContent = `${format.format(matches.length)} cấu hình${matches.length > limit ? ` · đang hiển thị ${limit}` : ''}`;
        const fragment = document.createDocumentFragment();
        for (const record of matches.slice(0, limit)) {
            const row = document.createElement('tr');
            const heading = document.createElement('th');
            heading.scope = 'row';
            const name = document.createElement('span');
            name.textContent = record.name;
            heading.append(name);
            const tags = document.createElement('span');
            tags.className = 'kdol-fiber-tags';
            for (const label of [groupButtons.get(engine.classify(record)).label, ...engine.services(record).map(id => serviceLabels[id])]) {
                const tag = document.createElement('span');
                tag.className = 'kdol-fiber-tag';
                tag.textContent = label;
                tags.append(tag);
            }
            heading.append(tags);
            row.append(heading);
            for (const [label, value] of [
                ['Tải xuống', record.download], ['Tải lên', record.upload],
                ['Tốc độ nguồn', record.referenceSpeed], ['Loại IP', ipLabels[record.ipType]],
                ['Công nghệ', record.technology]
            ]) {
                const cell = document.createElement('td');
                cell.dataset.label = label;
                cell.textContent = value == null || value === '' ? missing : typeof value === 'number' ? format.format(value) : value;
                if (cell.textContent === missing) cell.className = 'kdol-fiber-missing';
                row.append(cell);
            }
            fragment.append(row);
        }
        rows.replaceChildren(fragment);
        more.hidden = matches.length <= limit;
        more.textContent = `Xem thêm ${Math.min(50, Math.max(0, matches.length - limit))} cấu hình`;
    }

    async function load() {
        if (loading) return;
        loading = true;
        results.setAttribute('aria-busy', 'true');
        error.hidden = true;
        empty.hidden = true;
        table.hidden = true;
        more.hidden = true;
        status.textContent = 'Đang tải danh mục…';
        try {
            const response = await fetch('/tracuufiber/data.json?v=20261209-paths');
            if (!response.ok) throw new Error('Catalog unavailable');
            const data = await response.json();
            if (!Array.isArray(data.records) || !data.records.length) throw new Error('Empty catalog');
            catalog = data;
            document.querySelector('#fiber-catalog-summary').textContent = `${format.format(data.records.length)} cấu hình từ ${format.format(data.sourceRecordCount)} bản ghi nguồn.`;
        } catch (failure) {
            catalog = null;
            error.hidden = false;
            status.textContent = 'Chưa tải được danh mục';
        } finally {
            loading = false;
            results.setAttribute('aria-busy', 'false');
            render();
        }
    }

    form.addEventListener('submit', event => { event.preventDefault(); limit = 50; render(); });
    query.addEventListener('input', () => { limit = 50; render(); });
    ip.addEventListener('change', () => { limit = 50; render(); });
    service.addEventListener('change', () => { limit = 50; render(); });
    form.addEventListener('reset', event => {
        event.preventDefault(); query.value = ''; ip.value = ''; service.value = ''; activeGroup = ''; limit = 50; render(); query.focus();
    });
    more.addEventListener('click', () => { limit += 50; render(); });
    document.querySelector('#fiber-retry').addEventListener('click', load);
    load();
})();
