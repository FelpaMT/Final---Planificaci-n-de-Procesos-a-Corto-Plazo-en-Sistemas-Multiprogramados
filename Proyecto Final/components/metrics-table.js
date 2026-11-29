(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {formatNum, formatPct, escapeHtml, colorForIndex} = NS;

    class MetricsTable extends HTMLElement {
        ensureDOM() {
            if (this.querySelector('table')) return;
            this.innerHTML = `
                <div class="table-actions">
                    <span class="note" style="margin:0;">Fórmulas: <code>T = If - Ii</code> · <code>T. Perdido = T - t</code> · <code>Ip = T / t</code> · <code>Tr = 1ª CPU - Ii</code></span>
                    <button type="button" data-action="export-csv">Exportar CSV</button>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Proceso</th>
                                <th>Llegada (Ii)</th>
                                <th>Ejecución (t)</th>
                                <th>Espera</th>
                                <th>Bloqueo</th>
                                <th>Fin (If)</th>
                                <th>Retorno (T)</th>
                                <th>T. Perdido</th>
                                <th>Penalidad (Ip)</th>
                                <th>Respuesta (Tr)</th>
                                <th>% CPU</th>
                            </tr>
                        </thead>
                        <tbody data-role="rows"></tbody>
                        <tfoot data-role="foot"></tfoot>
                    </table>
                </div>
            `;

            this.querySelector('[data-action="export-csv"]').addEventListener('click', () => {
                this.exportCsv();
            });
        }

        connectedCallback() {
            this.ensureDOM();
            if (this._report) this.render();
        }

        set data(report) {
            this._report = report;
            this.ensureDOM();
            this.render();
        }

        render() {
            const r = this._report;
            if (!r) return;

            const tbody = this.querySelector('[data-role="rows"]');
            const tfoot = this.querySelector('[data-role="foot"]');

            tbody.innerHTML = r.rows.map((row, i) => `
                <tr>
                    <td class="name-cell">
                        <span class="swatch" style="background:${colorForIndex(i)};margin-right:6px;"></span>
                        <strong>${escapeHtml(row.id)}</strong> — ${escapeHtml(row.name)}
                    </td>
                    <td>${row.arrival}</td>
                    <td>${row.burst}</td>
                    <td>${row.waitTime}</td>
                    <td>${row.blockedTime}</td>
                    <td>${row.finishTick ?? '—'}</td>
                    <td>${row.turnaround ?? '—'}</td>
                    <td>${row.lostTime ?? '—'}</td>
                    <td>${formatNum(row.penalty)}</td>
                    <td>${row.responseTime ?? '—'}</td>
                    <td>${formatPct(row.cpuShare)}</td>
                </tr>
            `).join('');

            const avg = r.averages;
            tfoot.innerHTML = `
                <tr class="avg-row">
                    <td class="name-cell"><strong>Promedios</strong></td>
                    <td>—</td>
                    <td><strong>${formatNum(avg.burst)}</strong></td>
                    <td><strong>${formatNum(avg.waitTime)}</strong></td>
                    <td><strong>${formatNum(avg.blockedTime)}</strong></td>
                    <td>—</td>
                    <td><strong>${formatNum(avg.turnaround)}</strong></td>
                    <td><strong>${formatNum(avg.lostTime)}</strong></td>
                    <td><strong>${formatNum(avg.penalty)}</strong></td>
                    <td><strong>${formatNum(avg.responseTime)}</strong></td>
                    <td><strong>${formatPct(r.cpuUtilization)}</strong></td>
                </tr>
            `;
        }

        exportCsv() {
            const r = this._report;
            if (!r) return;
            const header = ['Proceso', 'Nombre', 'Llegada_Ii', 'Ejecucion_t', 'Espera', 'Bloqueo', 'Fin_If', 'Retorno_T', 'Tiempo_Perdido', 'Penalidad_Ip', 'Respuesta_Tr', 'Uso_CPU_pct'];
            const lines = [header.join(',')];
            for (const row of r.rows) {
                lines.push([
                    row.id,
                    `"${row.name.replaceAll('"', '""')}"`,
                    row.arrival,
                    row.burst,
                    row.waitTime,
                    row.blockedTime,
                    row.finishTick ?? '',
                    row.turnaround ?? '',
                    row.lostTime ?? '',
                    row.penalty !== null ? row.penalty.toFixed(4) : '',
                    row.responseTime ?? '',
                    (row.cpuShare * 100).toFixed(2),
                ].join(','));
            }
            const blob = new Blob([lines.join('\n')], {type: 'text/csv;charset=utf-8;'});
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `planificacion_${r.algorithm}${r.algorithm === 'RR' ? `_Q${r.quantum}` : ''}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        }
    }

    customElements.define('metrics-table', MetricsTable);
})();
