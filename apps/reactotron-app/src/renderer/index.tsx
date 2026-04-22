import "v8-compile-cache"
import React from "react"
import { createRoot, Root } from "react-dom/client"
import { ReactotronAppProvider } from "reactotron-core-ui"

import "./global.css"

import App from "./App"

declare global {
  interface Window {
    __REACTOTRON_ROOT__?: Root
  }
}

function render() {
  if (!window.__REACTOTRON_ROOT__) {
    window.__REACTOTRON_ROOT__ = createRoot(document.getElementById("app"))
  }
  window.__REACTOTRON_ROOT__.render(
    <ReactotronAppProvider>
      <App />
    </ReactotronAppProvider>
  )
}

render()

// accept it like it's hot
if ((module as any).hot) {
  ;(module as any).hot.accept(["./App", "./global.css"], () => {
    render()
  })
}
