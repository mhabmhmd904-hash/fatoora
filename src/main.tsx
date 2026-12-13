import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import './index.css'

/**
 * The app can be served from the domain root (pages.dev, a custom domain) or
 * from a sub-path (GitHub Pages serves it at /<repo>/). Vite's BASE_URL carries
 * that prefix at build time, and React Router needs it as its basename, or every
 * link and deep link would resolve against the domain root instead.
 */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter basename={basename || undefined}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </React.StrictMode>,
)
