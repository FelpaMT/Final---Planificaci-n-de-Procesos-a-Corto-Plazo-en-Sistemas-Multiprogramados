(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {createTransition} = NS;

    const PROCESS_STATES = Object.freeze({
        NEW: 'NEW',
        READY: 'READY',
        RUNNING: 'RUNNING',
        BLOCKED: 'BLOCKED',
        TERMINATED: 'TERMINATED',
    });

    const PROCESS_EVENTS = Object.freeze({
        ADMIT: 'ADMIT',
        DISPATCH: 'DISPATCH',
        PREEMPT: 'PREEMPT',
        BLOCK: 'BLOCK',
        UNBLOCK: 'UNBLOCK',
        FINISH: 'FINISH',
    });

    const TRANSITIONS = Object.freeze({
        [PROCESS_STATES.NEW]: {
            [PROCESS_EVENTS.ADMIT]: PROCESS_STATES.READY,
        },
        [PROCESS_STATES.READY]: {
            [PROCESS_EVENTS.DISPATCH]: PROCESS_STATES.RUNNING,
        },
        [PROCESS_STATES.RUNNING]: {
            [PROCESS_EVENTS.PREEMPT]: PROCESS_STATES.READY,
            [PROCESS_EVENTS.BLOCK]: PROCESS_STATES.BLOCKED,
            [PROCESS_EVENTS.FINISH]: PROCESS_STATES.TERMINATED,
        },
        [PROCESS_STATES.BLOCKED]: {
            [PROCESS_EVENTS.UNBLOCK]: PROCESS_STATES.READY,
        },
        [PROCESS_STATES.TERMINATED]: {},
    });

    NS.PROCESS_STATES = PROCESS_STATES;
    NS.PROCESS_EVENTS = PROCESS_EVENTS;
    NS.processTransition = createTransition(TRANSITIONS);
})();
