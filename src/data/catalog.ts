import type {
  AtmosphereId,
  DecorCategory,
  DecorTypeId,
  DoorStyleId,
  DoughFlavorId,
  HouseConfig,
  HouseStyleId,
  PresetAvatarId,
  RoofStyleId,
  SnowLevel,
  WindowStyleId,
  YardBaseId,
} from '../types/game';

export const DEFAULT_HOUSE_CONFIG: HouseConfig = {
  houseStyle: 'classic',
  doughFlavor: 'gingerbread',
  roofStyle: 'shingles',
  roofColor: '#9c2d38',
  doorStyle: 'arched',
  windowStyle: 'arched',
  windowGlowColor: '#ffbe55',
  yardBase: 'snow',
  atmosphere: 'starry',
  snowLevel: 'icicles',
  snowfallIntensity: 65,
  lightingMode: 'night',
  hasSmoke: true,
  hasRoofLights: true,
  roofLightsColorMode: 'warm',
  coupleSignText: 'Nuestro Dulce Hogar',
};

export interface OptionMeta<T extends string> {
  id: T;
  label: string;
  description: string;
  swatch?: string;
  badge?: string;
}

export const HOUSE_STYLES: OptionMeta<HouseStyleId>[] = [
  { id: 'classic', label: 'Cabaña Clásica', description: 'Techo a dos aguas con chimenea acogedora' },
  { id: 'alpine', label: 'Chalé Alpino', description: 'Techo alto inclinado estilo montaña con balcón' },
  { id: 'manor', label: 'Mansión Dulce', description: 'Casa amplia con buhardilla y doble alero' },
  { id: 'tower', label: 'Torre Encantada', description: 'Cabaña mágica con torreón circular' },
  { id: 'sweetheart', label: 'Cabaña Corazón', description: 'Diseño romántico con porche y detalles de amor' },
  { id: 'woodland', label: 'Casita del Bosque', description: 'Porche delantero con columnas de caramelo' },
];

export const DOUGH_FLAVORS: Array<OptionMeta<DoughFlavorId> & { wallColor: string; trimColor: string; roughness: number }> = [
  {
    id: 'gingerbread',
    label: 'Jengibre Clásico',
    description: 'Miel tibia y canela',
    swatch: '#b86b35',
    wallColor: '#b56834',
    trimColor: '#8d4820',
    roughness: 0.78,
  },
  {
    id: 'cocoa',
    label: 'Chocolate Oscuro',
    description: 'Cacao intenso',
    swatch: '#4e2c1e',
    wallColor: '#542e1f',
    trimColor: '#361a10',
    roughness: 0.72,
  },
  {
    id: 'vanilla',
    label: 'Vainilla Dorada',
    description: 'Galleta de mantequilla',
    swatch: '#e0b376',
    wallColor: '#dfb071',
    trimColor: '#be8947',
    roughness: 0.75,
  },
  {
    id: 'redvelvet',
    label: 'Red Velvet',
    description: 'Terciopelo rojo amor',
    swatch: '#8f2230',
    wallColor: '#8f2230',
    trimColor: '#66141f',
    roughness: 0.74,
  },
  {
    id: 'matcha',
    label: 'Pistacho Navideño',
    description: 'Galleta verde suave',
    swatch: '#6b9463',
    wallColor: '#6c9364',
    trimColor: '#4c6e46',
    roughness: 0.78,
  },
  {
    id: 'strawberry',
    label: 'Galleta Rosa',
    description: 'Fresa pastel dulce',
    swatch: '#d97b93',
    wallColor: '#d97b93',
    trimColor: '#b55670',
    roughness: 0.72,
  },
];

export const ROOF_STYLES: OptionMeta<RoofStyleId>[] = [
  { id: 'shingles', label: 'Tejas de Galleta', description: 'Escamas horneadas una por una' },
  { id: 'frosting', label: 'Glaseado Nevado', description: 'Cubierta lisa brillante de azúcar' },
  { id: 'waffle', label: 'Oblea Waffle', description: 'Cuadrícula crujiente de barquillo' },
  { id: 'candyscales', label: 'Tejas de Caramelo', description: 'Lentejas dulces de colores festivos' },
  { id: 'chocolate', label: 'Baño de Chocolate', description: 'Cobertura sedosa derretida' },
];

export const ROOF_COLORS = [
  { name: 'Rojo Navidad', value: '#9c2d38' },
  { name: 'Blanco Glaseado', value: '#f5efe8' },
  { name: 'Chocolate', value: '#4c281b' },
  { name: 'Verde Pino', value: '#265c3b' },
  { name: 'Rosa Amor', value: '#d95d84' },
  { name: 'Caramelo Dorado', value: '#c77d33' },
  { name: 'Azul Hielo', value: '#4d82a8' },
  { name: 'Morado Mágico', value: '#724685' },
];

export const DOOR_STYLES: OptionMeta<DoorStyleId>[] = [
  { id: 'arched', label: 'Arco Clásico', description: 'Puerta acogedora de madera dulce' },
  { id: 'double', label: 'Puerta Doble', description: 'Entrada señorial con manijas doradas' },
  { id: 'heart', label: 'Puerta Corazón', description: 'Tallada con amor en el centro' },
  { id: 'candycane', label: 'Marco de Bastón', description: 'Rodeada de caramelo rayado' },
];

export const WINDOW_STYLES: OptionMeta<WindowStyleId>[] = [
  { id: 'arched', label: 'Arqueadas', description: 'Ventanales cálidos con marco de azúcar' },
  { id: 'round', label: 'Redondas', description: 'Ojos de buey con cruz de glaseado' },
  { id: 'heart', label: 'Corazón', description: 'Cristal de caramelo en forma de corazón' },
  { id: 'stained', label: 'Vitral Festivo', description: 'Marco dorado con detalle de estrella' },
];

export const SNOW_LEVELS: OptionMeta<SnowLevel>[] = [
  { id: 'icicles', label: 'Nieve + Carámbanos', description: 'Techo nevado con picos de azúcar' },
  { id: 'cozy', label: 'Nieve Esponjosa', description: 'Bordes suaves de crema blanca' },
  { id: 'light', label: 'Escarcha Ligera', description: 'Toque sutil de azúcar glass' },
  { id: 'none', label: 'Sin Nieve', description: 'Techo completamente descubierto' },
];

export const YARD_BASES: OptionMeta<YardBaseId>[] = [
  { id: 'snow', label: 'Campo Nevado', description: 'Colina suave de nieve brillante' },
  { id: 'porcelain', label: 'Plato Festivo', description: 'Base navideña con borde dorado' },
  { id: 'woodlog', label: 'Tronco Rústico', description: 'Rodaja cálida de madera del bosque' },
  { id: 'cookie', label: 'Galleta Gigante', description: 'Base de galleta con borde de glaseado' },
];

export const ATMOSPHERES: Array<
  OptionMeta<AtmosphereId> & {
    skyTop: string;
    skyBottom: string;
    fogColor: string;
    ambientColor: string;
  }
> = [
  {
    id: 'starry',
    label: 'Noche Estrellada',
    description: 'Cielo azul profundo y estrellas',
    swatch: '#131d38',
    skyTop: '#0b1026',
    skyBottom: '#1f2c52',
    fogColor: '#192242',
    ambientColor: '#9db4ff',
  },
  {
    id: 'sunset',
    label: 'Atardecer de Amor',
    description: 'Cielo rosa y dorado romántico',
    swatch: '#9c3e5e',
    skyTop: '#331630',
    skyBottom: '#b04e68',
    fogColor: '#72334b',
    ambientColor: '#ffbfd2',
  },
  {
    id: 'aurora',
    label: 'Aurora Boreal',
    description: 'Destellos verdes y violetas',
    swatch: '#19544f',
    skyTop: '#071b24',
    skyBottom: '#1a4c4b',
    fogColor: '#123638',
    ambientColor: '#98f5df',
  },
  {
    id: 'fireside',
    label: 'Noche de Chimenea',
    description: 'Burdeos cálido e íntimo',
    swatch: '#4f1820',
    skyTop: '#1c090d',
    skyBottom: '#4e1a24',
    fogColor: '#361118',
    ambientColor: '#ffcaa3',
  },
  {
    id: 'golden',
    label: 'Villa Dorada',
    description: 'Brillo champán y navideño',
    swatch: '#755427',
    skyTop: '#241a0d',
    skyBottom: '#5e4321',
    fogColor: '#3e2c15',
    ambientColor: '#ffe4ad',
  },
];

export interface DecorCatalogItem {
  type: DecorTypeId;
  name: string;
  category: DecorCategory;
  emoji: string;
  defaultColor: string;
  defaultScale: number;
  allowColorChange: boolean;
  defaultOrientation?: 'upright' | 'surface';
}

export const DECOR_CATALOG: DecorCatalogItem[] = [
  // Dulces
  { type: 'candycane', name: 'Bastón de Caramelo', category: 'candies', emoji: '🍬', defaultColor: '#e11d48', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'strawberry', name: 'Fresa Dulce', category: 'candies', emoji: '🍓', defaultColor: '#e11d48', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'gumdrop', name: 'Gomita de Azúcar', category: 'candies', emoji: '🍡', defaultColor: '#ef4444', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },
  { type: 'peppermint', name: 'Pastilla Menta', category: 'candies', emoji: '🍥', defaultColor: '#dc2626', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },
  { type: 'buttoncandy', name: 'Botón de Chocolate', category: 'candies', emoji: '🟡', defaultColor: '#f59e0b', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },
  { type: 'chocokiss', name: 'Besito de Choco', category: 'candies', emoji: '🍫', defaultColor: '#4e291b', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },
  { type: 'marshmallow', name: 'Malvavisco', category: 'candies', emoji: '🤍', defaultColor: '#fff5f7', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },
  { type: 'lollipop', name: 'Piruleta Giratoria', category: 'candies', emoji: '🍭', defaultColor: '#ec4899', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'gummybear', name: 'Osito de Goma', category: 'candies', emoji: '🧸', defaultColor: '#fb7185', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'donut', name: 'Dona Glaseada', category: 'candies', emoji: '🍩', defaultColor: '#f472b6', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },
  { type: 'pretzel', name: 'Pretzel Dulce', category: 'candies', emoji: '🥨', defaultColor: '#7c3f1d', defaultScale: 1, allowColorChange: false, defaultOrientation: 'upright' },
  { type: 'sugarstar', name: 'Estrella de Mazapán', category: 'candies', emoji: '⭐', defaultColor: '#fbbf24', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'cupcake', name: 'Cupcake Festivo', category: 'candies', emoji: '🧁', defaultColor: '#fb7185', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'chocochip', name: 'Chispita de Choco', category: 'candies', emoji: '🍫', defaultColor: '#4a2515', defaultScale: 1, allowColorChange: true, defaultOrientation: 'surface' },

  // Navidad
  { type: 'christmastree', name: 'Árbol Nevado', category: 'christmas', emoji: '🎄', defaultColor: '#1f6e3f', defaultScale: 1.05, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'snowman', name: 'Muñeco de Nieve', category: 'christmas', emoji: '⛄', defaultColor: '#e11d48', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'wreath', name: 'Corona Navideña', category: 'christmas', emoji: '🌿', defaultColor: '#166534', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'giftbox', name: 'Regalo Sorpresa', category: 'christmas', emoji: '🎁', defaultColor: '#e11d48', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'stocking', name: 'Bota Navideña', category: 'christmas', emoji: '🧦', defaultColor: '#dc2626', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'sled', name: 'Trineo Mini', category: 'christmas', emoji: '🛷', defaultColor: '#b91c1c', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'bell', name: 'Campanita Dorada', category: 'christmas', emoji: '🔔', defaultColor: '#f59e0b', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'iciclecluster', name: 'Cristal de Hielo', category: 'christmas', emoji: '❄️', defaultColor: '#bae6fd', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },

  // Amor y Pareja
  { type: 'gingercouple', name: 'Pareja de Jengibre', category: 'love', emoji: '👫', defaultColor: '#f43f5e', defaultScale: 1.05, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'candyheart', name: 'Corazón Caramelo', category: 'love', emoji: '💖', defaultColor: '#f43f5e', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'sugarrose', name: 'Rosa de Azúcar', category: 'love', emoji: '🌹', defaultColor: '#e11d48', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'heartarch', name: 'Arco de Corazones', category: 'love', emoji: '💕', defaultColor: '#fb7185', defaultScale: 1.1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'lovelock', name: 'Candado de Amor', category: 'love', emoji: '🔐', defaultColor: '#f59e0b', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },

  // Jardín
  { type: 'lantern', name: 'Farolito Cálido', category: 'garden', emoji: '🏮', defaultColor: '#1f2937', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'candyfence', name: 'Cerca de Bastones', category: 'garden', emoji: '🚧', defaultColor: '#ffffff', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'mailbox', name: 'Buzón de Cartas', category: 'garden', emoji: '📮', defaultColor: '#dc2626', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'frostedberry', name: 'Arbusto Nevado', category: 'garden', emoji: '🫐', defaultColor: '#15803d', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
  { type: 'snowbunny', name: 'Conejito de Nieve', category: 'garden', emoji: '🐰', defaultColor: '#ffffff', defaultScale: 1, allowColorChange: true, defaultOrientation: 'upright' },
];

export const CANDY_COLOR_PALETTE = [
  '#f43f5e', // Rosa Amor
  '#dc2626', // Rojo Navidad
  '#fbbf24', // Dorado
  '#22c55e', // Verde Menta
  '#15803d', // Verde Pino
  '#38bdf8', // Azul Hielo
  '#a855f7', // Violeta
  '#f472b6', // Rosa Pastel
  '#ffffff', // Blanco Azúcar
  '#5c311e', // Chocolate
];

export const ICING_COLORS = [
  { name: 'Blanco Real', value: '#fffaf5' },
  { name: 'Rojo Amor', value: '#e11d48' },
  { name: 'Rosa Pastel', value: '#f9a8d4' },
  { name: 'Verde Pino', value: '#22c55e' },
  { name: 'Dorado', value: '#fbbf24' },
  { name: 'Azul Nieve', value: '#7dd3fc' },
  { name: 'Chocolate', value: '#4a2515' },
];

export const SPRINKLE_PALETTE = [
  '#f43f5e', // Rosa
  '#fbbf24', // Amarillo Dorado
  '#22c55e', // Verde
  '#38bdf8', // Azul Cielo
  '#a855f7', // Violeta
  '#fb923c', // Naranja
  '#ffffff', // Blanco
];

export const PRESET_AVATARS: Array<{
  id: PresetAvatarId;
  label: string;
  emoji: string;
  bg: string;
  ring: string;
}> = [
  { id: 'ginger_boy', label: 'Jengibre Feliz', emoji: '🍪', bg: 'from-amber-600 to-orange-800', ring: '#fbbf24' },
  { id: 'ginger_girl', label: 'Galletita Dulce', emoji: '🎀', bg: 'from-rose-500 to-pink-700', ring: '#fb7185' },
  { id: 'bear_santa', label: 'Osito Navideño', emoji: '🧸', bg: 'from-amber-700 to-red-800', ring: '#f87171' },
  { id: 'reindeer_love', label: 'Reno Enamorado', emoji: '🦌', bg: 'from-orange-700 to-amber-900', ring: '#fb923c' },
  { id: 'penguin_scarf', label: 'Pingüino Bufanda', emoji: '🐧', bg: 'from-sky-600 to-indigo-800', ring: '#38bdf8' },
  { id: 'snowman_cozy', label: 'Muñeco Acogedor', emoji: '⛄', bg: 'from-cyan-500 to-blue-700', ring: '#7dd3fc' },
  { id: 'cat_festive', label: 'Gatito Festivo', emoji: '🐱', bg: 'from-purple-500 to-rose-700', ring: '#f472b6' },
  { id: 'bunny_snow', label: 'Conejito Nieve', emoji: '🐰', bg: 'from-pink-400 to-rose-600', ring: '#fda4af' },
];

export const QUICK_LOVE_REACTIONS = [
  { emoji: '❤️', label: 'Te amo' },
  { emoji: '🥰', label: 'Qué lindo' },
  { emoji: '😘', label: 'Besito' },
  { emoji: '🎄', label: 'Navidad' },
  { emoji: '✨', label: 'Mágico' },
];

export interface HouseTemplate {
  id: string;
  label: string;
  emoji: string;
  patch: Partial<HouseConfig>;
}

export const HOUSE_TEMPLATES: HouseTemplate[] = [
  {
    id: 'classic_cozy',
    label: 'Clásica Miel',
    emoji: '🏠',
    patch: {
      houseStyle: 'classic',
      doughFlavor: 'gingerbread',
      roofStyle: 'shingles',
      roofColor: '#9c2d38',
      doorStyle: 'arched',
      windowStyle: 'arched',
      snowLevel: 'icicles',
      atmosphere: 'starry',
      yardBase: 'snow',
      roofLightsColorMode: 'warm',
    },
  },
  {
    id: 'sweetheart_pink',
    label: 'Romance Rosa',
    emoji: '💖',
    patch: {
      houseStyle: 'sweetheart',
      doughFlavor: 'strawberry',
      roofStyle: 'frosting',
      roofColor: '#f5efe8',
      doorStyle: 'heart',
      windowStyle: 'heart',
      snowLevel: 'cozy',
      atmosphere: 'sunset',
      yardBase: 'porcelain',
      roofLightsColorMode: 'rose',
    },
  },
  {
    id: 'alpine_aurora',
    label: 'Chalé Alpino',
    emoji: '🏔️',
    patch: {
      houseStyle: 'alpine',
      doughFlavor: 'vanilla',
      roofStyle: 'waffle',
      roofColor: '#265c3b',
      doorStyle: 'candycane',
      windowStyle: 'round',
      snowLevel: 'icicles',
      atmosphere: 'aurora',
      yardBase: 'woodlog',
      roofLightsColorMode: 'warm',
    },
  },
  {
    id: 'choco_manor',
    label: 'Mansión Choco',
    emoji: '🍫',
    patch: {
      houseStyle: 'manor',
      doughFlavor: 'cocoa',
      roofStyle: 'chocolate',
      roofColor: '#4c281b',
      doorStyle: 'double',
      windowStyle: 'stained',
      snowLevel: 'cozy',
      atmosphere: 'golden',
      yardBase: 'cookie',
      roofLightsColorMode: 'multicolor',
    },
  },
];
