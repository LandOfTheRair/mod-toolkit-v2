import { Component, computed } from '@angular/core';
import { ColDef, ValueGetterParams } from 'ag-grid-community';

import { IMapScriptData, IModKit } from '../../../interfaces';
import { defaultMapScript, id } from '../../helpers';
import { CellButtonsComponent } from '../../shared/components/cell-buttons/cell-buttons.component';
import { EditorBaseTableComponent } from '../../shared/components/editor-base-table/editor-base-table.component';
import { HeaderButtonsComponent } from '../../shared/components/header-buttons/header-buttons.component';

type EditingType = IMapScriptData;

@Component({
  selector: 'app-map-scripts',
  templateUrl: './map-scripts.component.html',
  styleUrl: './map-scripts.component.scss',
  standalone: false,
})
export class MapScriptsComponent extends EditorBaseTableComponent<EditingType> {
  protected dataKey: keyof Omit<IModKit, 'meta'> = 'mapScripts';

  public defaultData = defaultMapScript;

  public tableItems = computed(() => this.modService.mod().mapScripts);
  public tableColumns: ColDef[] = [
    {
      field: 'name',
      flex: 3,
      cellDataType: 'text',
      filter: 'agTextColumnFilter',
      sort: 'asc',
    },
    {
      headerName: 'Chests',
      flex: 1,
      cellDataType: 'number',
      valueGetter: (c: ValueGetterParams<EditingType>) =>
        c.data?.chests.length,
    },
    {
      headerName: 'Dark Tiles',
      flex: 1,
      cellDataType: 'number',
      valueGetter: (c: ValueGetterParams<EditingType>) =>
        c.data?.darkness.length,
    },
    {
      headerName: 'Events',
      flex: 3,
      cellDataType: 'text',
      sortable: false,
      valueGetter: (c: ValueGetterParams<EditingType>) =>
        c.data?.events.map((e) => e.event).join(', '),
    },
    {
      field: '',
      width: 200,
      sortable: false,
      suppressMovable: true,
      headerComponent: HeaderButtonsComponent,
      headerComponentParams: {
        showNewButton: true,
        newCallback: () => this.createNew(),
      },
      cellRenderer: CellButtonsComponent,
      cellClass: 'no-adjust',
      cellRendererParams: {
        showCopyButton: true,
        copyCallback: (item: EditingType) => {
          const newItem = structuredClone(item);
          newItem.name = `${newItem.name} (copy)`;
          newItem._id = id();
          this.saveNewData(newItem);
        },
        showEditButton: true,
        editCallback: (item: EditingType) => this.editExisting(item),
        showDeleteButton: true,
        deleteCallback: (item: EditingType) => this.deleteData(item),
      },
    },
  ];
}
