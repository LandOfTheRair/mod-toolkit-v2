import { HasIdentification } from './identified';

export enum MapScriptActionType {
  Message = 'message',
  OpenDoors = 'openDoors',
  CloseDoors = 'closeDoors',
}

export interface IMapScriptAction {
  type: MapScriptActionType;
  message?: string;
  doors?: string[];
}

export interface IMapScriptChest {
  interactable: string;
  gold?: number;
  items: string[];
  randomItems?: { choices: string[]; count: number };
}

export interface IMapScriptEvent {
  event: string;
  actions: IMapScriptAction[];
}

export interface IMapScriptData extends HasIdentification {
  name: string;
  chests: IMapScriptChest[];
  darkness: Array<{ x: number; y: number }>;
  events: IMapScriptEvent[];
}
