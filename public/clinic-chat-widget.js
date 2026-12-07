// Both the staff header and the public chat page use this launcher.
(() => {
  let scriptReady
  let lifecycle = Promise.resolve()

  function getChat() {
    if (window.voiceflow?.chat) return Promise.resolve(window.voiceflow.chat)
    if (!scriptReady) {
      scriptReady = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://cdn.voiceflow.com/widget-next/bundle.mjs'
        const fail = () => {
          script.remove()
          scriptReady = undefined
          reject(new Error('Voiceflow could not load'))
        }
        script.onerror = fail
        script.onload = () => window.voiceflow?.chat ? resolve(window.voiceflow.chat) : fail()
        document.head.append(script)
      })
    }
    return scriptReady
  }

  class ClinicChatLauncher extends HTMLElement {
    connectedCallback() {
      this.addEventListener('click', this.onClick)
      window.addEventListener('message', this.onMessage)
    }

    disconnectedCallback() {
      this.removeEventListener('click', this.onClick)
      window.removeEventListener('message', this.onMessage)
      lifecycle = lifecycle.then(async () => {
        if (this.chat) await this.chat.destroy()
        this.chat = undefined
      }).catch(() => { this.chat = undefined })
    }

    onClick = (event) => {
      const button = event.target.closest('button')
      if (!button || button.disabled) return
      const status = this.querySelector('[role="status"]')
      button.disabled = true
      status.textContent = this.chat ? '' : 'Connecting…'
      lifecycle = lifecycle.then(async () => {
        const chat = await getChat()
        if (!this.isConnected) return
        if (!this.chat) {
          await chat.load({
            verify: { projectID: '6b155fb28c570bca3304d0f7' },
            url: 'https://general-runtime.voiceflow.com',
            voice: { url: 'https://runtime-api.voiceflow.com' },
            assistant: { persistence: 'memory' }
          })
          this.chat = chat
        }
        if (!this.isConnected) return
        chat.show()
        await chat.open()
        button.setAttribute('aria-expanded', 'true')
        status.textContent = ''
      }).catch(() => {
        status.textContent = 'Could not open chat. Try again.'
      }).finally(() => { button.disabled = false })
    }

    onMessage = (event) => {
      if (!this.chat || event.source !== window || typeof event.data !== 'string') return
      if (!event.data.startsWith('{"type":"voiceflow:close"')) return
      this.chat.hide()
      const button = this.querySelector('button')
      button.setAttribute('aria-expanded', 'false')
      button.focus({ preventScroll: true })
    }
  }

  customElements.define('clinic-chat-launcher', ClinicChatLauncher)
})()
