document.querySelectorAll('[data-barcode-keyboard]').forEach(function (button) {
    var input = document.getElementById(button.getAttribute('aria-controls'));

    button.addEventListener('click', function () {
        var fullKeyboard = input.inputMode === 'numeric';
        input.inputMode = fullKeyboard ? 'text' : 'numeric';
        button.setAttribute('aria-pressed', String(fullKeyboard));
        input.focus();
    });
});
