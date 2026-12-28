import { CupSoda, Cookie, Dumbbell, FlaskConical, Shirt, Sparkles } from 'lucide-react'
import { cx } from '../lib/format'

export const CATEGORIES = {
  supplements: { label: 'Suplementos', icon: FlaskConical },
  drinks: { label: 'Bebidas', icon: CupSoda },
  snacks: { label: 'Snacks', icon: Cookie },
  apparel: { label: 'Ropa', icon: Shirt },
  accessories: { label: 'Accesorios', icon: Dumbbell },
  services: { label: 'Servicios', icon: Sparkles },
}

/** Recuadro de color con el ícono de la categoría, en lugar de una foto del producto. */
export default function ProductTile({ product, size = 'md', className }) {
  const Icon = CATEGORIES[product.category]?.icon || Sparkles
  const sizes = { sm: 'h-10 w-10 rounded-xl', md: 'h-14 w-14 rounded-2xl', lg: 'aspect-[16/10] w-full rounded-2xl' }
  const icons = { sm: 'h-5 w-5', md: 'h-7 w-7', lg: 'h-10 w-10' }
  return (
    <div
      className={cx('relative grid shrink-0 place-items-center overflow-hidden', sizes[size], className)}
      style={{ background: `linear-gradient(145deg, ${product.color}38, ${product.color}12)`, boxShadow: `inset 0 0 0 1px ${product.color}33` }}
    >
      {size === 'lg' && (
        <span className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-30 blur-2xl" style={{ background: product.color }} />
      )}
      <Icon className={icons[size]} style={{ color: product.color }} strokeWidth={1.6} />
    </div>
  )
}
