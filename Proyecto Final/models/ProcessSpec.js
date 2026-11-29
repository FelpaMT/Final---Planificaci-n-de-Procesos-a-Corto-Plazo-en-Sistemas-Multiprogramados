(function () {
    const NS = (window.ProcSim = window.ProcSim || {});

    class ProcessSpec {
        /**
         * @param {Object} params
         * @param {string} params.id
         * @param {string} params.name
         * @param {number} params.arrival - Instante de llegada Ii (>= 0)
         * @param {number} params.burst - Tiempo total de CPU t (> 0)
         * @param {Array<{atExecuted: number, duration: number}>} [params.blocks]
         * @param {string} [params.baseId] - Identificador base para múltiples instancias
         */
        constructor({id, name, arrival, burst, blocks = [], baseId} = {}) {
            if (!id || typeof id !== 'string') {
                throw new Error('El proceso requiere un ID válido');
            }
            if (!Number.isInteger(arrival) || arrival < 0) {
                throw new Error(`Instante de llegada inválido para ${id}: ${arrival}`);
            }
            if (!Number.isInteger(burst) || burst <= 0) {
                throw new Error(`Tiempo de ejecución inválido para ${id}: ${burst}`);
            }

            const normalizedBlocks = blocks
                .map((b) => ({
                    atExecuted: Number(b.atExecuted),
                    duration: Number(b.duration),
                }))
                .filter((b) => Number.isFinite(b.atExecuted) && Number.isFinite(b.duration) && b.duration > 0)
                .sort((a, b) => a.atExecuted - b.atExecuted);

            for (const block of normalizedBlocks) {
                if (!Number.isInteger(block.atExecuted) || block.atExecuted <= 0 || block.atExecuted >= burst) {
                    throw new Error(
                        `Bloqueo inválido en ${id}: el instante de ejecución (${block.atExecuted}) debe estar entre 1 y ${burst - 1}`
                    );
                }
                if (!Number.isInteger(block.duration) || block.duration <= 0) {
                    throw new Error(`Duración de bloqueo inválida en ${id}: ${block.duration}`);
                }
            }

            const seenAt = new Set();
            for (const block of normalizedBlocks) {
                if (seenAt.has(block.atExecuted)) {
                    throw new Error(`Bloqueo duplicado en ${id} al completar ${block.atExecuted} unidades`);
                }
                seenAt.add(block.atExecuted);
            }

            this.id = id.trim();
            this.baseId = (typeof baseId === 'string' && baseId.trim()) ? baseId.trim() : this.id;
            this.name = (name || id).trim();
            this.kind = 'application';
            this.arrival = arrival;
            this.burst = burst;
            this.blocks = normalizedBlocks;
        }

        isSystem() {
            return this.kind === 'system';
        }

        isApplication() {
            return this.kind === 'application';
        }

        totalBlockDuration() {
            return this.blocks.reduce((sum, b) => sum + b.duration, 0);
        }

        clone(overrides = {}) {
            return new ProcessSpec({
                id: overrides.id ?? this.id,
                baseId: overrides.baseId ?? this.baseId,
                name: overrides.name ?? this.name,
                arrival: overrides.arrival ?? this.arrival,
                burst: overrides.burst ?? this.burst,
                blocks: overrides.blocks ?? this.blocks.map((b) => ({...b})),
            });
        }

        /**
         * Genera una nueva instancia de un proceso existente preservando su baseId
         * y asignando un ID único con sufijo numérico (ej. A-2, A-3).
         * @param {ProcessSpec} source
         * @param {Array<ProcessSpec>} [existingProcesses]
         * @returns {ProcessSpec}
         */
        static createInstance(source, existingProcesses = []) {
            if (!source || (typeof source.isSystem === 'function' && source.isSystem())) {
                throw new Error('El Sistema Operativo es permanente y no admite múltiples instancias.');
            }
            const existingIds = new Set(existingProcesses.map((p) => p.id));
            let instanceCount = existingProcesses.filter((p) => p.baseId === source.baseId).length + 1;
            while (existingIds.has(`${source.baseId}-${instanceCount}`)) {
                instanceCount += 1;
            }
            return source.clone({
                id: `${source.baseId}-${instanceCount}`,
                baseId: source.baseId,
            });
        }
    }

    /**
     * Representa el núcleo del Sistema Operativo: residente y en ejecución
     * desde el instante t = 0. No compite como proceso de usuario ni termina.
     */
    class SystemProcess {
        constructor({id = 'SO', name = 'Sistema operativo'} = {}) {
            this.id = id;
            this.baseId = id;
            this.name = name;
            this.kind = 'system';
            this.arrival = 0;
            this.burst = null;
            this.blocks = [];
        }

        isSystem() {
            return true;
        }

        isApplication() {
            return false;
        }

        clone() {
            throw new Error('El Sistema Operativo es único y permanente; no admite clonación.');
        }
    }

    NS.ProcessSpec = ProcessSpec;
    NS.SystemProcess = SystemProcess;
})();
