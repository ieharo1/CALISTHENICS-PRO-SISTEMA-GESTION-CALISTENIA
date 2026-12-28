import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Kiosk from '../pages/staff/Kiosk'
import ImportMembers from '../components/ImportMembers'
import { useSession } from '../store/session'

vi.mock('jsqr', () => ({ default: () => null }))

describe('ventas y entrada', () => {
  it('el kiosko arma el código con el teclado y lo borra', () => {
    useSession.setState({ memberships: [{ gym: { id: 1, name: 'Fuerza Urbana' }, role: 'reception', branches: [] }], activeGymId: 1 })
    render(<MemoryRouter><Kiosk /></MemoryRouter>)
    expect(screen.getByText('Fuerza Urbana')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Entrar' }).disabled).toBe(true)
    ;['1', '0', '0', '7'].forEach((k) => fireEvent.click(screen.getByRole('button', { name: k })))
    expect(screen.getByText('1007')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Borrar' }))
    expect(screen.getByText('100')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Entrar' }).disabled).toBe(false)
  })

  it('el importador explica qué columnas entiende', () => {
    render(<ImportMembers open onClose={() => {}} onDone={() => {}} />)
    expect(screen.getByText('Arrastra tu Excel o CSV aquí')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Descargar plantilla/ })).toBeTruthy()
  })
})
