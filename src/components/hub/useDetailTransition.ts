import { nextTick, useTemplateRef, watch, onBeforeUnmount } from 'vue'

export function useDetailTransition(props: { visible: boolean; detailMode: string }) {
  const shell = useTemplateRef<HTMLElement>('shell')
  const animations: Animation[] = []
  const cancel = () => animations.splice(0).forEach(animation => animation.cancel())
  onBeforeUnmount(cancel)

  watch(() => [props.visible, props.detailMode] as const, async ([open, mode], [wasOpen, previous], onCleanup) => {
    const body = shell.value
    const dialog = body?.closest<HTMLElement>('.hub-detail-dialog')
    // Capture the interpolated size before canceling a previous transition.
    const from = body?.getBoundingClientRect()
    cancel()
    if (!open || !wasOpen || mode === previous || !body || !dialog) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    if (!from?.width) return
    let stale = false
    onCleanup(() => {
      stale = true
    })
    await nextTick()
    if (stale || !body.isConnected) return
    const to = body.getBoundingClientRect()
    const timing = { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
    if (from.width !== to.width) {
      animations.push(dialog.animate([{ width: from.width + 'px' }, { width: to.width + 'px' }], timing))
    }
    animations.push(body.animate([{ height: from.height + 'px' }, { height: to.height + 'px' }], timing))
    const content = body.querySelector('.dialog-config-body, .dialog-single-body')
    if (content) {
      animations.push(content.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: 65, duration: 170, fill: 'backwards', easing: 'ease-out'
      }))
    }
  })
}
