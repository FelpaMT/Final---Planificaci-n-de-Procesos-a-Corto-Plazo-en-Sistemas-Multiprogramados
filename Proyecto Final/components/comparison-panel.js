(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {formatNum, formatPct, escapeHtml} = NS;

    class ComparisonPanel extends HTMLElement {
        set data({comparisons, quantum, dispatcherCost}) {
            this._comparisons = comparisons;
            this._quantum = quantum;
            this._dispatcherCost = dispatcherCost;
            this.render();
        }

        render() {
            const list = this._comparisons;
            if (!list || list.length === 0) return;

            const minOf = (getter) => Math.min(...list.map(getter).filter((v) => v !== null && Number.isFinite(v)));
            const bestTurnaround = minOf((r) => r.averages.turnaround);
            const bestWait = minOf((r) => r.averages.waitTime);
            const bestResponse = minOf((r) => r.averages.responseTime);
            const bestPenalty = minOf((r) => r.averages.penalty);

            const markBest = (val, best) => (val !== null && Math.abs(val - best) < 1e-6 ? ' class="best-cell"' : '');

            this.innerHTML = `
                <p class="note" style="margin-top:0;">
                    Comparación automática sobre el conjunto actual de procesos (con <strong>Q=${this._quantum}</strong> en Round Robin y despachador=<strong>${this._dispatcherCost} u.t.</strong>). Los valores en verde indican el mejor resultado por métrica.
                </p>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Algoritmo</th>
                                <th>T. Encendido</th>
                                <th>% CPU Procesos</th>
                                <th>Prom. Retorno (T)</th>
                                <th>Prom. Espera</th>
                                <th>Prom. T. Perdido</th>
                                <th>Prom. Penalidad (Ip)</th>
                                <th>Prom. Respuesta (Tr)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${list.map((r) => {
                                const avg = r.averages;
                                const label = r.algorithm === 'RR' ? `RR (Q=${r.quantum})` : r.algorithm;
                                return `
                                    <tr>
                                        <td class="name-cell"><strong>${escapeHtml(label)}</strong></td>
                                        <td>${r.totalTicks}</td>
                                        <td>${formatPct(r.cpuUtilization)}</td>
                                        <td${markBest(avg.turnaround, bestTurnaround)}>${formatNum(avg.turnaround)}</td>
                                        <td${markBest(avg.waitTime, bestWait)}>${formatNum(avg.waitTime)}</td>
                                        <td>${formatNum(avg.lostTime)}</td>
                                        <td${markBest(avg.penalty, bestPenalty)}>${formatNum(avg.penalty)}</td>
                                        <td${markBest(avg.responseTime, bestResponse)}>${formatNum(avg.responseTime)}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }
    }

    customElements.define('comparison-panel', ComparisonPanel);
})();
