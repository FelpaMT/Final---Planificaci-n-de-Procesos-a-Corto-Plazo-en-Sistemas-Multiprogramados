(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {
        PROCESS_STATES,
        PROCESS_EVENTS,
        processTransition,
        SCHEDULING_ALGORITHMS,
    } = NS;

    class SchedulerEngine {
        /**
         * @param {Object} options
         * @param {Array<ProcessSpec>} options.processes
         * @param {string} [options.algorithm='FCFS']
         * @param {number} [options.quantum=3]
         * @param {number} [options.dispatcherCost=0]
         */
        constructor({processes = [], algorithm = SCHEDULING_ALGORITHMS.FCFS, quantum = 3, dispatcherCost = 0} = {}) {
            this.algorithm = algorithm;
            this.quantum = Math.max(1, Math.floor(Number(quantum) || 3));
            this.dispatcherCost = Math.max(0, Math.floor(Number(dispatcherCost) || 0));
            this.specs = processes
                .filter((p) => !(typeof p.isSystem === 'function' && p.isSystem()))
                .map((p) => p.clone());
            this.reset();
        }

        reset() {
            this.tick = 0;
            this.sequence = 0;
            this.readyQueue = [];
            this.runningId = null;
            this.quantumUsed = 0;
            this.dispatchRemaining = 0;
            this.pendingDispatch = false;
            this.dispatcherTicks = 0;
            this.idleTicks = 0;
            this.cpuTimeline = []; // por tick: { tick, type: 'process'|'dispatcher'|'idle', processId, readyQueue, blocked }
            this.logs = [
                {tick: 0, message: 't=0: SO (Sistema operativo) activo desde el inicio como planificador y despachador.', kind: 'good'},
            ];

            this.runtimes = this.specs.map((spec, index) => ({
                index,
                spec,
                id: spec.id,
                name: spec.name,
                arrival: spec.arrival,
                burst: spec.burst,
                blocks: spec.blocks.map((b) => ({...b})),
                status: PROCESS_STATES.NEW,
                executed: 0,
                remaining: spec.burst,
                waitTime: 0,
                blockedTime: 0,
                blockRemaining: 0,
                firstCpuTick: null,
                finishTick: null,
                readyOrder: null,
                timeline: [],
            }));

            this.runtimeMap = new Map(this.runtimes.map((r) => [r.id, r]));
        }

        isFinished() {
            return this.runtimes.length > 0 && this.runtimes.every((r) => r.status === PROCESS_STATES.TERMINATED);
        }

        transition(rt, event) {
            const next = processTransition(rt.status, event);
            if (!next) {
                throw new Error(`Transición inválida en ${rt.id}: ${event} desde ${rt.status}`);
            }
            rt.status = next;
            return next;
        }

        enqueueReady(rt) {
            rt.readyOrder = this.sequence++;
            if (!this.readyQueue.includes(rt.id)) {
                this.readyQueue.push(rt.id);
            }
        }

        removeFromReady(id) {
            const idx = this.readyQueue.indexOf(id);
            if (idx >= 0) this.readyQueue.splice(idx, 1);
        }

        pickNextReady() {
            const candidates = this.readyQueue
                .map((id) => this.runtimeMap.get(id))
                .filter((rt) => rt && rt.status === PROCESS_STATES.READY);

            if (candidates.length === 0) return null;

            if (this.algorithm === SCHEDULING_ALGORITHMS.FCFS || this.algorithm === SCHEDULING_ALGORITHMS.RR) {
                return candidates[0];
            }

            if (this.algorithm === SCHEDULING_ALGORITHMS.SJF) {
                return [...candidates].sort((a, b) =>
                    (a.burst - b.burst) ||
                    (a.arrival - b.arrival) ||
                    (a.readyOrder - b.readyOrder)
                )[0];
            }

            if (this.algorithm === SCHEDULING_ALGORITHMS.SRTF) {
                return [...candidates].sort((a, b) =>
                    (a.remaining - b.remaining) ||
                    (a.arrival - b.arrival) ||
                    (a.readyOrder - b.readyOrder)
                )[0];
            }

            throw new Error(`Algoritmo desconocido: ${this.algorithm}`);
        }

        addLog(message, kind = '') {
            this.logs.push({tick: this.tick, message, kind});
        }

        /**
         * Avanza exactamente 1 unidad de tiempo [tick, tick + 1].
         * @returns {boolean} true si avanzó un tick, false si la simulación ya había terminado.
         */
        step() {
            if (this.isFinished() || this.runtimes.length === 0) return false;

            const t = this.tick;

            // 1. Procesar desbloqueos que terminan exactamente en t.
            const unblockedNow = [];
            for (const rt of this.runtimes) {
                if (rt.status === PROCESS_STATES.BLOCKED && rt.blockRemaining === 0) {
                    this.transition(rt, PROCESS_EVENTS.UNBLOCK);
                    this.enqueueReady(rt);
                    unblockedNow.push(rt);
                }
            }
            if (unblockedNow.length > 0) {
                this.addLog(`t=${t}: ${unblockedNow.map((r) => r.id).join(', ')} pasa(n) de BLOQUEADO a LISTO.`);
            }

            // 2. Procesar llegadas en t.
            const arrivedNow = [];
            for (const rt of this.runtimes) {
                if (rt.status === PROCESS_STATES.NEW && rt.arrival === t) {
                    this.transition(rt, PROCESS_EVENTS.ADMIT);
                    this.enqueueReady(rt);
                    arrivedNow.push(rt);
                }
            }
            if (arrivedNow.length > 0) {
                this.addLog(`t=${t}: llega(n) ${arrivedNow.map((r) => r.id).join(', ')} a la cola de LISTOS.`);
            }

            // 3. Evaluar expropiación para SRTF si hay un proceso activo y otro listo más corto.
            if (
                this.algorithm === SCHEDULING_ALGORITHMS.SRTF &&
                this.runningId !== null &&
                this.dispatchRemaining === 0
            ) {
                const running = this.runtimeMap.get(this.runningId);
                const bestReady = this.pickNextReady();
                if (running && bestReady && bestReady.remaining < running.remaining) {
                    this.transition(running, PROCESS_EVENTS.PREEMPT);
                    this.enqueueReady(running);
                    this.runningId = null;
                    this.quantumUsed = 0;
                    if (this.dispatcherCost > 0) {
                        this.dispatchRemaining = this.dispatcherCost;
                    }
                    this.addLog(
                        `t=${t}: SRTF expropia a ${running.id} (restante ${running.remaining}) por ${bestReady.id} (restante ${bestReady.remaining}).`,
                        'warn'
                    );
                }
            }

            // 4. Si no hay proceso en ejecución y no estamos en medio de un despacho, intentar despachar.
            if (this.runningId === null && this.dispatchRemaining === 0) {
                const candidate = this.pickNextReady();
                if (candidate) {
                    if (this.dispatcherCost > 0 && this.pendingDispatch) {
                        this.dispatchRemaining = this.dispatcherCost;
                        this.pendingDispatch = false;
                    } else if (this.dispatcherCost > 0 && t === 0 && this.cpuTimeline.length === 0) {
                        this.dispatchRemaining = this.dispatcherCost;
                    } else if (this.dispatcherCost > 0 && this.cpuTimeline.length > 0) {
                        const prevSlot = this.cpuTimeline[this.cpuTimeline.length - 1];
                        if (prevSlot.type === 'idle') {
                            this.dispatchRemaining = this.dispatcherCost;
                        }
                    }

                    if (this.dispatchRemaining === 0) {
                        this.removeFromReady(candidate.id);
                        this.transition(candidate, PROCESS_EVENTS.DISPATCH);
                        this.runningId = candidate.id;
                        this.quantumUsed = 0;
                        this.addLog(`t=${t}: CPU asignada a ${candidate.id}.`, 'good');
                    }
                }
            }

            // 5. Ejecutar este tick [t, t + 1].
            let slot;
            if (this.dispatchRemaining > 0) {
                this.dispatchRemaining -= 1;
                this.dispatcherTicks += 1;
                slot = {
                    tick: t,
                    type: 'dispatcher',
                    processId: null,
                    readyQueue: [...this.readyQueue],
                    blocked: this.runtimes.filter((r) => r.status === PROCESS_STATES.BLOCKED).map((r) => r.id),
                };
                if (this.dispatchRemaining === 0) {
                    // Al finalizar el despachador, el siguiente tick seleccionará y ejecutará al elegido.
                    this.pendingDispatch = false;
                }
            } else if (this.runningId !== null) {
                const running = this.runtimeMap.get(this.runningId);
                if (running.firstCpuTick === null) {
                    running.firstCpuTick = t;
                }
                running.executed += 1;
                running.remaining -= 1;
                this.quantumUsed += 1;

                slot = {
                    tick: t,
                    type: 'process',
                    processId: running.id,
                    readyQueue: [...this.readyQueue],
                    blocked: this.runtimes.filter((r) => r.status === PROCESS_STATES.BLOCKED).map((r) => r.id),
                };
            } else {
                this.idleTicks += 1;
                slot = {
                    tick: t,
                    type: 'idle',
                    processId: null,
                    readyQueue: [...this.readyQueue],
                    blocked: this.runtimes.filter((r) => r.status === PROCESS_STATES.BLOCKED).map((r) => r.id),
                };
            }

            // 6. Registrar estado por proceso en el tick [t, t + 1] y avanzar contadores de espera/bloqueo.
            for (const rt of this.runtimes) {
                if (rt.id === slot.processId && slot.type === 'process') {
                    rt.timeline.push('running');
                } else if (rt.status === PROCESS_STATES.READY) {
                    rt.waitTime += 1;
                    rt.timeline.push('ready');
                } else if (rt.status === PROCESS_STATES.BLOCKED) {
                    rt.blockedTime += 1;
                    rt.blockRemaining -= 1;
                    rt.timeline.push('blocked');
                } else {
                    rt.timeline.push('none');
                }
            }

            this.cpuTimeline.push(slot);
            this.tick += 1;

            // 7. Evaluar eventos al final del tick (t + 1): finalización, bloqueo E/S o expiración de quantum.
            if (slot.type === 'process' && this.runningId !== null) {
                const running = this.runtimeMap.get(this.runningId);
                if (running.remaining === 0) {
                    running.finishTick = this.tick;
                    this.transition(running, PROCESS_EVENTS.FINISH);
                    this.addLog(`t=${this.tick}: ${running.id} finaliza su ejecución (If=${running.finishTick}).`, 'good');
                    this.runningId = null;
                    this.quantumUsed = 0;
                    if (this.dispatcherCost > 0) this.pendingDispatch = true;
                } else {
                    const blockEvent = running.blocks.find((b) => b.atExecuted === running.executed);
                    if (blockEvent) {
                        this.transition(running, PROCESS_EVENTS.BLOCK);
                        running.blockRemaining = blockEvent.duration;
                        this.addLog(
                            `t=${this.tick}: ${running.id} solicita E/S y se bloquea (${blockEvent.duration} u.t.).`,
                            'warn'
                        );
                        this.runningId = null;
                        this.quantumUsed = 0;
                        if (this.dispatcherCost > 0) this.pendingDispatch = true;
                    } else if (
                        this.algorithm === SCHEDULING_ALGORITHMS.RR &&
                        this.quantumUsed >= this.quantum
                    ) {
                        // Solo expropiamos si hay otros listos o si hay que conmutar; si nadie espera, continúa sin desperdiciar despachador
                        // salvo cuando llegan/se desbloquean justo en este instante t+1 (lo comprobamos antes del dispatch en t+1).
                        const anyoneWaitingNow = this.readyQueue.length > 0 ||
                            this.runtimes.some((r) =>
                                (r.status === PROCESS_STATES.NEW && r.arrival === this.tick) ||
                                (r.status === PROCESS_STATES.BLOCKED && r.blockRemaining === 0)
                            );
                        if (anyoneWaitingNow) {
                            this.transition(running, PROCESS_EVENTS.PREEMPT);
                            this.enqueueReady(running);
                            this.addLog(
                                `t=${this.tick}: Quantum agotado (Q=${this.quantum}) para ${running.id}; vuelve a LISTO.`
                            );
                            this.runningId = null;
                            this.quantumUsed = 0;
                            if (this.dispatcherCost > 0) this.pendingDispatch = true;
                        } else {
                            this.quantumUsed = 0;
                        }
                    }
                }
            }

            return true;
        }

        runToCompletion(maxTicks = null) {
            const estimated = this.specs.reduce(
                (acc, s) => Math.max(acc, s.arrival) + s.burst + s.totalBlockDuration(),
                0
            );
            const limit = maxTicks ?? Math.max(5000, estimated * (this.dispatcherCost + 2) + 100);
            while (!this.isFinished() && this.tick < limit) {
                if (!this.step()) break;
            }
            return this.getReport();
        }

        getMetricsForProcess(rt) {
            const finished = rt.status === PROCESS_STATES.TERMINATED;
            const totalElapsed = this.tick;
            const turnaround = finished ? rt.finishTick - rt.arrival : null;
            const lostTime = finished ? turnaround - rt.burst : null;
            const penalty = finished ? turnaround / rt.burst : null;
            const responseTime = rt.firstCpuTick !== null ? rt.firstCpuTick - rt.arrival : null;
            const cpuShare = totalElapsed > 0 ? rt.executed / totalElapsed : 0;

            return {
                id: rt.id,
                name: rt.name,
                arrival: rt.arrival,
                burst: rt.burst,
                executed: rt.executed,
                remaining: rt.remaining,
                waitTime: rt.waitTime,
                blockedTime: rt.blockedTime,
                finishTick: rt.finishTick,
                turnaround,
                lostTime,
                penalty,
                responseTime,
                cpuShare,
                status: rt.status,
                blocks: rt.blocks,
                timeline: rt.timeline,
            };
        }

        getReport() {
            const totalTicks = this.tick;
            const rows = this.runtimes.map((rt) => this.getMetricsForProcess(rt));
            const finishedRows = rows.filter((r) => r.finishTick !== null);
            const processCpuTicks = this.runtimes.reduce((sum, rt) => sum + rt.executed, 0);
            const totalCpuBusy = processCpuTicks + this.dispatcherTicks;

            const avg = (arr, getter) => {
                if (arr.length === 0) return null;
                return arr.reduce((sum, item) => sum + getter(item), 0) / arr.length;
            };

            return {
                algorithm: this.algorithm,
                quantum: this.quantum,
                dispatcherCost: this.dispatcherCost,
                finished: this.isFinished(),
                totalTicks,
                processCpuTicks,
                dispatcherTicks: this.dispatcherTicks,
                totalCpuBusy,
                idleTicks: this.idleTicks,
                cpuUtilization: totalTicks > 0 ? processCpuTicks / totalTicks : 0,
                dispatcherShare: totalTicks > 0 ? this.dispatcherTicks / totalTicks : 0,
                averages: {
                    burst: avg(rows, (r) => r.burst),
                    waitTime: avg(finishedRows, (r) => r.waitTime),
                    blockedTime: avg(finishedRows, (r) => r.blockedTime),
                    turnaround: avg(finishedRows, (r) => r.turnaround),
                    lostTime: avg(finishedRows, (r) => r.lostTime),
                    penalty: avg(finishedRows, (r) => r.penalty),
                    responseTime: avg(finishedRows, (r) => r.responseTime),
                },
                rows,
                cpuTimeline: this.cpuTimeline,
                readyQueue: [...this.readyQueue],
                runningId: this.runningId,
                quantumUsed: this.quantumUsed,
                logs: this.logs,
            };
        }

        static compareAll({processes, quantum = 3, dispatcherCost = 0, dispatcherOnlyOnRR = false}) {
            const algos = [
                SCHEDULING_ALGORITHMS.FCFS,
                SCHEDULING_ALGORITHMS.SJF,
                SCHEDULING_ALGORITHMS.SRTF,
                SCHEDULING_ALGORITHMS.RR,
            ];
            return algos.map((algorithm) => {
                const cost = dispatcherOnlyOnRR
                    ? (algorithm === SCHEDULING_ALGORITHMS.RR ? Math.max(1, dispatcherCost) : 0)
                    : dispatcherCost;
                const engine = new SchedulerEngine({processes, algorithm, quantum, dispatcherCost: cost});
                return engine.runToCompletion();
            });
        }
    }

    NS.SchedulerEngine = SchedulerEngine;
})();
