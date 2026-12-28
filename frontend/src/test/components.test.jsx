import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ExerciseFigure from '../components/ExerciseFigure'
import { Badge, Empty, Stat } from '../components/ui'
import { Heatmap } from '../components/charts'
import Login from '../pages/public/Login'

describe('componentes', () => {
  it('dibuja la figura de cada patrón de movimiento', () => {
    for (const p of ['push', 'pull', 'squat', 'hinge', 'lunge', 'core', 'hold', 'dip', 'cardio', 'row', 'bentrow', 'curl', 'press', 'hang', 'bridge']) {
      const { container, unmount } = render(<ExerciseFigure pattern={p} title={p} />)
      expect(container.querySelectorAll('line').length).toBeGreaterThan(5)
      unmount()
    }
  })

  it('muestra estadísticas y estados vacíos', () => {
    render(<><Stat label="Socios activos" value={42} /><Badge>Al día</Badge><Empty title="Nada por aquí" /></>)
    expect(screen.getByText('Socios activos')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('Nada por aquí')).toBeInTheDocument()
  })

  it('arma el mapa de actividad por semanas', () => {
    const days = Array.from({ length: 21 }, (_, i) => ({ date: `2026-06-${String(i + 1).padStart(2, '0')}`, count: i % 3 === 0 ? 1 : 0 }))
    const { container } = render(<Heatmap days={days} />)
    expect(container.querySelectorAll('[title*="entreno"]').length).toBe(21)
  })

  it('la pantalla de entrada tiene el formulario y la demo', () => {
    render(<MemoryRouter><Login /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Entra a tu gimnasio' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Entrar/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Socio' })).toBeInTheDocument()
  })
})
