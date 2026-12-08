// Domínio: os temas do amigo secreto. Cada tema tem um sorteio independente.
export const THEMES = Object.freeze([
  { id: 'livre', label: 'Tema livre', hint: () => 'Qualquer presente que você achar legal.' },
  { id: 'livros', label: 'Tema de livros', hint: () => 'O presente deve ser um livro.' },
  {
    id: 'inicial',
    label: 'Inicial do nome',
    hint: (receiver) =>
      `O presente deve começar com a letra “${receiver.trim().charAt(0).toUpperCase()}”.`,
  },
]);

// Valor sugerido por tema (texto livre, exibido na interface).
export const BUDGET_TEXT = 'cerca de R$ 40 a R$ 60 por tema';
