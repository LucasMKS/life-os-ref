# Life OS

Um painel pessoal para acompanhar a próxima corrida de Fórmula 1, retomar um livro e consultar as notas do dia. Cada pessoa escolhe quais cartões aparecem na tela inicial, a ordem e o espaço que ocupam.

![Painel do Life OS com a próxima sessão de F1, filmes em alta, jogos e leitura atual](docs/painel.png)

*Captura do projeto em execução local, com uma conta fictícia e respostas simuladas.*

## Como ver o painel sem criar conta

Com Node.js 22.13 ou superior, npm e Google Chrome instalados, rode os comandos abaixo. O script abre a versão compilada em um navegador de teste, mede o carregamento e salva capturas em duas larguras.

```sh
git clone https://github.com/LucasMKS/life-os-ref.git
cd life-os-ref/frontend
npm ci
npm run build
npm run profile -- / /reading
```

Abra `test-results/profile/home-1440.png` para ver o painel ou `test-results/profile/reading-390.png` para conferir a estante no celular. Os [dados de teste](frontend/tests/fixtures.mjs) permitem repetir esse fluxo sem configurar PostgreSQL, Redis ou serviços externos.

## Por dentro do projeto

A [tela inicial](frontend/src/pages/HomePage.tsx) reúne informações de módulos independentes. Na estante, por exemplo, o usuário registra sessões de leitura. O [serviço de leitura](backend/src/main/java/com/lifeos/modules/reading/service/ReadingService.java) usa esses registros para acompanhar o progresso e as metas.

O servidor é uma aplicação Java 21 com Spring Boot. Os [módulos](backend/src/main/java/com/lifeos/modules) dividem o mesmo processo. PostgreSQL guarda os dados e Redis dá suporte ao cache. A interface usa React, TypeScript e Vite.

Uma das mudanças no painel foi adiar o carregamento de recursos como mapas e a renderização de Markdown. No [ensaio com a tela de 390 px](frontend/VERIFICACAO-UI.md), o JavaScript solicitado antes da primeira rolagem caiu de 869 KB para 461 KB. A medição foi feita com dados simulados e sem contar imagens ou CSS.

## Desenvolvimento local

Para trabalhar na interface, consulte o [guia do front-end](frontend/README.md). O login usa o serviço de contas do [LMS Filmes](https://github.com/LucasMKS/LMS-Filmes-ref). Subir o Life OS sozinho não cria uma conta local.

Para iniciar os serviços principais com Docker Compose, volte à raiz do projeto.

1. Copie [.env.example](.env.example) para `.env` e defina os dados do PostgreSQL e `JWT_SECRET`. Para usar sessões compartilhadas, a chave deve corresponder à do serviço de autenticação do seu ambiente.
2. Confira `docker network ls`. Se a rede externa `proxy-network` ainda não existir, crie-a com `docker network create proxy-network`.
3. Execute `docker compose up -d --build backend frontend`. O Compose também inicia o PostgreSQL e o Redis. Essa seleção deixa de fora a gravação de transmissões e o envio de arquivos.
4. Abra [localhost:3000](http://localhost:3000). A API fica na porta `8080`. Para acompanhar a inicialização, use `docker compose logs -f backend`.

O [Compose](docker-compose.yml) inclui integrações opcionais. Configure apenas as que for utilizar. Para testar o painel isoladamente, prefira o fluxo com dados simulados acima.

## Testes

- Em `backend`, com JDK 21 e Maven, rode `mvn test`. A [suíte Java](backend/src/test/java/com/lifeos/modules) inclui anexos de notas, notificações, leitura e sincronização de mídia.
- Em `frontend`, depois do build, rode `npm run test:ui`. Os [testes de navegador](frontend/tests) cobrem, entre outros casos, troca de conta, falha de rede durante uma edição e navegação em telas pequenas.
