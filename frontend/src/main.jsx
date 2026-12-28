import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import './index.css'
import { setupPwa } from './lib/pwa'

setupPwa()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
      <Toaster
        position="top-center"
        toastOptions={{
          style: { background: '#1A2029', color: '#F0F3F7', border: '1px solid #2D3544', borderRadius: '14px', fontSize: '14px' },
          success: { iconTheme: { primary: '#34D399', secondary: '#1A2029' } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>,
)
