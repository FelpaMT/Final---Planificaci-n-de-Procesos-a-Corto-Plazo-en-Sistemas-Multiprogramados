(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {
        SCHEDULING_ALGORITHMS,
        SchedulerEngine,
        createPresetProcesses,
    } = NS;

    class App {
        constructor(root) {
            this.root = root;
            this.presetId = 'taller-excel';
            this.algorithm = SCHEDULING_ALGORITHMS.FCFS;
            this.quantum = 3;
            this.dispatcherCost = 0;
            this.processes = createPresetProcesses(this.presetId);
            this.playTimer = null;

            this.schedulerPanel = root.querySelector('scheduler-panel');
            this.processList = root.querySelector('process-list');
            this.ganttChart = root.querySelector('gantt-chart');
            this.cpuStats = root.querySelector('cpu-stats');
            this.metricsTable = root.querySelector('metrics-table');
            this.comparisonPanel = root.querySelector('comparison-panel');
            this.eventLog = root.querySelector('event-log');

            this.bindEvents();
            this.initEngine(true);
        }

        bindEvents() {
            this.root.addEventListener('preset-change', (e) => {
                this.stopPlaying();
                this.presetId = e.detail.presetId;
                this.processes = createPresetProcesses(this.presetId);
                this.initEngine(true);
            });

            this.root.addEventListener('algorithm-change', (e) => {
                this.stopPlaying();
                this.algorithm = e.detail.algorithm;
                this.initEngine(true);
            });

            this.root.addEventListener('quantum-change', (e) => {
                this.stopPlaying();
                this.quantum = e.detail.quantum;
                this.initEngine(true);
            });

            this.root.addEventListener('dispatcher-change', (e) => {
                this.stopPlaying();
                this.dispatcherCost = e.detail.dispatcherCost;
                this.initEngine(true);
            });

            this.root.addEventListener('sim-run-all', () => {
                this.stopPlaying();
                this.engine.runToCompletion();
                this.render();
            });

            this.root.addEventListener('sim-step', () => {
                this.stopPlaying();
                this.engine.step();
                this.render();
            });

            this.root.addEventListener('sim-toggle-play', () => {
                if (this.playTimer) {
                    this.stopPlaying();
                    this.render();
                } else {
                    this.startPlaying();
                }
            });

            this.root.addEventListener('sim-reset', () => {
                this.stopPlaying();
                this.initEngine(false);
            });

            this.root.addEventListener('process-add', (e) => {
                this.stopPlaying();
                this.processes.push(e.detail.spec);
                this.initEngine(true);
            });

            this.root.addEventListener('process-remove', (e) => {
                if (this.processes.length <= 1) {
                    this.eventLog.add('Debe permanecer al menos un proceso en la simulación.', 'warn');
                    return;
                }
                this.stopPlaying();
                this.processes = this.processes.filter((p) => p.id !== e.detail.id);
                this.initEngine(true);
            });
        }

        initEngine(autoRun = true) {
            this.engine = new SchedulerEngine({
                processes: this.processes,
                algorithm: this.algorithm,
                quantum: this.quantum,
                dispatcherCost: this.dispatcherCost,
            });
            if (autoRun) {
                this.engine.runToCompletion();
            }
            this.render();
        }

        startPlaying() {
            if (this.engine.isFinished()) {
                this.engine.reset();
            }
            this.playTimer = window.setInterval(() => {
                const stepped = this.engine.step();
                if (!stepped || this.engine.isFinished()) {
                    this.stopPlaying();
                }
                this.render();
            }, 180);
            this.render();
        }

        stopPlaying() {
            if (this.playTimer !== null) {
                window.clearInterval(this.playTimer);
                this.playTimer = null;
            }
        }

        render() {
            const report = this.engine.getReport();

            this.schedulerPanel.setState({
                algorithm: this.algorithm,
                quantum: this.quantum,
                dispatcherCost: this.dispatcherCost,
                playing: this.playTimer !== null,
                finished: report.finished,
            });

            this.processList.data = this.processes.map((spec) => ({
                spec,
                runtime: this.engine.runtimeMap.get(spec.id),
            }));

            this.ganttChart.data = report;
            this.cpuStats.data = report;
            this.metricsTable.data = report;

            const compKey = `${this.presetId}|${this.quantum}|${this.dispatcherCost}|${this.processes.map((p) => `${p.id}:${p.arrival}:${p.burst}:${p.blocks.map((b) => `${b.atExecuted}:${b.duration}`).join(',')}`).join(';')}`;
            if (this._lastCompKey !== compKey) {
                this._lastCompKey = compKey;
                this.comparisonPanel.data = {
                    comparisons: SchedulerEngine.compareAll({
                        processes: this.processes,
                        quantum: this.quantum,
                        dispatcherCost: this.dispatcherCost,
                    }),
                    quantum: this.quantum,
                    dispatcherCost: this.dispatcherCost,
                };
            }
            this.eventLog.setLogs(report.logs);
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        new App(document.querySelector('#app'));
    });
})();
