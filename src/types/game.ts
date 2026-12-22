export type HouseStyleId =
  | 'classic'
  | 'alpine'
  | 'manor'
  | 'tower'
  | 'sweetheart'
  | 'woodland';

export type DoughFlavorId =
  | 'gingerbread'
  | 'cocoa'
  | 'vanilla'
  | 'redvelvet'
  | 'matcha'
  | 'strawberry';

export type RoofStyleId =
  | 'shingles'
  | 'frosting'
  | 'waffle'
  | 'candyscales'
  | 'chocolate';

export type DoorStyleId =
  | 'arched'
  | 'double'
  | 'heart'
  | 'candycane';

export type WindowStyleId =
  | 'round'
  | 'arched'
  | 'heart'
  | 'stained';

export type YardBaseId =
  | 'snow'
  | 'porcelain'
  | 'woodlog'
  | 'cookie';

export type AtmosphereId =
  | 'starry'
  | 'sunset'
  | 'aurora'
  | 'fireside'
  | 'golden';

export type SnowLevel = 'none' | 'light' | 'cozy' | 'icicles';

export type LightingMode = 'night' | 'day';

export interface HouseConfig {
  houseStyle: HouseStyleId;
  doughFlavor: DoughFlavorId;
  roofStyle: RoofStyleId;
  roofColor: string;
  doorStyle: DoorStyleId;
  windowStyle: WindowStyleId;
  windowGlowColor: string;
  yardBase: YardBaseId;
  atmosphere: AtmosphereId;
  snowLevel: SnowLevel;
  snowfallIntensity: number; // 0 to 100
  lightingMode: LightingMode;
  hasSmoke: boolean;
  hasRoofLights: boolean;
  roofLightsColorMode: 'warm' | 'multicolor' | 'rose';
  coupleSignText: string;
}

export type DecorCategory =
  | 'candies'
  | 'christmas'
  | 'love'
  | 'garden';

export type DecorTypeId =
  | 'candycane'
  | 'gumdrop'
  | 'peppermint'
  | 'buttoncandy'
  | 'chocokiss'
  | 'marshmallow'
  | 'lollipop'
  | 'gummybear'
  | 'donut'
  | 'pretzel'
  | 'sugarstar'
  | 'frostedberry'
  | 'christmastree'
  | 'snowman'
  | 'gingercouple'
  | 'wreath'
  | 'giftbox'
  | 'lantern'
  | 'candyfence'
  | 'mailbox'
  | 'stocking'
  | 'sled'
  | 'candyheart'
  | 'sugarrose'
  | 'heartarch'
  | 'lovelock'
  | 'cupcake'
  | 'iciclecluster'
  | 'snowbunny'
  | 'bell'
  | 'strawberry'
  | 'chocochip';

export type DecorOrientationMode = 'upright' | 'surface';

export interface PlacedDecorItem {
  id: string;
  type: DecorTypeId;
  position: [number, number, number];
  normal: [number, number, number];
  rotationY: number; // radians around local Y
  rotationX?: number; // free pitch radians
  rotationZ?: number; // free roll radians
  orientationMode?: DecorOrientationMode;
  scale: number; // 0.4 to 2.4
  color: string;
  placedBy: string; // participantId
  createdAt: number;
}

export type PipingTipStyle = 'smooth' | 'pearls' | 'ribbon' | 'sprinkles' | 'chips';

export interface IcingStroke {
  id: string;
  points: [number, number, number][];
  normals: [number, number, number][];
  color: string;
  sprinkleColor?: string; // 'multicolor' or '#rrggbb'
  width: number; // 0.04 to 0.14
  style: PipingTipStyle;
  drawnBy: string;
  createdAt: number;
}

export type PresetAvatarId =
  | 'ginger_boy'
  | 'ginger_girl'
  | 'bear_santa'
  | 'reindeer_love'
  | 'penguin_scarf'
  | 'snowman_cozy'
  | 'cat_festive'
  | 'bunny_snow';

export interface ParticipantProfile {
  id: string;
  slot: 1 | 2;
  name: string;
  avatarType: 'preset' | 'photo';
  presetAvatar: PresetAvatarId;
  photoDataUrl?: string; // Resized compressed JPEG/WebP
  accentColor: string;
  activity: string;
  cursorPos?: [number, number, number] | null;
  lastSeen: number;
  itemsPlaced: number;
}

export interface LoveReaction {
  id: string;
  fromId: string;
  fromName: string;
  emoji: string;
  message?: string;
  createdAt: number;
}

export interface RoomState {
  code: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  houseTitle: string;
  participants: ParticipantProfile[];
  houseConfig: HouseConfig;
  decorations: PlacedDecorItem[];
  icingStrokes: IcingStroke[];
  reactions: LoveReaction[];
}

export type RoomPatchOp =
  | { op: 'set_house_config'; patch: Partial<HouseConfig> }
  | { op: 'set_house_title'; title: string }
  | { op: 'add_decor'; item: PlacedDecorItem }
  | {
      op: 'update_decor';
      id: string;
      patch: Partial<
        Pick<
          PlacedDecorItem,
          'scale' | 'rotationY' | 'rotationX' | 'rotationZ' | 'orientationMode' | 'color' | 'position' | 'normal'
        >
      >;
    }
  | { op: 'remove_decor'; id: string }
  | { op: 'add_stroke'; stroke: IcingStroke }
  | { op: 'remove_stroke'; id: string }
  | { op: 'clear_all_decor' }
  | {
      op: 'replace_house';
      houseConfig: HouseConfig;
      decorations: PlacedDecorItem[];
      icingStrokes: IcingStroke[];
    }
  | { op: 'send_reaction'; reaction: LoveReaction }
  | { op: 'update_profile'; participantId: string; patch: Partial<Pick<ParticipantProfile, 'name' | 'avatarType' | 'presetAvatar' | 'photoDataUrl' | 'accentColor'>> }
  | { op: 'heartbeat'; participantId: string; activity: string; cursorPos?: [number, number, number] | null };

export type ActiveToolMode = 'orbit' | 'place' | 'piping' | 'select';
