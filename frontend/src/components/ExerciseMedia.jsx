import { cx, MUSCLES } from '../lib/format'

/**
 * Ilustración del ejercicio sobre una lámina color tiza.
 * Con dos imágenes alterna las posturas (inicio y final del movimiento) como animación.
 * Sin imágenes muestra una lámina tipográfica con el nombre.
 *
 * animate: 'always' | 'hover' | false
 */
export default function ExerciseMedia({ exercise, animate = 'always', paused = false, className, rounded = 'rounded-2xl', compact = false }) {
  const images = exercise?.images || []
  const name = exercise?.name || ''
  const mode = paused ? 'poses-paused' : animate === 'hover' ? 'poses-hover' : animate ? '' : 'poses-paused'

  return (
    <div className={cx('relative overflow-hidden bg-chalk', rounded, className)}>
      {images.length > 0 ? (
        <div className={cx('absolute inset-0', images.length > 1 && mode)}>
          {images.slice(0, 2).map((src, i) => (
            <img
              key={src}
              src={src}
              alt={i === 0 ? name : ''}
              aria-hidden={i > 0}
              loading="lazy"
              draggable="false"
              className={cx(
                'absolute inset-0 h-full w-full object-contain mix-blend-multiply',
                compact ? 'p-1.5' : 'p-[7%]',
                images.length > 1 && (i === 0 ? 'pose-a' : 'pose-b'),
              )}
            />
          ))}
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col justify-end p-[9%]" aria-label={name} role="img">
          <span
            className={cx(
              'font-display font-bold leading-[0.9] tracking-tight text-ink-950',
              compact ? 'line-clamp-3 text-[13px]' : 'line-clamp-3 text-[26px] sm:text-[32px]',
            )}
          >
            {name}
          </span>
          {!compact && exercise?.muscle_group && (
            <span className="mt-2 text-xs font-semibold text-ink-600">{MUSCLES[exercise.muscle_group] || exercise.muscle_group_display}</span>
          )}
          <span className="absolute right-[9%] top-[9%] h-2.5 w-2.5 rounded-full bg-brand" />
        </div>
      )}
    </div>
  )
}

export function MediaCredit({ className }) {
  return (
    <p className={cx('text-[11px] text-ink-500', className)}>
      Ilustración: <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink-300">Everkinetic</a>, licencia{' '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink-300">CC BY-SA 4.0</a>
    </p>
  )
}
