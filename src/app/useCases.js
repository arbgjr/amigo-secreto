// Casos de uso: orquestram domínio + infraestrutura. Sem DOM aqui.
import { THEMES } from '../domain/themes.js';
import { MAX_NAME_LENGTH, drawAssignments, validateNames } from '../domain/draw.js';
import { createIdentity, decryptWith, encryptFor, unlockPrivateKey } from '../infra/crypto.js';

export const MIN_PASSWORD_LENGTH = 8;
const FORMAT_VERSION = 1;

/** Passo 1 (cada amigo): gera a ficha que será enviada à organizadora. */
export async function createRegistrationCode(name, password) {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Informe seu nome.');
  if (cleanName.length > MAX_NAME_LENGTH) throw new Error(`Use até ${MAX_NAME_LENGTH} caracteres no nome.`);
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  const { publicKey, vault } = await createIdentity(password);
  return btoa(JSON.stringify({ v: FORMAT_VERSION, name: cleanName, publicKey, vault }));
}

export function parseRegistrationCode(code) {
  try {
    const entry = JSON.parse(atob(code.trim()));
    if (entry.v !== FORMAT_VERSION || !entry.name || !entry.publicKey || !entry.vault) throw new Error();
    return entry;
  } catch {
    throw new Error('Código inválido. Peça para a pessoa copiar o código inteiro novamente.');
  }
}

/** Passo 2 (organizadora): sorteia e devolve o conteúdo de data/resultado.json. */
export async function runDraw(codes) {
  const entries = codes.map(parseRegistrationCode);
  const names = entries.map((entry) => entry.name);
  validateNames(names);
  const assignments = drawAssignments(names);

  const participants = await Promise.all(
    entries.map(async ({ name, vault, publicKey }) => {
      const secret = {};
      for (const { id } of THEMES) secret[id] = assignments[id][name];
      return { name, vault, sealed: await encryptFor(publicKey, JSON.stringify(secret)) };
    }),
  );
  return { v: FORMAT_VERSION, createdAt: new Date().toISOString(), participants };
}

export function hasDraw(result) {
  return Boolean(result?.participants?.length);
}

/** Passo 3 (cada amigo): abre o próprio resultado com a senha. */
export async function revealResult(result, name, password) {
  const participant = result.participants.find((entry) => entry.name === name);
  if (!participant) throw new Error('Nome não encontrado no sorteio.');
  const privateKey = await unlockPrivateKey(password, participant.vault);
  return JSON.parse(await decryptWith(privateKey, participant.sealed));
}
