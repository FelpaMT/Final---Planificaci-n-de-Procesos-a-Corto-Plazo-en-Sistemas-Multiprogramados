(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {PROCESS_STATES, escapeHtml} = NS;

    const STATUS_LABELS = {
        [PROCESS_STATES.NEW]: {label: 'nuevo', cls: 'st-waiting'},
        [PROCESS_STATES.READY]: {label: 'listo', cls: 'st-ready'},
        [PROCESS_STATES.RUNNING]: {label: 'en CPU', cls: 'st-loaded'},
        [PROCESS_STATES.BLOCKED]: {label: 'bloqueado', cls: 'st-terminated'},
        [PROCESS_STATES.TERMINATED]: {label: 'terminado', cls: 'st-done'},
    };

    class ProcessCard extends HTMLElement {
        set data({runtime, spec, color, index}) {
            this._runtime = runtime;
            this._spec = spec;
            this._color = color;
            this._index = index;
            this.render();
        }

        render() {
            const spec = this._spec;
            const rt = this._runtime;
            const isSystem = typeof spec.isSystem === 'function' && spec.isSystem();

            if (isSystem) {
                this.innerHTML = `
                    <article class="proc-card proc-card-system">
                        <div class="proc-top">
                            <div class="proc-name">
                                <span class="swatch" style="background:var(--dispatcher)"></span>
                                ${escapeHtml(spec.id)} — ${escapeHtml(spec.name)}
                            </div>
                            <span class="proc-status st-loaded">permanente</span>
                        </div>
                        <div class="seg-row">
                            <span class="seg-chip">Inicio: t = 0</span>
                            <span class="seg-chip">Siempre activo</span>
                            <span class="seg-chip">Planificador / Despachador</span>
                        </div>
                        <div class="proc-actions">
                            <span class="note" style="margin:0;width:100%;">Residente desde el arranque: gestiona las colas y turnos de CPU (no se clona ni se elimina).</span>
                        </div>
                    </article>
                `;
                return;
            }

            const status = rt ? rt.status : PROCESS_STATES.NEW;
            const badge = STATUS_LABELS[status] || STATUS_LABELS[PROCESS_STATES.NEW];

            const blockChips = spec.blocks.length
                ? spec.blocks.map((b) => `<span class="seg-chip">E/S en ${b.atExecuted} (${b.duration} u.t.)</span>`).join('')
                : '<span class="seg-chip">Sin bloqueos</span>';

            const progressText = rt && rt.executed > 0
                ? `<span class="seg-chip">progreso: ${rt.executed}/${spec.burst}</span>`
                : '';

            this.innerHTML = `
                <article class="proc-card">
                    <div class="proc-top">
                        <div class="proc-name">
                            <span class="swatch" style="background:${this._color}"></span>
                            ${escapeHtml(spec.id)} — ${escapeHtml(spec.name)}
                        </div>
                        <span class="proc-status ${badge.cls}">${badge.label}</span>
                    </div>
                    <div class="seg-row">
                        <span class="seg-chip">Ii: ${spec.arrival}</span>
                        <span class="seg-chip">t: ${spec.burst}</span>
                        ${progressText}
                        ${blockChips}
                    </div>
                    <div class="proc-actions">
                        <button type="button" data-action="clone" title="Crear otra instancia de este proceso">Abrir otra instancia</button>
                        <button type="button" data-action="remove" title="Eliminar proceso">Eliminar</button>
                    </div>
                </article>
            `;

            this.querySelector('[data-action="clone"]').addEventListener('click', () => {
                this.dispatchEvent(new CustomEvent('process-clone', {
                    detail: {id: spec.id},
                    bubbles: true,
                }));
            });

            this.querySelector('[data-action="remove"]').addEventListener('click', () => {
                this.dispatchEvent(new CustomEvent('process-remove', {
                    detail: {id: spec.id},
                    bubbles: true,
                }));
            });
        }
    }

    customElements.define('process-card', ProcessCard);
})();
