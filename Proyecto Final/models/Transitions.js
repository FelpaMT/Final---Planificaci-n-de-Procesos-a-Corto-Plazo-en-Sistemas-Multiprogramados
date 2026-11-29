(function () {
    const NS = (window.ProcSim = window.ProcSim || {});

    function createTransition(table) {
        return (state, event) => table[state]?.[event] ?? null;
    }

    NS.createTransition = createTransition;
})();
