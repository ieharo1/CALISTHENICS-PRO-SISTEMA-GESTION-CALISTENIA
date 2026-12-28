import { beforeEach, describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import Barcode128 from '../components/Barcode128'
import ProductTile from '../components/ProductTile'
import { useCart } from '../lib/cart'

describe('tienda y facturación', () => {
  beforeEach(() => useCart.setState({ carts: {} }))

  it('el carrito suma, cambia cantidades y es por gimnasio', () => {
    const p = { id: 7, name: 'Shaker', price_with_tax: '9.20', category: 'accessories', color: '#F43F5E' }
    useCart.getState().add(1, p)
    useCart.getState().add(1, p, 2)
    useCart.getState().add(2, p)
    expect(useCart.getState().items(1)).toHaveLength(1)
    expect(useCart.getState().items(1)[0].quantity).toBe(3)
    useCart.getState().setQty(1, 7, 0)
    expect(useCart.getState().items(1)).toHaveLength(0)
    expect(useCart.getState().items(2)[0].quantity).toBe(1)
  })

  it('dibuja el código de barras de la clave de acceso', () => {
    const key = '2812202601309184721200110010010000000011234567813'
    const { container } = render(<Barcode128 value={key} />)
    expect(container.querySelector('svg').getAttribute('aria-label')).toContain(key)
    // inicio + 25 pares + verificador + fin = 28 símbolos de 3 barras, más la barra final del cierre
    expect(container.querySelectorAll('rect').length).toBe(28 * 3 + 1)
  })

  it('el recuadro del producto usa el ícono de su categoría', () => {
    const { container } = render(<ProductTile product={{ category: 'drinks', color: '#06B6D4' }} />)
    expect(container.querySelector('svg')).not.toBeNull()
  })
})

describe('calificaciones', () => {
  it('muestra el promedio con estrellas llenas según la nota', async () => {
    const { Stars } = await import('../components/Stars')
    const { container, getByText } = render(<Stars value={4.3} count={12} />)
    expect(getByText('4.3')).toBeInTheDocument()
    expect(getByText('(12)')).toBeInTheDocument()
    expect(container.querySelectorAll('svg.fill-amber-400')).toHaveLength(4)
  })
})
