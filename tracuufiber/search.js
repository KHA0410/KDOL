(() => {
    const normalize = value => String(value ?? '').normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/[đĐÐð]/g, 'd').toLowerCase()
        .replace(/[^a-z0-9.]+/g, ' ').replace(/([a-z])(\d)/g, '$1 $2')
        .replace(/(\d)([a-z])/g, '$1 $2').trim().replace(/\s+/g, ' ');
    const groups = Object.freeze([
        { id: 'home', label: 'Home' },
        { id: 'xtra', label: 'FiberXtra' },
        { id: 'eco', label: 'FiberEco' },
        { id: 'vip', label: 'FiberVIP' },
        { id: 'special', label: 'Fiber chuyên biệt' },
        { id: 'fiber', label: 'Fiber / FTTH khác' },
        { id: 'program', label: 'Theo đơn vị / chương trình' },
        { id: 'other', label: 'Khác / Chưa phân loại' }
    ].map(Object.freeze));
    function classify(record) {
        const name = normalize(record.name);
        // Explicit unit/program names take precedence over the underlying
        // product family. Only names are used; no sales-status inference.
        if (/\b(?:vnpost|vpbank|tgdd|vtci|edu|ccdt|juno|ila)\b/.test(name)) return 'program';
        if (/^home(?:\b|x\b)/.test(name)) return 'home';
        if (/^fiber\s*xtra\b/.test(name)) return 'xtra';
        if (/^(?:fiber)?(?:\s*\d+(?:\.\d+)?)?\s*eco\b/.test(name)) return 'eco';
        if (/^(?:fiber)?(?:\s*\d+(?:\.\d+)?)?\s*vip\b|^vpvip\b/.test(name)) return 'vip';
        if (/^fiber(?:iot|m|pro|office|business|on|s|net|swap)\b/.test(name)) return 'special';
        if (/^fiber|^(?:ftth|f|fm|fo|fv|fvta|vp|start)\b/.test(name)) return 'fiber';
        return 'other';
    }
    function services(record) {
        const name = normalize(record.name).replace(/\s+/g, '');
        return [name.includes('mytv') ? 'mytv' : '', name.includes('familysafe') ? 'familysafe' : ''].filter(Boolean);
    }
    const indexes = new WeakMap();
    function search(records, query, ipType = '', group = '', service = '') {
        const normalized = normalize(query);
        if (!indexes.has(records)) indexes.set(records, records.map(record => ({
            record, name: normalize(record.name), group: classify(record), services: services(record)
        })));
        const terms = normalized ? normalized.split(' ') : [];
        return indexes.get(records).filter(item => (!ipType || item.record.ipType === ipType)
            && (!group || item.group === group) && (!service || item.services.includes(service))
            && terms.every(term => /^\d+(?:\.\d+)?$/.test(term)
                ? item.name.split(' ').includes(term) : item.name.includes(term)))
            .map(item => ({ ...item, score: !normalized ? 0 : item.name === normalized ? 2 : item.name.startsWith(normalized) ? 1 : 0 }))
            .sort((a, b) => b.score - a.score || groups.findIndex(group => group.id === a.group) - groups.findIndex(group => group.id === b.group)
                || a.name.localeCompare(b.name, 'vi', { numeric: true }))
            .map(item => item.record);
    }
    window.KDOL_FIBER_LIBRARY = Object.freeze({ normalize, search, groups, classify, services });
})();
