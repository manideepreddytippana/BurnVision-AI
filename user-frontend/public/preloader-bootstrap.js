/* The startup screen is available before the application bundle is ready. */
;(function () {
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    var deadline = 0
    var state = {
        active: !motion.matches,
        progress: 1,
        claim: function () {
            clearTimeout(deadline)
            deadline = setTimeout(function () {
                state.finish('timeout')
            }, 15000)
        },
        setProgress: function (value) {
            state.progress = Math.max(state.progress, Math.min(100, value))
            var count = document.querySelector('[data-bv-intro-count]')
            var fill = document.querySelector('[data-bv-intro-fill]')
            if (count)
                count.textContent = String(Math.floor(state.progress)).padStart(
                    3,
                    '0'
                )
            if (fill)
                fill.style.transform = 'scaleX(' + state.progress / 100 + ')'
        },
        finish: function (reason) {
            if (!state.active) return
            state.active = false
            clearTimeout(deadline)
            document.documentElement.classList.remove('bv-preloading')
            var root = document.getElementById('root')
            var intro = document.getElementById('bv-page-preloader')
            var restoreFocus = intro && intro.contains(document.activeElement)
            if (intro) intro.hidden = true
            if (root) {
                root.inert = false
                if (restoreFocus) root.focus({ preventScroll: true })
            }
            motion.removeEventListener('change', onMotion)
            window.dispatchEvent(
                new CustomEvent('burnvision:preloader-complete', {
                    detail: { reason: reason || 'complete' },
                })
            )
        },
    }
    window.__burnvisionPreloader = state
    if (!state.active) return

    document.documentElement.classList.add('bv-preloading')
    function onMotion(event) {
        if (event.matches) state.finish('reduced-motion')
    }
    // Even a failed application bundle must not leave a blocking curtain behind.
    deadline = setTimeout(function () {
        state.finish('timeout')
    }, 12000)
    motion.addEventListener('change', onMotion)
})()
