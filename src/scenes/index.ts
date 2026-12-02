import type { SceneId } from '../core/settings';
import type { Scene } from '../render/types';
import { createVillage } from './village';
import { createCity } from './city';
import { createFarm } from './farm';
import { createMountain } from './mountain';
import { createBeach } from './beach';
import { createDesert } from './desert';

export const SCENE_INFO: Record<SceneId, { name: string; icon: string; blurb: string }> = {
  village: { name: 'Village', icon: '🏡', blurb: 'Cottages, windmill, chimney smoke' },
  city: { name: 'Urban city', icon: '🏙️', blurb: 'Skyline, traffic, neon at night' },
  farm: { name: 'Farmland', icon: '🌾', blurb: 'Barn, fields, turbines, cattle' },
  mountain: { name: 'Mountain lake', icon: '🏔️', blurb: 'Peaks, pines, cabin, campfire' },
  beach: { name: 'Beach & harbor', icon: '🏖️', blurb: 'Waves, lighthouse, boats' },
  desert: { name: 'Desert', icon: '🏜️', blurb: 'Dunes, oasis, caravan, stars' },
};

const FACTORIES: Record<SceneId, () => Scene> = {
  village: createVillage, city: createCity, farm: createFarm,
  mountain: createMountain, beach: createBeach, desert: createDesert,
};

export const createScene = (id: SceneId): Scene => FACTORIES[id]();
