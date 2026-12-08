// Domínio puro: nenhuma dependência de navegador, DOM ou criptografia de armazenamento.
import { THEMES } from './themes.js';

export const MIN_PARTICIPANTS = THEMES.length + 1;
export const MAX_NAME_LENGTH = 30;
const MAX_ATTEMPTS = 10_000;

/** Inteiro aleatório uniforme em [0, maxExclusive), sem viés de módulo. */
export function secureRandomInt(maxExclusive) {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % maxExclusive;
}

export function validateNames(names) {
  if (names.length < MIN_PARTICIPANTS) {
    throw new Error(
      `São necessárias pelo menos ${MIN_PARTICIPANTS} pessoas para ${THEMES.length} sorteios sem repetir ninguém.`,
    );
  }
  const seen = new Set();
  for (const name of names) {
    const key = name.trim().toLowerCase();
    if (!key) throw new Error('Há um nome vazio.');
    if (name.length > MAX_NAME_LENGTH) {
      throw new Error(`O nome “${name}” passa de ${MAX_NAME_LENGTH} caracteres.`);
    }
    if (seen.has(key)) throw new Error(`O nome “${name}” está repetido.`);
    seen.add(key);
  }
}

/**
 * Sorteia um destinatário para cada pessoa em cada tema, garantindo que:
 *  - ninguém tira a si mesmo;
 *  - em cada tema, cada pessoa é tirada por exatamente uma pessoa;
 *  - ninguém tira a mesma pessoa em dois temas diferentes.
 *
 * @returns {Record<string, Record<string, string>>} { temaId: { quemPresenteia: quemRecebe } }
 */
export function drawAssignments(names, randomInt = secureRandomInt) {
  validateNames(names);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const permutations = tryDraw(names.length, randomInt);
    if (permutations) {
      const result = toNamedAssignments(names, permutations);
      assertValidAssignments(names, result);
      return result;
    }
  }
  throw new Error('Não foi possível gerar um sorteio válido. Tente novamente.');
}

/** Confere as regras do sorteio. Lança erro se alguma for violada. */
export function assertValidAssignments(names, assignments) {
  const alreadyDrawn = new Map(names.map((name) => [name, new Set()]));
  for (const { id } of THEMES) {
    const themeAssignment = assignments[id];
    const receivers = new Set();
    for (const giver of names) {
      const receiver = themeAssignment?.[giver];
      if (!names.includes(receiver)) throw new Error(`Tema ${id}: ${giver} sem destinatário válido.`);
      if (receiver === giver) throw new Error(`Tema ${id}: ${giver} tirou a si mesmo.`);
      if (receivers.has(receiver)) throw new Error(`Tema ${id}: ${receiver} foi tirado duas vezes.`);
      if (alreadyDrawn.get(giver).has(receiver)) {
        throw new Error(`${giver} tirou ${receiver} em mais de um tema.`);
      }
      receivers.add(receiver);
      alreadyDrawn.get(giver).add(receiver);
    }
  }
}

function tryDraw(size, randomInt) {
  const forbidden = Array.from({ length: size }, (_, giver) => new Set([giver]));
  const permutations = [];
  for (let theme = 0; theme < THEMES.length; theme++) {
    const permutation = tryOnePermutation(size, forbidden, randomInt);
    if (!permutation) return null;
    permutation.forEach((receiver, giver) => forbidden[giver].add(receiver));
    permutations.push(permutation);
  }
  return permutations;
}

function tryOnePermutation(size, forbidden, randomInt) {
  const taken = new Set();
  const permutation = new Array(size);
  for (const giver of shuffled(size, randomInt)) {
    const options = [];
    for (let receiver = 0; receiver < size; receiver++) {
      if (!taken.has(receiver) && !forbidden[giver].has(receiver)) options.push(receiver);
    }
    if (options.length === 0) return null;
    const pick = options[randomInt(options.length)];
    taken.add(pick);
    permutation[giver] = pick;
  }
  return permutation;
}

function shuffled(size, randomInt) {
  const items = Array.from({ length: size }, (_, index) => index);
  for (let i = size - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function toNamedAssignments(names, permutations) {
  const result = {};
  THEMES.forEach(({ id }, themeIndex) => {
    result[id] = {};
    names.forEach((giver, giverIndex) => {
      result[id][giver] = names[permutations[themeIndex][giverIndex]];
    });
  });
  return result;
}
