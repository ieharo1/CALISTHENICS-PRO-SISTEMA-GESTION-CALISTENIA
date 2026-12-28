import { describe, expect, it } from 'vitest'
import { hexToRgb, kg, money, parseDate, relativeDays, seconds, signed } from '../lib/format'

describe('format', () => {
  it('formatea dinero en dólares', () => {
    expect(money(30, 'USD')).toMatch(/30/)
    expect(money(12.5, 'USD')).toMatch(/12,50|12\.50/)
  })
  it('lee fechas AAAA-MM-DD como fecha local', () => {
    const d = parseDate('2026-03-05')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(2)
    expect(d.getDate()).toBe(5)
  })
  it('muestra segundos como mm:ss', () => {
    expect(seconds(90)).toBe('1:30')
    expect(seconds(5)).toBe('0:05')
    expect(seconds(-3)).toBe('0:00')
  })
  it('agrega signo a los cambios', () => {
    expect(signed(1.5, ' kg')).toBe('+1,5 kg')
    expect(signed(-0.8, ' kg')).toBe('-0,8 kg')
  })
  it('convierte colores de marca', () => {
    expect(hexToRgb('#F97316')).toBe('249 115 22')
    expect(hexToRgb('nada')).toBe('249 115 22')
  })
  it('textos relativos y kilos', () => {
    expect(relativeDays(0)).toBe('hoy')
    expect(relativeDays(3)).toBe('en 3 días')
    expect(kg(null)).toBe('—')
  })
})
