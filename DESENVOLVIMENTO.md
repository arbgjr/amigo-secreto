# Notas para quem desenvolve

Site estático (GitHub Pages), sem backend. Três sorteios independentes, sem repetir pares,
com o resultado cifrado para cada participante.

## Comandos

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
data/         resultado.json publicado pela organizadora
```

Para mudar o valor exibido, edite `BUDGET_TEXT` em `src/domain/themes.js`.

## Publicar no GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)`.

## Limites honestos de segurança

- A organizadora roda o sorteio no navegador dela; uma pessoa técnica poderia alterar o código e
  espiar. Por isso o código é público: qualquer um pode auditar.
- O `resultado.json` é público. Quem tiver o arquivo pode tentar adivinhar senhas fracas por
  força bruta: por isso o site pede senhas longas.
- Se alguém esquecer a senha, não há recuperação; é preciso refazer o sorteio (com o consentimento de todos).
