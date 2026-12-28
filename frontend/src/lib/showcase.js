// Ejercicios de muestra para las páginas públicas (sin llamar a la API)
const frames = (code) => [`/ejercicios/${code}-relaxation.svg`, `/ejercicios/${code}-tension.svg`]

export const SHOWCASE = [
  { name: 'Dominadas', muscle_group: 'back', images: frames('0087'), meta: '4 × 6-8' },
  { name: 'Fondos en paralelas', muscle_group: 'chest', images: frames('0054'), meta: '3 × 8-12' },
  { name: 'Sentadilla con barra', muscle_group: 'legs', images: frames('0122'), meta: '5 × 5' },
  { name: 'Press de banca', muscle_group: 'chest', images: frames('0042'), meta: '4 × 6-10' },
  { name: 'Peso muerto rumano', muscle_group: 'legs', images: frames('0107'), meta: '3 × 10' },
  { name: 'Flexiones', muscle_group: 'chest', images: frames('0077'), meta: '3 × 15' },
]
