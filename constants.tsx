
export const ASSETS = {
  BACKGROUND: 'https://images.unsplash.com/photo-1506318137071-a8e063b4b477?q=80&w=2000&auto=format&fit=crop',
  PLAYER_SHIP: 'https://mcusercontent.com/17635adc15e4488859eb5650d/images/90006c40-07d4-583c-0972-3aef4041f4df.png',
  TARGET_SHIP: 'https://mcusercontent.com/17635adc15e4488859eb5650d/images/e150ec23-f588-5335-2492-ccd782a30855.png',
  TARGET_REACHED: 'https://mcusercontent.com/17635adc15e4488859eb5650d/images/209d73f8-5019-6148-54c0-255e9b37ebff.png', // Imagen de objetivo capturado/acoplado
  STAR_PARTICLE: 'https://mcusercontent.com/17635adc15e4488859eb5650d/images/82ca2e35-4a03-ea67-4144-861de3c72756.png'
};

export const GAME_CONFIG = {
  WINS_REQUIRED: 5,
  BASE_MIN_SPEED: 2,      // Velocidad mínima absoluta
  MAX_BOOST_SPEED: 45,    // Velocidad máxima en turbo
  FRICTION: 0.985,        // Qué tan rápido pierde velocidad la nave (inercia)
  ACCELERATION: 15,       // Impulso por respuesta correcta
  PROXIMITY_MULTIPLIER: 1.5 // Cuánto aumenta la base por cada acierto
};
