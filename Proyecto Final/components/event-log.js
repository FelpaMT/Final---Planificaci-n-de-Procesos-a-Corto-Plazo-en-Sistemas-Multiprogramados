(function () {
    class EventLog extends HTMLElement {
        connectedCallback() {
            if (!this.querySelector('.log')) {
                this.innerHTML = `<div class="log" data-role="lines"></div>`;
            }
        }

        setLogs(logs) {
            const el = this.querySelector('[data-role="lines"]');
            if (!el) return;
            el.innerHTML = '';
            for (const entry of logs) {
                const line = document.createElement('div');
                if (entry.kind) line.className = entry.kind;
                line.textContent = entry.message;
                el.appendChild(line);
            }
            el.scrollTop = el.scrollHeight;
        }

        add(message, kind = '') {
            const el = this.querySelector('[data-role="lines"]');
            if (!el) return;
            const line = document.createElement('div');
            if (kind) line.className = kind;
            line.textContent = message;
            el.appendChild(line);
            el.scrollTop = el.scrollHeight;
        }

        clear() {
            const el = this.querySelector('[data-role="lines"]');
            if (el) el.innerHTML = '';
        }
    }

    customElements.define('event-log', EventLog);
})();
