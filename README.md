# 🎁 Amigo Secreto (3 sorteios, sem backend)

Site estático para GitHub Pages. Três sorteios independentes (tema livre, livros, inicial do nome),
sem repetir a mesma pessoa em temas diferentes, e sem que a organizadora veja quem tirou quem.

## Como usar

1. **Cada amigo** (inclusive a organizadora) abre a aba **1. Cadastrar**, escolhe uma senha só sua e
   gera o código. Envia o código para a organizadora. (O código não revela a senha.)
2. **A organizadora** abre a aba **2. Sortear**, cola os códigos (um por linha) e sorteia. A página
   mostra apenas um JSON cifrado — ninguém consegue ler os pares sem a senha de cada pessoa.
3. Ela substitui `data/resultado.json` pelo JSON gerado e faz o commit. **Não refazer** depois de publicar.
4. **Cada amigo** abre a aba **3. Ver resultado**, escolhe o nome, digita a senha e vê as 3 pessoas que tirou.

## Publicar no GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)`.

## Desenvolvimento

```bash
npm test        # testes do sorteio e da criptografia (Node 19+)
npm run serve   # http://localhost:8080 (módulos ES exigem http, não file://)
```

## Arquitetura

```
src/domain/   regras puras (temas, sorteio, validação) — sem DOM nem crypto
src/infra/    criptografia (Web Crypto: ECDH P-256 + HKDF + AES-GCM, PBKDF2 na senha)
src/app/      casos de uso: cadastro, sorteio, revelar resultado
src/main.js   interface (DOM)
```

## Limites honestos de segurança

- A organizadora roda o sorteio no navegador dela; uma pessoa técnica poderia alterar o código e
  espiar. Por isso vale combinar com o grupo e manter o código público (qualquer um pode auditar).
- O arquivo `resultado.json` é público. Quem tiver o arquivo pode tentar adivinhar senhas fracas
  por força bruta: use senhas longas, não datas nem nomes.
- Se alguém esquecer a senha, não há recuperação; é preciso refazer o sorteio (com o consentimento de todos).
