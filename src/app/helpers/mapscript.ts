import { IMapScriptChest, IMapScriptData } from '../../interfaces';
import { id } from './id';

export const defaultMapScript: () => IMapScriptData = () => ({
  _id: id(),
  name: '',
  chests: [],
  darkness: [],
  events: [],
});

export function mapScriptChestItems(chest: IMapScriptChest): string[] {
  return [...chest.items, ...(chest.randomItems?.choices ?? [])];
}

export function mapScriptItems(script: IMapScriptData): string[] {
  return script.chests.flatMap(mapScriptChestItems);
}
