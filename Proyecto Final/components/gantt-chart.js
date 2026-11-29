(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {escapeHtml, colorForIndex} = NS;

    class GanttChart extends HTMLElement {
        ensureDOM() {
            if (this.querySelector('[data-role="gantt-wrap"]')) return;
            this.innerHTML = `
                <div class="gantt-meta" data-role="meta"></div>
                <div class="gantt-scroll" data-role="gantt-wrap"></div>
                <div class="legend" data-role="legend">
                    <span><span class="swatch" style="background:var(--exec)"></span>Ejecución</span>
                    <span><span class="swatch" style="background:var(--blocked)"></span>Bloqueado (E/S)</span>
                    <span><span class="swatch" style="background:var(--ready-cell)"></span>Espera (Listo)</span>
                    <span><span class="swatch" style="background:var(--dispatcher)"></span>SO / Despachador (PL)</span>
                    <span><span class="swatch" style="background:var(--free);border:1px solid var(--border-strong)"></span>CPU Inactiva</span>
                </div>
                <div class="tick-inspector" data-role="inspector"></div>
            `;
        }

        connectedCallback() {
            this.ensureDOM();
            if (this._report) this.render();
        }

        set data(report) {
            this._report = report;
            if (this._selectedTick !== undefined && this._selectedTick >= report.totalTicks) {
                this._selectedTick = Math.max(0, report.totalTicks - 1);
            }
            this.ensureDOM();
            this.render();
        }

        render() {
            const report = this._report;
            if (!report) return;

            const wrap = this.querySelector('[data-role="gantt-wrap"]');
            const meta = this.querySelector('[data-role="meta"]');
            const inspector = this.querySelector('[data-role="inspector"]');

            const totalTicks = report.totalTicks;
            const activeTick = this._selectedTick !== undefined && totalTicks > 0
                ? this._selectedTick
                : Math.max(0, totalTicks - 1);

            meta.innerHTML = `
                <span>Instante actual: <strong>t = ${report.totalTicks}</strong></span>
                <span>Algoritmo: <strong>${escapeHtml(report.algorithm)}${report.algorithm === 'RR' ? ` (Q=${report.quantum})` : ''}</strong></span>
                <span>Estado: <strong>${report.finished ? 'Completado' : report.totalTicks === 0 ? 'Listo para iniciar' : 'En progreso'}</strong></span>
            `;

            if (totalTicks === 0) {
                wrap.innerHTML = `<div class="gantt-empty">Presiona <strong>Ejecutar completo</strong>, <strong>Paso (+1)</strong> o <strong>Reproducir</strong> para generar el diagrama de Gantt.</div>`;
                inspector.innerHTML = `<span>Cola de listos: <strong>—</strong></span><span>En CPU: <strong>—</strong></span><span>Bloqueados: <strong>—</strong></span>`;
                return;
            }

            const showDispatcher = report.dispatcherCost > 0 || report.dispatcherTicks > 0;
            const colsTemplate = `92px repeat(${totalTicks}, 22px)`;

            let html = `<div class="gantt-grid" style="grid-template-columns:${colsTemplate};">`;

            // Encabezado de ticks
            html += `<div class="g-head g-sticky">Proceso</div>`;
            for (let t = 0; t < totalTicks; t += 1) {
                const isSel = t === activeTick ? ' selected-col' : '';
                html += `<button type="button" class="g-head g-tick${isSel}" data-tick="${t}" title="Inspeccionar tick [${t}, ${t + 1})">${t + 1}</button>`;
            }

            // Fila Despachador (SO)
            if (showDispatcher) {
                html += `<div class="g-label g-sticky" title="Sistema Operativo — Planificador / Despachador"><span class="swatch" style="background:var(--dispatcher)"></span>SO (PL)</div>`;
                for (let t = 0; t < totalTicks; t += 1) {
                    const slot = report.cpuTimeline[t];
                    const cls = slot && slot.type === 'dispatcher' ? 'cell-disp' : 'cell-empty';
                    const sel = t === activeTick ? ' selected-col' : '';
                    html += `<div class="g-cell ${cls}${sel}" data-tick="${t}" title="t=[${t}, ${t + 1}) · ${slot?.type === 'dispatcher' ? 'SO / Despachador activo' : '—'}"></div>`;
                }
            }

            // Filas por proceso (en orden de aparición)
            report.rows.forEach((row, idx) => {
                const color = colorForIndex(idx);
                html += `<div class="g-label g-sticky" title="${escapeHtml(row.id)} — ${escapeHtml(row.name)}"><span class="swatch" style="background:${color}"></span>${escapeHtml(row.id)}</div>`;

                for (let t = 0; t < totalTicks; t += 1) {
                    const state = row.timeline[t] || 'none';
                    const cls = state === 'running'
                        ? 'cell-exec'
                        : state === 'blocked'
                            ? 'cell-block'
                            : state === 'ready'
                                ? 'cell-wait'
                                : 'cell-empty';
                    const sel = t === activeTick ? ' selected-col' : '';
                    const stateName = state === 'running'
                        ? 'Ejecución'
                        : state === 'blocked'
                            ? 'Bloqueado (E/S)'
                            : state === 'ready'
                                ? 'Espera (Listo)'
                                : 'Fuera de sistema';
                    html += `<div class="g-cell ${cls}${sel}" data-tick="${t}" title="${escapeHtml(row.id)} (${escapeHtml(row.name)}) · t=[${t}, ${t + 1}) · ${stateName}"></div>`;
                }
            });

            html += `</div>`;
            wrap.innerHTML = html;

            wrap.querySelectorAll('[data-tick]').forEach((el) => {
                el.addEventListener('click', () => {
                    this._selectedTick = parseInt(el.dataset.tick, 10);
                    this.render();
                });
            });

            const slot = report.cpuTimeline[activeTick];
            if (slot) {
                const cpuLabel = slot.type === 'process'
                    ? slot.processId
                    : slot.type === 'dispatcher'
                        ? 'Despachador (PL)'
                        : 'Inactiva';
                const readyLabel = slot.readyQueue.length ? slot.readyQueue.join(' → ') : 'Vacía';
                const blockedLabel = slot.blocked.length ? slot.blocked.join(', ') : 'Ninguno';
                inspector.innerHTML = `
                    <span>Tick inspeccionado: <strong>[${slot.tick}, ${slot.tick + 1})</strong></span>
                    <span>En CPU: <strong>${escapeHtml(cpuLabel)}</strong></span>
                    <span>Cola de listos: <strong>${escapeHtml(readyLabel)}</strong></span>
                    <span>Bloqueados: <strong>${escapeHtml(blockedLabel)}</strong></span>
                `;
            }
        }
    }

    customElements.define('gantt-chart', GanttChart);
})();
