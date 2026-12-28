import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ExerciseMedia from '../components/ExerciseMedia'
import { Badge, Empty, Stat } from '../components/ui'
import { Heatmap } from '../components/charts'
import Login from '../pages/public/Login'

describe('componentes', () => {
  it('anima las dos posturas del ejercicio y tiene lámina sin imágenes', () => {
    const images = ['/ejercicios/0087-relaxation.svg', '/ejercicios/0087-tension.svg']
    const { container, rerender } = render(<ExerciseMedia exercise={{ name: 'Dominadas', images }} />)
    const imgs = container.querySelectorAll('img')
    expect(imgs).toHaveLength(2)
    expect(imgs[0]).toHaveClass('pose-a')
    expect(imgs[1]).toHaveClass('pose-b')
    expect(screen.getByAltText('Dominadas')).toBeInTheDocument()

    rerender(<ExerciseMedia exercise={{ name: 'Dominadas', images }} paused />)
    expect(container.querySelector('.poses-paused')).not.toBeNull()

    rerender(<ExerciseMedia exercise={{ name: 'L-sit', muscle_group: 'core', images: [] }} />)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('img', { name: 'L-sit' })).toHaveTextContent('Core')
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
