import { Component, computed, signal } from '@angular/core';
import { isNumber } from 'lodash';

import {
  IItemDefinition,
  IMapScriptAction,
  IMapScriptChest,
  IMapScriptData,
  IMapScriptEvent,
  MapScriptActionType,
} from '../../../../interfaces';
import { EditorBaseComponent } from '../../../shared/components/editor-base/editor-base.component';

@Component({
  selector: 'app-map-scripts-editor',
  templateUrl: './map-scripts-editor.component.html',
  styleUrl: './map-scripts-editor.component.scss',
  standalone: false,
})
export class MapScriptsEditorComponent extends EditorBaseComponent<IMapScriptData> {
  public readonly actionTypes = [
    { value: MapScriptActionType.Message, label: 'Send Message' },
    { value: MapScriptActionType.OpenDoors, label: 'Open Doors' },
    { value: MapScriptActionType.CloseDoors, label: 'Close Doors' },
  ];

  public currentItem = signal<IItemDefinition | undefined>(undefined);
  public darkX = signal<number>(0);
  public darkY = signal<number>(0);

  public canSave = computed(() => {
    const data = this.editing();
    return data.name && this.satisfiesUnique() && !this.isSaving();
  });

  public satisfiesUnique = computed(() => {
    const data = this.editing();
    return !this.modService.doesExistDuplicate<IMapScriptData>(
      'mapScripts',
      'name',
      data.name,
      data._id,
    );
  });

  doSave() {
    this.isSaving.set(true);

    setTimeout(() => {
      super.doSave();
    }, 50);
  }

  private refresh() {
    this.editing.set(structuredClone(this.editing()));
  }

  public addChest() {
    this.editing().chests.push({ interactable: '', gold: 0, items: [] });
    this.refresh();
  }

  public addChestItem(chest: IMapScriptChest) {
    const item = this.currentItem();
    if (!item) return;

    chest.items.push(item.name);
    this.refresh();
  }

  public addChestRandomItem(chest: IMapScriptChest) {
    const item = this.currentItem();
    if (!item) return;

    chest.randomItems ??= { choices: [], count: 1 };
    chest.randomItems.choices.push(item.name);
    this.refresh();
  }

  public removeChestRandomItem(chest: IMapScriptChest, index: number) {
    chest.randomItems?.choices.splice(index, 1);
    if (chest.randomItems?.choices.length === 0) delete chest.randomItems;
    this.refresh();
  }

  public addDarkness() {
    const tile = { x: this.darkX(), y: this.darkY() };
    if (!isNumber(tile.x) || !isNumber(tile.y)) return;

    const has = this.editing().darkness.some(
      (d) => d.x === tile.x && d.y === tile.y,
    );
    if (has) return;

    this.editing().darkness.push(tile);
    this.refresh();
  }

  public addEvent() {
    this.editing().events.push({ event: '', actions: [] });
    this.refresh();
  }

  public addAction(event: IMapScriptEvent) {
    event.actions.push({ type: MapScriptActionType.Message, message: '' });
    this.refresh();
  }

  public setActionType(action: IMapScriptAction, type: MapScriptActionType) {
    action.type = type;

    if (type === MapScriptActionType.Message) {
      delete action.doors;
      action.message ??= '';
    } else {
      delete action.message;
      action.doors ??= [];
    }

    this.refresh();
  }

  public setActionDoors(action: IMapScriptAction, doors: string) {
    action.doors = doors
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
  }

  public removeAt(list: unknown[], index: number) {
    list.splice(index, 1);
    this.refresh();
  }
}
