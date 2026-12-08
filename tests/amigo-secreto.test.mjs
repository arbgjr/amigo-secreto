import test from 'node:test';
import assert from 'node:assert/strict';
import { assertValidAssignments, drawAssignments } from '../src/domain/draw.js';
import { THEMES } from '../src/domain/themes.js';
import {
  createRegistrationCode, hasDraw, revealResult, runDraw,
} from '../src/app/useCases.js';
import { WrongPasswordError } from '../src/infra/crypto.js';

const FIVE = ['Juju', 'Ana', 'Bia', 'Caio', 'Davi'];

test('5 pessoas: 3000 sorteios respeitam todas as regras', () => {
  for (let i = 0; i < 3000; i++) assertValidAssignments(FIVE, drawAssignments(FIVE));
});

test('4 pessoas (mínimo) também funciona', () => {
  const names = FIVE.slice(0, 4);
  for (let i = 0; i < 500; i++) assertValidAssignments(names, drawAssignments(names));
});

test('mais pessoas (10) também funciona', () => {
  const names = Array.from({ length: 10 }, (_, i) => `P${i}`);
  for (let i = 0; i < 200; i++) assertValidAssignments(names, drawAssignments(names));
});

test('menos de 4 pessoas é rejeitado', () => {
  assert.throws(() => drawAssignments(['A', 'B', 'C']), /pelo menos 4/);
});

test('nomes repetidos ou vazios são rejeitados', () => {
  assert.throws(() => drawAssignments(['A', 'a', 'B', 'C']), /repetido/);
  assert.throws(() => drawAssignments(['A', ' ', 'B', 'C']), /vazio/);
});

test('o validador detecta violações', () => {
  const ok = drawAssignments(FIVE);
  const self = structuredClone(ok);
  self.livre.Ana = 'Ana';
  assert.throws(() => assertValidAssignments(FIVE, self), /a si mesmo/);
  const repeated = structuredClone(ok);
  repeated.livros = structuredClone(ok.livre);
  assert.throws(() => assertValidAssignments(FIVE, repeated), /mais de um tema/);
});

test('distribuição: ninguém é favorecido de forma gritante', () => {
  const counts = {};
  for (let i = 0; i < 4000; i++) {
    const draw = drawAssignments(FIVE);
    const receiver = draw.livre.Juju;
    counts[receiver] = (counts[receiver] ?? 0) + 1;
  }
  assert.equal(Object.keys(counts).length, 4);
  for (const total of Object.values(counts)) assert.ok(total > 700 && total < 1300, JSON.stringify(counts));
});

test('fluxo completo: cada um abre só o seu resultado', { timeout: 120_000 }, async () => {
  const passwords = Object.fromEntries(FIVE.map((name) => [name, `senha-forte-${name}`]));
  const codes = await Promise.all(FIVE.map((name) => createRegistrationCode(name, passwords[name])));

  const result = await runDraw(codes);
  assert.ok(hasDraw(result));
  assert.ok(!JSON.stringify(result).includes('senha-forte'));

  const assignments = { livre: {}, livros: {}, inicial: {} };
  for (const name of FIVE) {
    const secret = await revealResult(result, name, passwords[name]);
    for (const { id } of THEMES) assignments[id][name] = secret[id];
  }
  assertValidAssignments(FIVE, assignments);

  await assert.rejects(revealResult(result, 'Ana', 'senha errada!!'), WrongPasswordError);
  await assert.rejects(revealResult(result, 'Ana', passwords.Bia), WrongPasswordError);
});

test('validação do cadastro', async () => {
  await assert.rejects(createRegistrationCode('', 'senha-forte-1'), /nome/i);
  await assert.rejects(createRegistrationCode('Ana', 'curta'), /pelo menos 8/);
  await assert.rejects(runDraw(['lixo']), /inválido/);
});
