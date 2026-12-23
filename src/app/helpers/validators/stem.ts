import { castArray, groupBy, isString, round } from 'lodash';
import {
  IModKit,
  ValidationMessage,
  ValidationMessageGroup,
} from '../../../interfaces';
import { ISTEM } from '../../../interfaces/stem';
import { validateSchema } from '../schemas/_helpers';
import { stemSchema } from '../schemas/stem';

export function validateSTEMs(mod: IModKit): ValidationMessageGroup {
  const itemValidations: ValidationMessageGroup = {
    header: 'Invalid STEMs',
    messages: [],
  };

  mod.stems.forEach((item) => {
    const failures = validateSchema<ISTEM>(item._gameId, item, stemSchema);
    const validationFailures: ValidationMessage[] = failures.map((f) => ({
      type: 'error',
      message: f,
    }));
    itemValidations.messages.push(...validationFailures);
  });

  return itemValidations;
}

interface STEMReference {
  source: string;
  id: string;
}

function itemSTEMReferences(mod: IModKit): STEMReference[] {
  return mod.items.flatMap((item) =>
    [
      ['trait', item.trait?.name],
      ...castArray(item.randomTrait?.name ?? []).map((name) => [
        'randomTrait',
        name,
      ]),
      ['useEffect', item.useEffect?.name],
      ['equipEffect', item.equipEffect?.name],
      ['strikeEffect', item.strikeEffect?.name],
      ['breakEffect', item.breakEffect?.name],
      ['trapEffect', item.trapEffect?.name],
      ['encrustGive.strikeEffect', item.encrustGive?.strikeEffect?.name],
    ].map(([prop, id]) => ({
      source: `[item] ${item.name} -> ${prop}`,
      id: id ?? '',
    })),
  );
}

function npcSTEMReferences(mod: IModKit): STEMReference[] {
  return mod.npcs.flatMap((npc) =>
    [
      ...Object.keys(npc.traitLevels ?? {}).map((id) => ['traitLevels', id]),
      ...(npc.usableSkills ?? []).map((skill) => [
        'usableSkills',
        isString(skill) ? skill : skill.result,
      ]),
      ...(npc.baseEffects ?? []).map((eff) => ['baseEffects', eff.name]),
    ].map(([prop, id]) => ({ source: `[npc] ${npc.npcId} -> ${prop}`, id })),
  );
}

function dialogSTEMReferences(mod: IModKit): STEMReference[] {
  return mod.dialogs.flatMap((dialog) =>
    [
      ...(dialog.usableSkills ?? []).map((id) => ['usableSkills', id]),
      ...(dialog.baseEffects ?? []).map((eff) => ['baseEffects', eff.name]),
    ].map(([prop, id]) => ({
      source: `[dialog] ${dialog.tag} -> ${prop}`,
      id,
    })),
  );
}

function recipeSTEMReferences(mod: IModKit): STEMReference[] {
  return mod.recipes.map((recipe) => ({
    source: `[recipe] ${recipe.name} -> requireSpell`,
    id: recipe.requireSpell ?? '',
  }));
}

function traitTreeSTEMReferences(mod: IModKit): STEMReference[] {
  return mod.traitTrees.flatMap((tree) =>
    tree.data.treeOrder.flatMap((treeName) =>
      (tree.data.trees[treeName]?.tree ?? []).flatMap((row) =>
        row.traits.map((trait) => ({
          source: `[traittree] ${tree.name} -> ${treeName}`,
          id: trait.name,
        })),
      ),
    ),
  );
}

function stemSTEMReferences(mod: IModKit): STEMReference[] {
  return mod.stems.flatMap((stem) => {
    const spellMeta = stem._hasSpell ? stem.spell?.spellMeta : undefined;
    const effectMeta = stem._hasEffect ? stem.effect?.effectMeta : undefined;
    const trait = stem._hasTrait ? stem.trait : undefined;

    return [
      ['spell.spellMeta.linkedEffectName', spellMeta?.linkedEffectName],
      ['spell.spellMeta.aoeRangeTrait', spellMeta?.aoeRangeTrait],
      ['spell.spellMeta.extraAttackTrait', spellMeta?.extraAttackTrait],
      ['spell.spellMeta.resistLowerTrait', spellMeta?.resistLowerTrait],
      ['effect.effectMeta.effectRef', effectMeta?.effectRef],
      ['effect.effectMeta.recentlyRef', effectMeta?.recentlyRef],
      ['trait.spellGiven', trait?.spellGiven],
    ]
      .filter(([, id]) => id !== stem._gameId)
      .map(([prop, id]) => ({
        source: `[stem] ${stem._gameId} -> ${prop}`,
        id: id ?? '',
      }));
  });
}

function stemReferences(mod: IModKit): STEMReference[] {
  return [
    ...itemSTEMReferences(mod),
    ...npcSTEMReferences(mod),
    ...dialogSTEMReferences(mod),
    ...recipeSTEMReferences(mod),
    ...traitTreeSTEMReferences(mod),
    ...stemSTEMReferences(mod),
  ].filter((ref) => !!ref.id);
}

export function nonexistentSTEMs(mod: IModKit): ValidationMessageGroup {
  const stemIds = new Set(mod.stems.map((stem) => stem._gameId));

  return {
    header: 'Non-Existent STEMs',
    messages: stemReferences(mod)
      .filter((ref) => !stemIds.has(ref.id))
      .map((ref) => ({
        type: 'error',
        message: `${ref.id} (${ref.source}) does not exist.`,
      })),
  };
}

export function checkTraitUsages(mod: IModKit): ValidationMessageGroup {
  const usedIds = new Set(stemReferences(mod).map((ref) => ref.id));

  return {
    header: 'Unused Traits',
    messages: mod.stems
      .filter((stem) => stem._hasTrait && !stem._isNPCOnly)
      .filter((stem) => !usedIds.has(stem._gameId))
      .map((stem) => ({
        type: 'warning',
        message: `${stem._gameId} is not in a trait tree, on an item or NPC, or used by another STEM.`,
      })),
  };
}

function traitDescriptionProblem(stem: ISTEM): string {
  const desc = stem.trait?.desc || stem.all?.desc || '';
  const value = stem.trait?.valuePerTier ?? 0;
  const marked = [...desc.matchAll(/\$(-?[\d.]+)\$/g)].map((m) => +m[1]);
  const hasStats = Object.keys(stem.trait?.statsGiven ?? {}).length > 0;

  if (desc.replace(/\$-?[\d.]+\$/g, '').includes('$'))
    return 'has a broken $ marker';
  if (marked.length > 0 && value === 0 && !hasStats)
    return 'marks a value but has no value per tier';
  if (value === 0) return '';
  if (marked.length === 0)
    return /\d/.test(desc) ? `states a number outside $ markers` : '';

  const expected = [value, round(value * 100, 6)];
  return marked.some((num) => expected.includes(num))
    ? ''
    : `marks ${marked.join(', ')} but the value per tier is ${value}`;
}

export function checkTraitDescriptions(mod: IModKit): ValidationMessageGroup {
  return {
    header: 'Trait Descriptions',
    messages: mod.stems
      .filter((stem) => stem._hasTrait)
      .map((stem) => ({ stem, problem: traitDescriptionProblem(stem) }))
      .filter(({ problem }) => !!problem)
      .map(({ stem, problem }) => ({
        type: 'warning',
        message: `${stem._gameId} ${problem}.`,
      })),
  };
}

export function checkEffectMessages(mod: IModKit): ValidationMessageGroup {
  const effects = mod.stems.filter((stem) => stem._hasEffect);

  const duplicates = (['applyMessage', 'unapplyMessage'] as const).flatMap(
    (prop) => {
      const byMessage = groupBy(
        effects.filter((stem) => !!stem.effect?.effectMeta?.[prop]),
        (stem) => stem.effect.effectMeta[prop],
      );

      return Object.keys(byMessage)
        .filter((message) => byMessage[message].length > 1)
        .map((message) => ({ prop, message, stems: byMessage[message] }));
    },
  );

  return {
    header: 'Duplicate Effect Messages',
    messages: duplicates.map(({ prop, message, stems }) => ({
      type: 'warning',
      message: `${stems.map((s) => s._gameId).join(', ')} share the ${prop} "${message}".`,
    })),
  };
}

export function validateSTEMProperties(mod: IModKit): ValidationMessageGroup {
  const itemValidations: ValidationMessageGroup = {
    header: 'Awkward STEM Properties',
    messages: [],
  };

  mod.stems.forEach((item) => {
    if (
      item.spell?.spellMeta?.linkedEffectName &&
      item.spell.spellMeta.linkedEffectName !== item._gameId
    ) {
      itemValidations.messages.push({
        type: 'warning',
        message: `STEM ${item._gameId} has a spell that references ${item.spell.spellMeta.linkedEffectName}, which is not ${item._gameId}`,
      });
    }
  });

  return itemValidations;
}
