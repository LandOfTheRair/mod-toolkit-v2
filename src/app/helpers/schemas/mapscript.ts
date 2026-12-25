import { isNil, isNumber, isString, isUndefined } from 'lodash';
import { MapScriptActionType, Schema } from '../../../interfaces';
import { isArrayOf, isInteger } from './_helpers';

const isChest = (chest: any): boolean =>
  isString(chest.interactable) &&
  (isNil(chest.gold) || isInteger(chest.gold)) &&
  isArrayOf(isString)(chest.items) &&
  (isUndefined(chest.randomItems) ||
    (isInteger(chest.randomItems.count) &&
      isArrayOf(isString)(chest.randomItems.choices)));

const isTile = (tile: any): boolean => isNumber(tile.x) && isNumber(tile.y);

const isAction = (action: any): boolean =>
  Object.values(MapScriptActionType).includes(
    action.type as MapScriptActionType,
  ) &&
  (isUndefined(action.message) || isString(action.message)) &&
  (isUndefined(action.doors) || isArrayOf(isString)(action.doors));

const isEvent = (event: any): boolean =>
  isString(event.event) && isArrayOf(isAction)(event.actions);

export const mapScriptSchema: Schema = [
  ['name', true, isString],
  ['chests', true, isArrayOf(isChest)],
  ['darkness', true, isArrayOf(isTile)],
  ['events', true, isArrayOf(isEvent)],
];
