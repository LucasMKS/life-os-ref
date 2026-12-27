# Interface do Life OS

Para ver o painel com dados fictícios, siga o [guia do projeto](../README.md). Os comandos abaixo partem da pasta `frontend` e usam Node.js 22.13 ou superior.

```sh
npm ci
npm run dev
```

O [Vite](vite.config.ts) atende em [localhost:3000](http://localhost:3000) e encaminha `/api` para `localhost:8080`. Se a interface do Docker já ocupa a porta 3000, pare esse serviço antes de iniciar o Vite.

## Dados e sessão

O [cliente HTTP](src/lib/api.ts) usa `/api/v1` para os módulos do Life OS. Para direcionar essas chamadas a outro servidor, defina `VITE_API_URL` em `.env.local`, sem o sufixo `/api/v1`, e reinicie o Vite.

As chamadas de autenticação e de avaliações têm endereços próprios no mesmo arquivo. Confira também os links de cadastro e recuperação na [tela de login](src/pages/LoginPage.tsx) antes de usar outro ambiente. O comando `npm run dev` não ativa as simulações dos testes.

## Verificar uma mudança

```sh
npm run lint
npm run build
npm run test:ui
```

Os testes usam Chrome e a porta local `4176`. Para usar o Edge, defina `BROWSER_CHANNEL=msedge` no terminal. Depois de alterar o código, refaça o build antes de medir a interface.

- `npm run profile -- / /reading` salva capturas do painel e da estante em `test-results/profile`.
- `npm run profile:interactions` mede a rolagem e a resposta ao digitar nos filtros.

O [relatório de verificação](VERIFICACAO-UI.md) descreve as condições de cada medição e as limitações dos testes.
