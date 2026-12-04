(() => {
    const form = document.querySelector('#label-settings');
    const stock = document.querySelector('#stock');
    const dimensions = document.querySelector('.dimensions');
    const widthInput = document.querySelector('#label-width');
    const heightInput = document.querySelector('#label-height');
    const preview = document.querySelector('#label-preview');
    const sizeRule = document.querySelector('#print-size');
    const count = document.querySelector('#label-count');
    const status = document.querySelector('#job-status');
    const dymo = document.querySelector('#print-dymo');
    const note = document.querySelector('#printer-note');
    const local = document.querySelector('#print-local');
    const originals = Array.from(preview.children, label => ({ label, text: label.textContent.trim().replace(/\s+/g, ' ') }));
    const onlineNote = note?.textContent;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '700 100px "DejaVu Sans", Arial, sans-serif';
    let busy = false;

    function fit({ label, text }, width, height) {
        const words = (form.elements.letter_case.value === 'upper' ? text.toUpperCase() : text).split(' ');
        let lines = [words.join(' ')];
        function fontSize(candidate) {
            const longest = Math.max(...candidate.map(line => measure.measureText(line).width));
            return Math.min((width - 8) / (longest / 100), (height - 7) / (candidate.length * 1.12), 10.58);
        }

        let size = fontSize(lines);
        for (let split = 1; split < words.length; split++) {
            const candidate = [words.slice(0, split).join(' '), words.slice(split).join(' ')];
            const candidateSize = fontSize(candidate);
            if (candidateSize > size) {
                size = candidateSize;
                lines = candidate;
            }
        }
        label.firstElementChild.textContent = lines.join('\n');
        label.style.setProperty('--text-size', `${size}mm`);
        label.style.setProperty('--relative-size', `${100 * size / width}cqw`);
    }

    function update() {
        const isRoll = stock.value === 'roll';
        dimensions.hidden = stock.value !== 'custom';
        widthInput.disabled = heightInput.disabled = dimensions.hidden;
        const [width, height] = isRoll
            ? [Number(form.dataset.stockWidth), Number(form.dataset.stockHeight)]
            : dimensions.hidden ? stock.value.split('x').map(Number) : [widthInput.valueAsNumber, heightInput.valueAsNumber];
        const valid = form.checkValidity();
        if (dymo) {
            dymo.disabled = busy || !valid || !isRoll;
            note.textContent = isRoll ? onlineNote : 'Use browser printing for this size. Direct DYMO printing uses the installed roll.';
        }
        local.disabled = !valid;
        count.textContent = valid ? `${originals.length * form.elements.copies.valueAsNumber} to print` : 'Check the label settings';
        if (!valid) return;
        sizeRule.textContent = `@page { size: ${width}mm ${height}mm; margin: 0; }`;
        preview.style.setProperty('--label-width', `${width}mm`);
        preview.style.setProperty('--label-height', `${height}mm`);
        preview.style.setProperty('--label-ratio', `${width} / ${height}`);
        preview.dataset.decoration = form.elements.decoration.value;
        preview.dataset.case = form.elements.letter_case.value;
        originals.forEach(label => fit(label, width, height));
    }

    async function json(url, options = {}) {
        const response = await fetch(url, { ...options, headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12000) });
        if (!response.headers.get('Content-Type')?.includes('application/json')) {
            throw new Error('The Library could not confirm the request. Check that you are signed in.');
        }
        const data = await response.json();
        if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'The Library could not accept the print request.');
        return data;
    }

    async function watch(url) {
        const messages = {
            queued: 'Queued. Waiting for the DYMO worker.',
            sending: 'Sending to the DYMO.',
            failed: 'Printing failed. Check the DYMO queue before retrying.',
            unconfirmed: 'Delivery is unconfirmed. Check the DYMO queue before printing again.',
        };
        let delay = 3000;
        while (true) {
            try {
                const job = await json(url);
                status.textContent = job.status === 'submitted'
                    ? `Sent ${job.count} to the DYMO · ${job.spool_id}`
                    : messages[job.status];
                if (job.status !== 'queued' && job.status !== 'sending') return;
                delay = 3000;
            } catch {
                status.textContent = 'Status temporarily unavailable. The Library will keep checking this job.';
                delay = 10000;
            }
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }

    form.addEventListener('input', update);
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!dymo || dymo.disabled) return;
        const body = new URLSearchParams(new FormData(form));
        body.set('_csrf', window.csrfToken());
        busy = true;
        update();
        status.textContent = 'Queuing labels…';
        try {
            const { status_url: url } = await json(form.action, { method: 'POST', body });
            await watch(url);
            form.elements.job_id.value = crypto.randomUUID();
        } catch (error) {
            status.textContent = `${error.message} Retry here to check the same request.`;
        } finally {
            busy = false;
            update();
        }
    });

    function clearCopies() {
        preview.querySelectorAll('.print-copy').forEach(label => label.remove());
    }

    local.addEventListener('click', () => {
        if (!form.reportValidity()) return;
        clearCopies();
        for (let copy = 1; copy < form.elements.copies.valueAsNumber; copy++) {
            originals.forEach(({ label }) => {
                const duplicate = label.cloneNode(true);
                duplicate.classList.add('print-copy');
                duplicate.setAttribute('aria-hidden', 'true');
                preview.append(duplicate);
            });
        }
        window.print();
    });
    window.addEventListener('afterprint', clearCopies);
    update();
})();
