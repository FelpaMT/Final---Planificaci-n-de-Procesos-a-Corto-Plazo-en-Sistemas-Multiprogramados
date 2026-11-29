(function () {
    const NS = (window.ProcSim = window.ProcSim || {});

    function formatNum(value, decimals = 2) {
        if (value === null || value === undefined || Number.isNaN(value)) return '—';
        if (Number.isInteger(value)) return String(value);
        return Number(value).toFixed(decimals);
    }

    function formatPct(ratio, decimals = 2) {
        if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return '—';
        return `${(ratio * 100).toFixed(decimals)}%`;
    }

    function escapeHtml(text) {
        return String(text)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#39;');
    }

    NS.formatNum = formatNum;
    NS.formatPct = formatPct;
    NS.escapeHtml = escapeHtml;
})();
