import {
  IMapScriptData,
  IModKit,
  ValidationMessage,
  ValidationMessageGroup,
} from '../../../interfaces';
import { mapScriptSchema } from '../schemas';
import { validateSchema } from '../schemas/_helpers';

function missingInteractables(
  mod: IModKit,
  script: IMapScriptData,
): ValidationMessage[] {
  const maps = mod.maps.filter(
    (m) => m.map.properties?.script === script.name,
  );

  if (maps.length === 0) {
    return [
      { type: 'warning', message: `${script.name} is not used by any map.` },
    ];
  }

  const chests = script.chests.map((c) => c.interactable);
  const doors = script.events.flatMap((e) =>
    e.actions.flatMap((a) => a.doors ?? []),
  );

  return maps.flatMap((m) => {
    const objects = m.map.layers[8].objects as Array<{
      name: string;
      type: string;
    }>;
    const missing = [
      ...chests.filter((name) => !objects.some((o) => o.name === name)),
      ...doors.filter(
        (name) => !objects.some((o) => o.name === name && o.type === 'Door'),
      ),
    ];

    return missing.map((name) => ({
      type: 'error' as const,
      message: `${script.name} refers to "${name}", which is not on ${m.name}.`,
    }));
  });
}

export function validateMapScripts(mod: IModKit): ValidationMessageGroup {
  const itemValidations: ValidationMessageGroup = {
    header: 'Invalid Map Scripts',
    messages: [],
  };

  mod.mapScripts.forEach((item) => {
    const failures = validateSchema<IMapScriptData>(
      item.name,
      item,
      mapScriptSchema,
    );
    const validationFailures: ValidationMessage[] = failures.map((f) => ({
      type: 'error',
      message: f,
    }));
    itemValidations.messages.push(
      ...validationFailures,
      ...missingInteractables(mod, item),
    );
  });

  return itemValidations;
}
