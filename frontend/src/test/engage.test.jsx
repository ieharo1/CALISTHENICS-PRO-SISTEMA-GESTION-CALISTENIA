import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Home, Users } from 'lucide-react'
import CommandPalette from '../components/CommandPalette'
import { Medallion } from '../components/Medallion'

vi.mock('../lib/api', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: { groups: [] } })) } }))

describe('buscador y medallas', () => {
  it('el buscador filtra las páginas del menú sin importar las tildes', () => {
    const pages = [{ to: '/inicio', label: 'Inicio', icon: Home }, { to: '/retencion', label: 'Retención', icon: Users }]
    render(<MemoryRouter><CommandPalette open onClose={() => {}} pages={pages} /></MemoryRouter>)
    expect(screen.getByText('Inicio')).toBeTruthy()
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar' }), { target: { value: 'retencion' } })
    expect(screen.queryByText('Inicio')).toBeNull()
    expect(screen.getByText('Retención')).toBeTruthy()
  })

  it('la medalla bloqueada muestra el candado', () => {
    const { container, rerender } = render(<Medallion icon="trophy" tier="gold" unlocked={false} />)
    expect(container.querySelectorAll('svg').length).toBe(2)
    rerender(<Medallion icon="trophy" tier="gold" unlocked />)
    expect(container.querySelectorAll('svg').length).toBe(1)
  })
})
