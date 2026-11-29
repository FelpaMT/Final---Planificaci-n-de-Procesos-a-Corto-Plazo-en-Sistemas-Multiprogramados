(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {formatNum, formatPct} = NS;

    class CpuStats extends HTMLElement {
        set data(report) {
            this._report = report;
            this.render();
        }

        render() {
            const r = this._report;
            if (!r) return;

            const avg = r.averages;
            const items = [
                ['Tiempo encendido', `${r.totalTicks} u.t.`],
                ['CPU procesos / % uso', `${r.processCpuTicks} u.t. (${formatPct(r.cpuUtilization, 1)})`],
                ['CPU despachador (SO) / inactiva', `${r.dispatcherTicks} / ${r.idleTicks} u.t.`],
                ['Promedio de retorno (T)', formatNum(avg.turnaround)],
                ['Promedio de espera', formatNum(avg.waitTime)],
                ['Promedio tiempo perdido', formatNum(avg.lostTime)],
                ['Promedio de penalidad (Ip)', formatNum(avg.penalty)],
                ['Promedio respuesta (Tr)', formatNum(avg.responseTime)],
            ];

            this.innerHTML = `
                <div class="stats">
                    ${items.map(([label, val]) => `
                        <div class="stat">
                            <div class="n">${val}</div>
                            <div class="l">${label}</div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
    }

    customElements.define('cpu-stats', CpuStats);
})();
