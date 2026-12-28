import { useEffect, useRef } from 'react'

/*
 * Ilustraciones animadas propias: una figura de líneas que repite el movimiento según el
 * patrón del ejercicio (empuje, tracción, sentadilla…). Cada pose es un esqueleto simple y
 * la animación interpola entre la pose A y la B con SVG nativo.
 */

// h: cabeza, s: hombro, e: codo, w: mano, p: cadera, k: rodilla, f: pie. g*: extremidades de fondo opcionales.
const POSES = {
  push: {
    A: { h: [44, 62], s: [56, 70], e: [56, 98], w: [58, 128], p: [116, 86], k: [144, 102], f: [172, 124] },
    B: { h: [44, 96], s: [56, 104], e: [36, 114], w: [58, 128], p: [116, 110], k: [144, 116], f: [172, 124] },
    ground: true,
  },
  pull: {
    A: { h: [100, 52], s: [100, 66], e: [86, 42], w: [86, 16], p: [100, 106], k: [102, 126], f: [98, 144] },
    B: { h: [100, 8], s: [100, 30], e: [76, 30], w: [86, 16], p: [100, 72], k: [104, 92], f: [98, 110] },
    bar: true,
  },
  squat: {
    A: { h: [100, 20], s: [100, 36], e: [116, 42], w: [134, 42], p: [100, 80], k: [102, 104], f: [100, 128] },
    B: { h: [90, 54], s: [92, 68], e: [112, 70], w: [132, 68], p: [72, 100], k: [110, 102], f: [100, 128] },
    ground: true,
  },
  hinge: {
    A: { h: [96, 20], s: [96, 36], e: [98, 58], w: [100, 80], p: [96, 80], k: [98, 104], f: [96, 128] },
    B: { h: [148, 56], s: [136, 62], e: [136, 84], w: [136, 104], p: [92, 80], k: [100, 104], f: [96, 128] },
    ground: true,
  },
  lunge: {
    A: { h: [100, 20], s: [100, 36], e: [106, 58], w: [108, 80], p: [100, 80], k: [118, 104], f: [126, 128], gk: [86, 104], gf: [76, 128] },
    B: { h: [100, 50], s: [100, 66], e: [106, 88], w: [108, 108], p: [100, 106], k: [124, 106], f: [126, 128], gk: [84, 128], gf: [62, 126] },
    ground: true,
  },
  core: {
    A: { h: [46, 116], s: [60, 120], e: [70, 108], w: [56, 102], p: [110, 122], k: [134, 102], f: [158, 124] },
    B: { h: [64, 90], s: [74, 102], e: [88, 96], w: [74, 88], p: [110, 122], k: [134, 102], f: [158, 124] },
    ground: true,
  },
  hold: {
    A: { h: [40, 90], s: [52, 97], e: [52, 124], w: [72, 126], p: [112, 103], k: [140, 110], f: [168, 122] },
    B: { h: [40, 89], s: [52, 96], e: [52, 124], w: [72, 126], p: [112, 101], k: [140, 109], f: [168, 122] },
    ground: true,
  },
  dip: {
    A: { h: [100, 24], s: [100, 40], e: [100, 56], w: [100, 72], p: [104, 82], k: [114, 102], f: [102, 116] },
    B: { h: [104, 48], s: [102, 62], e: [80, 66], w: [100, 72], p: [108, 104], k: [118, 122], f: [106, 136] },
    bars: true,
  },
  cardio: {
    A: { h: [100, 22], s: [100, 38], e: [110, 58], w: [116, 78], p: [100, 80], k: [104, 104], f: [104, 128] },
    B: { h: [100, 10], s: [100, 26], e: [120, 14], w: [132, 0], p: [100, 68], k: [118, 94], f: [130, 118] },
    ground: true,
  },
  row: {
    A: { h: [80, 98], s: [94, 94], e: [98, 76], w: [100, 60], p: [136, 110], k: [158, 119], f: [178, 128] },
    B: { h: [84, 70], s: [98, 72], e: [118, 76], w: [100, 60], p: [138, 98], k: [159, 113], f: [178, 128] },
    lowbar: true,
    ground: true,
  },
  bentrow: {
    A: { h: [146, 56], s: [134, 62], e: [134, 84], w: [134, 106], p: [92, 80], k: [100, 104], f: [96, 128] },
    B: { h: [146, 56], s: [134, 62], e: [118, 66], w: [126, 88], p: [92, 80], k: [100, 104], f: [96, 128] },
    ground: true,
  },
  curl: {
    A: { h: [100, 20], s: [100, 36], e: [102, 58], w: [106, 80], p: [100, 80], k: [101, 104], f: [100, 128] },
    B: { h: [100, 20], s: [100, 36], e: [102, 58], w: [114, 40], p: [100, 80], k: [101, 104], f: [100, 128] },
    ground: true,
  },
  press: {
    A: { h: [100, 22], s: [100, 38], e: [118, 46], w: [114, 28], p: [100, 82], k: [101, 106], f: [100, 128] },
    B: { h: [100, 22], s: [100, 38], e: [110, 18], w: [106, 0], p: [100, 82], k: [101, 106], f: [100, 128] },
    ground: true,
  },
  hang: {
    A: { h: [100, 52], s: [100, 66], e: [92, 42], w: [88, 16], p: [100, 106], k: [101, 126], f: [100, 144] },
    B: { h: [100, 48], s: [100, 61], e: [92, 39], w: [88, 16], p: [100, 101], k: [101, 121], f: [100, 139] },
    bar: true,
  },
  bridge: {
    A: { h: [38, 120], s: [52, 122], e: [68, 126], w: [84, 127], p: [102, 124], k: [130, 100], f: [150, 126] },
    B: { h: [38, 120], s: [54, 118], e: [68, 126], w: [84, 127], p: [102, 94], k: [132, 94], f: [150, 126] },
    ground: true,
  },
}

const DUR = '2.4s'
const SPLINE = '0.45 0 0.55 1;0.45 0 0.55 1'

function Anim({ attr, a, b }) {
  return <animate attributeName={attr} values={`${a};${b};${a}`} dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
}

function Bone({ A, B, from, to, width = 7, color, opacity = 1 }) {
  const [a1, a2, b1, b2] = [A[from], A[to], B[from], B[to]]
  if (!a1 || !a2) return null
  return (
    <line x1={a1[0]} y1={a1[1]} x2={a2[0]} y2={a2[1]} stroke={color} strokeWidth={width} strokeLinecap="round" opacity={opacity}>
      <Anim attr="x1" a={a1[0]} b={b1[0]} />
      <Anim attr="y1" a={a1[1]} b={b1[1]} />
      <Anim attr="x2" a={a2[0]} b={b2[0]} />
      <Anim attr="y2" a={a2[1]} b={b2[1]} />
    </line>
  )
}

function Joint({ A, B, at, r, fill, stroke }) {
  return (
    <circle cx={A[at][0]} cy={A[at][1]} r={r} fill={fill} stroke={stroke} strokeWidth={stroke ? 3 : 0}>
      <Anim attr="cx" a={A[at][0]} b={B[at][0]} />
      <Anim attr="cy" a={A[at][1]} b={B[at][1]} />
    </circle>
  )
}

function shift(pose, dx, dy) {
  return Object.fromEntries(Object.entries(pose).map(([k, v]) => [k, [v[0] + dx, v[1] + dy]]))
}

export default function ExerciseFigure({ pattern = 'push', equipment, paused = false, className = '', title }) {
  const ref = useRef(null)
  const pose = POSES[pattern] || POSES.push
  const { A, B } = pose
  const back = { A: shift(A, -7, -3), B: shift(B, -7, -3) }
  const weighted = ['dumbbell', 'kettlebell', 'barbell'].includes(equipment)

  useEffect(() => {
    const svg = ref.current
    if (!svg?.pauseAnimations) return
    if (paused) svg.pauseAnimations()
    else svg.unpauseAnimations()
  }, [paused])

  const body = 'rgb(var(--brand))'
  return (
    <svg ref={ref} viewBox="0 -6 200 156" className={className} role="img" aria-label={title || 'Demostración del ejercicio'}>
      <defs>
        <radialGradient id="fig-glow" cx="50%" cy="60%" r="60%">
          <stop offset="0%" stopColor="rgb(var(--brand))" stopOpacity="0.22" />
          <stop offset="100%" stopColor="rgb(var(--brand))" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="90" rx="96" ry="64" fill="url(#fig-glow)" />
      {pose.ground && <line x1="8" y1="131" x2="192" y2="131" stroke="#3A3A43" strokeWidth="3" strokeLinecap="round" />}
      {pose.bar && (
        <g stroke="#71717A" strokeWidth="5" strokeLinecap="round">
          <line x1="40" y1="16" x2="160" y2="16" />
          <line x1="44" y1="16" x2="44" y2="150" opacity=".35" />
          <line x1="156" y1="16" x2="156" y2="150" opacity=".35" />
        </g>
      )}
      {pose.lowbar && (
        <g stroke="#71717A" strokeWidth="5" strokeLinecap="round">
          <line x1="60" y1="60" x2="140" y2="60" />
          <line x1="64" y1="60" x2="64" y2="131" opacity=".5" />
          <line x1="136" y1="60" x2="136" y2="131" opacity=".5" />
        </g>
      )}
      {pose.bars && (
        <g stroke="#71717A" strokeWidth="5" strokeLinecap="round">
          <line x1="70" y1="74" x2="140" y2="74" />
          <line x1="76" y1="74" x2="76" y2="148" opacity=".5" />
          <line x1="134" y1="74" x2="134" y2="148" opacity=".5" />
        </g>
      )}
      {/* extremidades del fondo */}
      <g opacity="0.35">
        <Bone A={back.A} B={back.B} from="s" to="e" color={body} />
        <Bone A={back.A} B={back.B} from="e" to="w" color={body} />
        {A.gk ? (
          <>
            <Bone A={A} B={B} from="p" to="gk" color={body} width={8} />
            <Bone A={A} B={B} from="gk" to="gf" color={body} width={8} />
          </>
        ) : (
          <>
            <Bone A={back.A} B={back.B} from="p" to="k" color={body} width={8} />
            <Bone A={back.A} B={back.B} from="k" to="f" color={body} width={8} />
          </>
        )}
      </g>
      <Bone A={A} B={B} from="s" to="p" color={body} width={10} />
      <Bone A={A} B={B} from="p" to="k" color={body} width={8} />
      <Bone A={A} B={B} from="k" to="f" color={body} width={8} />
      <Bone A={A} B={B} from="s" to="e" color={body} />
      <Bone A={A} B={B} from="e" to="w" color={body} />
      <Joint A={A} B={B} at="h" r={9} fill="#111114" stroke={body} />
      {weighted && <Joint A={A} B={B} at="w" r={7} fill="#D4D4D8" />}
    </svg>
  )
}
