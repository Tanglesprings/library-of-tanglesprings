function focusRetailReview(card) {
    card.focus({preventScroll: true});
    card.scrollIntoView({block: 'start'});
}

function returnToScan() {
    var next = document.querySelector('[data-scan-next]');
    if (next && next.getClientRects().length) {
        next.focus();
        return;
    }
    var barcode = document.querySelector('#isbn-input, #shelf-fill-barcode');
    if (!barcode) return;
    if (window.matchMedia('(pointer: fine)').matches) barcode.focus({preventScroll: true});
    barcode.scrollIntoView({block: 'center'});
}

document.addEventListener('click', function (event) {
    var skip = event.target.closest('[data-skip-retail]');
    if (!skip) return;
    skip.closest('[data-retail-review]').remove();
    returnToScan();
});

document.addEventListener('htmx:beforeSwap', function (event) {
    var card = event.detail.target;
    if (!card || !card.hasAttribute('data-retail-review')) return;
    var template = document.createElement('template');
    template.innerHTML = event.detail.serverResponse.trim();
    var result = template.content.querySelector('[data-scan-status]');
    if (!result) return;
    if (result.dataset.scanStatus !== 'error') {
        if (event.detail.shouldSwap) {
            var toast = scanCardToast(result);
            showToast(toast.text, toast.type);
            requestAnimationFrame(returnToScan);
        }
        return;
    }

    event.preventDefault();
    var error = card.querySelector('[data-retail-review-error]');
    error.replaceChildren(result);
});
