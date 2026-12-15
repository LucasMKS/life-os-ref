# LifeOS ref · Verificação da interface

Em 15/12/2026, a versão de produção foi testada localmente com conta fictícia, APIs simuladas e imagens externas bloqueadas. A rota inicial é `/`.

## Resultados do painel

| Medida | Antes | 390 px | 1.440 px |
| --- | ---: | ---: | ---: |
| JavaScript antes de rolar | 869.445 B | 460.993 B | 492.841 B |
| Estimativa com gzip | 270.902 B | 151.806 B | 163.893 B |
| Chamadas de API | 14 | 6 | 9 |

A medição soma uma vez cada arquivo JS que o navegador solicitou antes da rolagem. O gzip é calculado por arquivo, sem CSS, imagens ou respostas da API. O volume transferido em produção depende da configuração do servidor e do cache.

O teste do painel a 390 × 844 px exige menos de 550.000 B de JavaScript, menos de 175.000 B com gzip e até seis chamadas de API. Mapas, Markdown, sorteio de livros e cartões mais distantes são carregados conforme o uso.

## Rolagem e busca

Com CPU desacelerada em 4× no Chrome e tela simulada de 390 × 844 px, repeti o ensaio em três sessões novas. Simplifiquei as capas provisórias dos livros e a moldura das fotos da classificação de F1 para evitar recortes arredondados sobrepostos.

| Indicador | Rodada 1 | Rodada 2 | Rodada 3 |
| --- | ---: | ---: | ---: |
| Maior intervalo entre quadros na rolagem antes do ajuste | 368 ms | 229 ms | 722 ms |
| Maior intervalo depois | 42 ms | 49 ms | 49 ms |
| Percentil 95 depois | 28 ms | 21 ms | 28 ms |
| Maior tempo entre digitar e o quadro seguinte nas notas | 14 ms | 15 ms | 14 ms |
| Maior tempo entre digitar e o quadro seguinte na estante | 22 ms | 23 ms | 22 ms |

O navegador não reportou tarefas longas durante as três rodadas finais de interação. Em uma verificação separada, logo após abrir o navegador, houve um intervalo de 455 ms no primeiro movimento de rolagem em uma de três tentativas. A abertura ainda pode variar conforme a máquina.

O ensaio mede 119 intervalos ou mais durante a rolagem. Ao digitar, mede do evento de entrada ao próximo quadro seguido de um temporizador. Essa medida não representa o tempo total para terminar a filtragem nem o INP em produção. O teste também confirma se o último item da coleção aparece nos resultados.

## Testes

Passaram 56 verificações no Chrome, as mesmas 56 no Edge e oito testes Java no backend. A compilação com TypeScript e Vite passou. O Oxlint não registrou erros nem avisos. A verificação de layout percorre 16 telas e abas nas larguras de 320, 390, 640, 768, 1.024, 1.280 e 1.440 px. Inclui a orientação horizontal em 640 × 360. Também verifica navegação por teclado e toque, falha de rede durante uma edição, sessões expiradas, troca de conta e mudanças de horário.

As coleções de teste incluem 1.000 notas, 1.000 livros, 1.000 notificações e 300 séries. Os cálculos de mídia e leitura incluem cenários de 100 mil registros. Antes da correção, a mudança de horário em Lisboa reproduziu uma sequência de 126 temporizadores de 1 ms. Agora o painel aguarda a próxima hora local.

Chrome e Edge usam o mesmo motor. Não foram testados celulares físicos, Safari, Firefox, contas reais nem o banco de produção.

## Reprodução em PowerShell

Com dependências instaladas, Chrome e Edge disponíveis e a porta 4176 livre, execute em `frontend`. Os testes usam a pasta `dist`, então repita a compilação após editar o código.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run test:ui
npm.cmd run profile
npm.cmd run profile:interactions
$env:BROWSER_CHANNEL = 'msedge'
npm.cmd run test:ui
Remove-Item Env:BROWSER_CHANNEL
```

O perfil guarda capturas em `test-results/profile`. Em `backend`, use `mvn.cmd -o test` com o cache Maven já preenchido.

## Uso e publicação

- Em **Personalizar**, a ordem, a largura e a visibilidade dos cartões ficam salvas por conta neste navegador. **Ctrl + K** abre a busca global. Abaixo de 768 px, o menu passa para a barra inferior.
- Os lembretes de F1 criados pelo painel exigem confirmação. São agendados dez minutos antes da sessão no horário de Brasília, sem mensagem no Telegram.
- Na viagem, **Ver clima atual** envia o destino ao OpenStreetMap e as coordenadas ao [Open-Meteo](https://open-meteo.com/en/docs) para consultar temperatura, vento e umidade. A consulta é opcional e fica em cache por dez minutos.
- Publique o backend antes do frontend na mesma janela. O painel usa `GET /api/v1/notifications/unread-count`. As URLs públicas de anexos foram desativadas. Para abrir arquivos antigos, use a nota autenticada, que consulta `GET /api/v1/notes/{id}/attachment`. Não há migração de banco.
- O cache da interface é separado por conta. A integração com o login compartilhado ainda usa o cookie `auth_token` acessível pelo JavaScript. A mudança para `HttpOnly` depende de ajustes coordenados com o serviço de autenticação.
