import * as childProcess from 'child_process';
import * as fs from 'fs-extra';
import { baseUrl } from '../helpers';
import { mainError, mainLog } from '../helpers/logging';

export const fixTiledMapPaths = (map: any) => {
  map.tilesets.forEach((tileset: any) => {
    tileset.image = `../../__assets/spritesheets/${tileset.name.toLowerCase()}.png`;
  });
};

export async function ensureMap(mapName: string, mapData: any) {
  const path = `${baseUrl}/resources/maps/src/content/maps/custom/${mapName}.json`;

  const exists = fs.existsSync(path);
  if (exists) return;

  await fs.writeFile(path, JSON.stringify(mapData));
}

export function newMap(mapName: string, mapAuthor: string) {
  const fileName = mapName.replace(/[^a-zA-Z-]/g, '');
  const templatePath = `${baseUrl}/resources/maps/src/content/maps/custom/Template.json`;
  const path = `${baseUrl}/resources/maps/src/content/maps/custom/${fileName}.json`;

  if (!fs.existsSync(templatePath)) {
    throw new Error('Template is gone.');
  }

  if (fs.existsSync(path)) {
    throw new Error('Map already exists');
  }

  const json = fs.readJSONSync(templatePath);
  json.properties.creator = mapAuthor;
  json.propertytypes.creator = 'string';

  editMap(fileName, json);

  return json;
}

export function copyMap(mapName: string) {
  const oldPath = `${baseUrl}/resources/maps/src/content/maps/custom/${mapName}.json`;
  const newPath = `${baseUrl}/resources/maps/src/content/maps/custom/${mapName} (copy).json`;

  if (fs.existsSync(newPath)) {
    throw new Error('A map by that name already exists.');
  }

  fs.copySync(oldPath, newPath);
}

export function renameMap(oldName: string, newName: string) {
  const oldPath = `${baseUrl}/resources/maps/src/content/maps/custom/${oldName}.json`;
  const newPath = `${baseUrl}/resources/maps/src/content/maps/custom/${newName}.json`;

  if (fs.existsSync(newPath)) {
    throw new Error('A map by that name already exists.');
  }

  fs.moveSync(oldPath, newPath);
}

export function removeMap(mapName: string) {
  const oldPath = `${baseUrl}/resources/maps/src/content/maps/custom/${mapName}.json`;
  const newPath = `${baseUrl}/resources/maps/src/content/maps/custom/${mapName}.bak.json`;

  fs.moveSync(oldPath, newPath, { overwrite: true });
}

export function editMap(mapName: string, map: any) {
  if (!fs.existsSync(`${baseUrl}/resources/Tiled`)) {
    throw new Error('Tiled is not installed.');
  }

  const path = `${baseUrl}/resources/maps/src/content/maps/custom/${mapName}.json`;

  // const map = fs.readJsonSync(path);
  fixTiledMapPaths(map);
  fs.writeJSONSync(path, map);

  // execFile passes args without a shell, so spaces in the appData path are safe
  childProcess.execFile(
    `${baseUrl}/resources/Tiled/tiled.exe`,
    [path],
    (err) => {
      if (err) mainError(err);
    },
  );
}

// one unreadable or malformed map must not stop the others from updating
function updateEachCustomMap(update: (json: any, file: string) => boolean) {
  const dir = `${baseUrl}/resources/maps/src/content/maps/custom`;

  fs.readdirSync(dir).forEach((file) => {
    if (!file.endsWith('.json') || file.includes('.bak')) return;

    const path = `${dir}/${file}`;
    try {
      const json = fs.readJSONSync(path);
      if (update(json, file)) fs.writeJSONSync(path, json);
    } catch (e) {
      mainError(e);
    }
  });
}

export function editMapObjects(
  oldValue: string,
  newValue: string,
  layer: number,
  propName: string,
) {
  updateEachCustomMap((json, file) => {
    let didWrite = false;

    json.layers?.[layer]?.objects?.forEach((object: any) => {
      if (object.properties?.[propName] !== oldValue) return;

      mainLog(
        `[Propagate MapObject] Updated map object @ ${object.x / 64},${
          object.y / 64 - 1
        } "${oldValue}" in map "${file}": ${oldValue} -> ${newValue}`,
      );

      object.properties[propName] = newValue;
      didWrite = true;
    });

    return didWrite;
  });
}

export function editMapSpawnerNames(oldName: string, newName: string) {
  updateEachCustomMap((json, file) => {
    let didWrite = false;

    json.layers?.[10]?.objects?.forEach((spawner: any) => {
      if (spawner.properties?.tag !== oldName) return;

      mainLog(
        `[Propagate Spawner] Updated spawner "${oldName}" in map "${file}": ${oldName} -> ${newName}`,
      );

      spawner.properties.tag = newName;
      didWrite = true;
    });

    return didWrite;
  });
}

export function editMapCreatureNames(oldName: string, newName: string) {
  updateEachCustomMap((json, file) => {
    let didWrite = false;

    json.layers?.[10]?.objects?.forEach((spawner: any) => {
      if (spawner.properties?.lairName !== oldName) return;

      mainLog(
        `[Propagate NPC] Updated lair name "${oldName}" in map "${file}": ${oldName} -> ${newName}`,
      );

      spawner.properties.lairName = newName;
      didWrite = true;
    });

    return didWrite;
  });
}
