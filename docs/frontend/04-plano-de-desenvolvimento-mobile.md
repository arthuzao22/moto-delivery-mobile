# 04 — Plano de desenvolvimento do app do motoboy

Feito a partir do contrato `moto-delivery-api/contrato/openapi.json` (commit `95d5cfa`, 10/11/2026). Na origem, o app consumia as 25 rotas `/app/*` e mais 4 de autenticação, e o repositório estava vazio. Em 08/12/2026 o contrato tem 33 caminhos `/app/*`, e o app usa 27 deles mais 5 de `/auth` (ver §1).

Os documentos 01 a 03 desta pasta dizem **como** o app se parece e se comporta: identidade, tela guiada pelo estado, toque de 56 px, deslizar para confirmar. Este diz **em que ordem** construir e **quais rotas** cada parte usa.

---

## 1. O que o contrato entrega ao app

| Momento do motoboy | Rotas |
| --- | --- |
| Entrar e manter a sessão | `POST /auth/app/login` (JWT de 15 min + refresh de 30 dias), `POST /auth/app/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Avisos | `POST /app/dispositivo` (token de push a cada abertura) |
| Tela inicial | `GET /app/inicio` → `turno`, `ofertas`, `rotaAtiva` (com paradas, cliente e destino), `caixa` |
| Turno | `POST /app/turnos/abrir`, `/app/turnos/fechar` (recusado com rota em andamento), `POST /app/disponibilidade` (disponível ↔ pausa) |
| GPS | `POST /app/localizacao` (lote de até 100 pontos, só com turno aberto, precisão pior que 100 m é descartada) |
| Oferta | `GET /app/ofertas`, `POST /app/ofertas/{id}/visualizar`, `/aceitar` (perdeu a disputa: `409 oferta_indisponivel`), `/recusar` |
| Coleta | `POST /app/rotas/{id}/cheguei-coleta`, `/coletar` (coleta parcial: o que não veio volta para a fila), `/ordem` |
| Parada | `POST /app/entregas/{id}/iniciar`, `/cheguei` (longe: `422 longe_do_destino`), `/contato`, `/recebimentos` (até 4 partes), `/recebimentos/corrigir`, `/entregar` |
| Problemas na porta | `/ausente`, `/recusada-pelo-cliente`, `/devolver` (código de 6 dígitos; errado: `422 codigo_devolucao_invalido`), `POST /app/ocorrencias` |
| Dinheiro | `GET /app/caixa`, `GET /app/extrato` (até 62 dias, com memória de cálculo), `GET /app/fechamentos` |
| Senha | `POST /auth/senha/esqueci` ("Esqueci minha senha" no login) |
| Sair | `POST /app/dispositivo/desativar` antes do `/auth/logout` |
| Histórico | `GET /app/entregas` (aba Entregas, até 31 dias) |
| Perfil | `GET /app/vinculos` (restaurantes que veem a localização) |

No contrato, mas sem uso no app: `GET /app/ofertas` (a oferta vem do `/app/inicio`), `/app/rotas/{id}/ordem`, `/app/arquivos/*` e `/app/entregas/{id}/comprovantes`.

**O contrato já está pronto para trabalhar sem sinal.** Todas as ações de turno, coleta, parada e oferta exigem `Idempotency-Key`. As de turno, coleta e parada também aceitam `eventoEm`, com a hora real do toque. As de parada aceitam ainda a `posicao`. A exceção é a oferta: aceitar e recusar precisam de conexão, porque a disputa é decidida na hora.

---

## 2. Regras de integração (valem para todas as fases)

1. **Tipos gerados.** `npm run gerar:api` roda `scripts/gerar-api.mjs`: lê `../moto-delivery-api/contrato/openapi.json`, move os `$defs` locais para `components.schemas` e grava `src/api/schema.d.ts` com o `openapi-typescript`. O arquivo vai versionado e o CI não o regenera, porque o contrato fica no repositório da API: depois de `npm run openapi` na API, rode `npm run gerar:api` aqui e commite o resultado.
2. **Cliente único** (`src/api/cliente.ts`) com `openapi-fetch`:
   - `baseUrl` vem de `EXPO_PUBLIC_API_URL`, com `/api/v1` no fim;
   - middleware que coloca `Authorization: Bearer <access>`;
   - middleware de erro pelo `codigo`, com um mapa de textos curtos para quem está na moto.
3. **Refresh numa fila só.** O refresh é rotativo, e reusar um refresh antigo **revoga a família inteira**: o motoboy cai para o login.
   - Por isso existe uma única promessa de refresh em andamento (`renovador.ts`).
   - Toda resposta 401 espera essa promessa e repete a chamada uma vez.
   - Dois refresh em paralelo nunca acontecem.
   - Se a sessão cai sozinha, a fila de ações e os pontos de GPS ficam guardados com o id do motoboy e só voltam a sair quando o mesmo motoboy entra de novo.
4. **Tokens no `expo-secure-store`**, nunca no AsyncStorage. O `dispositivoId` é gerado uma vez e guardado junto.
5. **`/app/inicio` é a fonte da tela inicial.** O estado do app sai dele (sem turno, disponível, com oferta, coletando, em parada). Nenhuma tela guarda um estado próprio que contradiga a API.
6. **Tempo real só invalida.** O Socket.IO conecta com `auth: { token }`, e o servidor põe o motoboy na sala dele.
   - `oferta.nova`, `oferta.expirada`, `oferta.retirada`, `rota.atualizada`, `rota.transferida` e `entrega.atualizada` fazem o app buscar `/app/inicio` de novo.
   - O socket só fala com o app aberto. Com o app em segundo plano, quem acorda o motoboy é o push: `oferta.nova` (canal `ofertas`), `rota.transferida`, `rota.gps_parado` ("Seu GPS parou") e as decisões de `entrega.atualizada` que pedem ação (canal `avisos`).
7. **Botões pelo `acoesPermitidas`.** A barra de ações de cada parada mostra só o que a API permite. Por exemplo, "Entregar" não aparece antes do "Cheguei".
8. **Dinheiro é texto.** `valor`, `trocoDado` e totais são strings decimais. O teclado de valor monta a string; o app não soma com `number`.
9. **Navegação externa sem custo.** Waze, Google Maps e, no iPhone, Apple Maps abrem pela coordenada da parada (`coordenadaColeta`/`coordenadaDestino`) quando a API a tem, e pelo endereço em texto quando não tem (`src/lib/navegacao.ts`).
10. **Ponte do `decode-uri-component` (27/11/2026, removida em 07/12/2026).** O `expo-router` 57 puxava o `query-string` 7 com o `decode-uri-component` 0.2.2 vulnerável (GHSA-vcc3-ghjq-m6fr, GHSA-qr28-fpjm-wq7f); a ponte em `vendor/` religava a 0.5.1. Na subida para o SDK 58 o `expo-router` deixou de usar o `query-string` (`npm ls query-string` vazio), e a ponte, o `overrides` e o teste saíram.
11. **Toda chamada tem prazo** (20 s, `src/api/prazo-do-fetch.ts`): o fetch do React Native não tem timeout próprio. **Prazos da API** (oferta) são comparados com `agoraNoServidor()`, nunca com `Date.now()`.

---

## 3. Fases

Durações para um desenvolvedor só, em dias úteis. Cada fase é testada num celular Android real (a maioria dos motoboys usa Android) com o build de desenvolvimento do Expo.

### M0 — Fundação (3 dias)

- Expo (SDK atual) com Expo Router, TypeScript estrito e ESLint com as regras de código limpo da API.
- NativeWind v4 + React Native Reusables com os tokens do documento 01. Os 3 arquivos-base do documento 03: `global.css`, `tailwind.config.js`, `app/_layout.tsx`.
- TanStack Query, `openapi-fetch`, `socket.io-client`, `expo-secure-store`.
- `gerar:api`, `cliente.ts`, mapa de erros.
- EAS com os perfis `development`, `preview` (APK para os motoboys de teste) e `production`.

**Pronto quando:** o build de desenvolvimento abre no celular, mostra a casca nos dois temas e consulta `GET /saude` na API da sua máquina pela rede local.

### M1 — Acesso (3 dias)

- Tela de entrar (e-mail e senha). O motoboy recebeu o convite por e-mail e criou a senha na página pública do painel (fase W1 do web).
- Tokens no secure store, renovador único, saída (`POST /app/dispositivo/desativar` com o token do Expo e depois `/auth/logout`).
- `GET /auth/me` para nome e organização.
- Pedido de permissão de notificação e `POST /app/dispositivo` com o token Expo, a cada abertura.

**Pronto quando:** um motoboy do seed entra, fecha o app, volta 20 minutos depois sem precisar entrar de novo e recebe um push de teste.

### M2 — Turno, disponibilidade e GPS (5 dias)

- Tela inicial lendo `/app/inicio`, com os estados "sem turno" e "disponível / em pausa".
- Abrir turno, alternar disponibilidade e fechar turno. A recusa com rota em andamento é explicada na tela.
- **GPS:**
  - `expo-location` com tarefa em segundo plano (`expo-task-manager`) só enquanto o turno estiver aberto, e notificação fixa "Turno aberto";
  - os pontos ficam numa fila local e vão em lotes de até 100 para `/app/localizacao`;
  - `422 turno_fechado` para o envio e limpa a fila.
- Pedido de permissão de localização em duas etapas: primeiro "durante o uso", depois "o tempo todo", com tela explicando por quê.
- Socket conectado com o turno aberto.

**Pronto quando:** com o turno aberto e a tela apagada por 30 minutos, a posição do motoboy anda no mapa do painel (`motoboy.posicao`), e a bateria gasta fica anotada para a M8.

### M3 — Oferta (4 dias)

- **Chegada:** push `oferta.nova` ou evento no socket. Tocar no push abre direto a oferta.
- **Tela da oferta:**
  - cheia, com contagem regressiva até `expiraEm`, local de coleta e bairros das paradas;
  - `visualizar` ao abrir;
  - "Aceitar" com um toque e "Recusar" com motivo opcional;
  - vibração e som (documento 01).
- **Respostas:** `409 oferta_indisponivel` vira "Outro motoboy aceitou antes". A expiração fecha a tela sozinha.

**Pronto quando:** o restaurante distribui pelo painel (W3), o celular toca em segundo plano, o motoboy aceita e a rota aparece no início.

### M4 — Coleta e paradas (6 dias)

| Passo na tela | Rota |
| --- | --- |
| Cheguei no restaurante | `POST /app/rotas/{id}/cheguei-coleta` (com posição) |
| Conferir os pedidos e coletar (desmarcar o que não veio) | `POST /app/rotas/{id}/coletar` |
| Reordenar as paradas (arrastar) | `POST /app/rotas/{id}/ordem` (manda todas as pendentes) |
| Iniciar a próxima parada + abrir Waze ou Maps | `POST /app/entregas/{id}/iniciar` |
| Cheguei no cliente | `POST /app/entregas/{id}/cheguei`; `422 longe_do_destino` mostra a distância e pede para chegar mais perto |
| Ligar ou chamar no WhatsApp | Abre o discador ou o WhatsApp e registra `POST /app/entregas/{id}/contato` |
| Receber (dinheiro, cartão, Pix, misto em até 4 partes, troco) | `POST /app/entregas/{id}/recebimentos`; valor diferente do previsto avisa que vai para a central como divergência |
| Entregar (deslizar para confirmar; nome de quem recebeu) | `POST /app/entregas/{id}/entregar`; a última parada fecha a rota e volta para "disponível" |
| Avisar a central (pane, trânsito, atraso no restaurante) | `POST /app/ocorrencias` |

**Pronto quando:** uma rota com 3 paradas vai do aceite ao fim no celular, com pagamento misto numa delas, e o painel acompanha cada passo em tempo real.

### M5 — Cliente ausente, recusa e devolução (4 dias)

- **Cliente ausente:** `POST /app/entregas/{id}/ausente` abre a espera com o tempo da parceria. A tela mostra o tempo, o botão de contato e o aviso "a central ou o restaurante vai decidir".
- **Decisão chega por `entrega.atualizada`:**

  | Decisão | O app mostra |
  | --- | --- |
  | Aguardar mais | O tempo estende |
  | Novo destino | Novo endereço, e a navegação abre de novo |
  | Autorizar retorno | Volta para o restaurante |

- **Recusa pelo cliente:** `POST /app/entregas/{id}/recusada-pelo-cliente` volta ao restaurante e abre uma ocorrência.
- **Devolução no restaurante:** teclado numérico de 6 dígitos para o código que o restaurante dita (`POST /app/entregas/{id}/devolver`). O código errado avisa sem perder o que foi digitado.

**Pronto quando:** os três desfechos da ausência funcionam com o app aberto, e a devolução por código fecha a rota.

### M6 — Sem sinal (5 dias)

- **Fila persistente de ações** (`expo-sqlite`, `src/fila/armazem-da-fila.ts`):
  - cada toque grava `{ rota, corpo, Idempotency-Key, eventoEm, posicao }` na hora;
  - a tela avança na mesma hora, de forma otimista;
  - o selo `sync-badge` mostra "2 ações aguardando sinal".
- **Reenvio** em ordem, quando a conexão volta (`@react-native-community/netinfo`). A mesma chave nunca gera ação dupla, porque a API guarda a idempotência por 48 h. Em `409 requisicao_em_andamento` a ação fica na fila e repete com a mesma chave por até 3 min; depois disso vira conflito, para não travar a fila.
- **Conflito ao reenviar** (409 ou 422): para a fila daquela rota, busca `/app/inicio` de novo e mostra o que aconteceu (exemplo: "A central cancelou esta entrega enquanto você estava sem sinal").
- **O que não entra na fila:** aceitar e recusar oferta. Sem sinal, o botão fica desabilitado com o aviso "precisa de internet".

**Pronto quando:** em modo avião, o motoboy faz "cheguei", recebimento e "entregar" de uma parada. Ao religar, as três ações chegam com a hora certa no histórico do painel.

### M7 — Dinheiro do motoboy (3 dias)

- **Caixa do turno:** `GET /app/caixa`, com dinheiro em mãos por restaurante, recebimentos e acertos. É o que ele leva na conferência.
- **Extrato:** `GET /app/extrato`, com total por dia e toque no dia para ver a memória de cálculo de cada entrega ("R$ 5,00 por entrega + R$ 1,20 por km").
- **Fechamentos:** `GET /app/fechamentos`, com status de aberto, aprovado e pago.
- **Entregas:** aba própria com `GET /app/entregas`: entregas terminadas no período, com situação, horário e ganho de cada uma.

**Pronto quando:** o valor do extrato de um dia do seed bate com o fechamento gerado no painel (W5).

### M8 — Campo (4 dias)

- APK `preview` instalado nos 2 motoboys da primeira semana do piloto.
- Sentry do React Native sem dados de cliente.
- Medição de bateria num turno inteiro. Se passar de cerca de 25%, ajustar o intervalo e a precisão do GPS.
- Teste debaixo de sol (contraste) e de luva (toque).
- Lista de problemas do campo vira a fila de correções da semana 2 do piloto.

**Situação em 02/12/2026:**
- **Feito e publicado:**
  - APK `preview` com atualização pelo ar;
  - localização obrigatória (`eda0ff1`);
  - fila de GPS com prazo por lote (`848e439`);
  - GPS com a tela apagada (`336e0cb`);
  - oferta e parada buscadas de novo antes de dizer "não encontrada" (`967e108`).
- **Publicado pelo ar em 02/12 (canal `preview`, Android):** "Restaurantes que veem sua localização" no Perfil (`071171b`).
- **Commitado em 03/12 (`6d6ac30`, sem push):** religar o GPS quando chega o push "Seu GPS parou" (`src/gps/*`, `src/notificacoes/aviso-de-gps.ts`). Falta testar no aparelho.
- **Falta:**
  - push no Android: projeto no Firebase, `google-services.json` e chave do FCM no EAS, depois APK novo;
  - Sentry do React Native;
  - medição de bateria em um turno inteiro;
  - teste debaixo de sol e de luva.

**Correções de 03/12/2026 (análise de bugs do app, revisadas em duas rodadas):**

| Bug | O que acontecia no celular | Correção |
| --- | --- | --- |
| Sem prazo de rede | "Enviando…", "Aceitando…" e "Carregando…" infinitos com sinal fraco; a fila travava | Toda chamada à API tem prazo de 20 s (`src/api/prazo-do-fetch.ts`), inclusive a renovação do login; estourou, vale como sem conexão |
| GPS desligava sozinho | O primeiro ponto (posição guardada de antes da abertura) levava 422 e o app parava o GPS pelo resto do turno | A primeira entrega depois de ligar descarta posições antigas; o GPS só para por 422 se `GET /app/inicio` confirmar o turno fechado (`src/gps/rastreamento.ts`) |
| Logout forçado apagava a fila | Pagamento, entrega e pontos registrados sem sinal sumiam | Sessão que cai sozinha guarda a fila e o dono; o mesmo motoboy, ao entrar, reenvia; outro motoboy descarta antes de o login ser gravado (`src/sessao/provedor-de-sessao.tsx`) |
| Tela voltava um passo | Ao voltar o sinal, o Início desfazia o avanço e o motoboy tocava de novo | O Início manda a fila antes de ler a API (até 8 s) |
| Fila parada | Com 5xx, 429 ou deploy, a ação ficava pendente até mudar a rede | Nova tentativa em 5 s, 15 s, 30 s e a cada 1 min, e ao voltar para o app; sem login, para |
| 408 e 426 apagavam ações | Prazo de proxy ou app desatualizado descartavam pagamento e entrega | Os dois são "tentar depois" |
| Contato derrubava a rota | Contato recusado offline descartava o pagamento e a entrega seguintes | Contato tem grupo próprio na fila; o aviso de conflito lista todas as ações descartadas |
| Tempo real morria | Socket recusado com token vencido e sem sinal não voltava | Religa a cada 15 s enquanto o efeito estiver ativo |
| Oferta "encerrada" à toa | Falha de rede ao aceitar mostrava "Oferta encerrada" | Só a recusa da API (4xx, exceto 401/408/426/429) encerra; nas outras, "a oferta ainda vale: tente de novo", com a mesma `Idempotency-Key` |
| Relógio do celular | Com o relógio adiantado, a oferta abria expirada | Diferença para o servidor pelo header `Date` (`src/api/relogio-do-servidor.ts`); a contagem usa a hora do servidor |
| Bloqueio apagava o formulário | Desligar a localização na barra rápida desmontava o pagamento digitado | O bloqueio virou a tela `src/app/(app)/localizacao.tsx`, empilhada por cima de tudo (inclusive modais do iPhone); cada cópia sai sozinha quando libera |
| Valor com ponto | "32.50" era recusado em teclados sem vírgula | Vírgula ou ponto como separador decimal; "1.234" continua recusado |

**Feito em 04/12/2026 (decisões de 03/12, sem commit até o pedido):**
- **Abas livres:** o Início mostra o resumo da rota e a parada abre em detalhe (`src/app/(app)/entrega/[id]/index.tsx`); oferta nova só depois de terminar a rota. Vai pelo ar na versão 1.0.0.
- **Sair da conta** (`src/lib/pode-sair.ts`): impedido com o turno aberto ("Encerre o turno antes de sair") e sem rede para conferir o turno; liberado quando a API recusa a sessão (401/403), para ninguém ficar preso numa conta inválida.
- **Confirmação no painel** (Especificação da API, §4.2.1): a ação de campo da fila que recebe `409 entrega_confirmada_no_painel` sai da fila sem alarme, junto com as outras ações daquela entrega; os registros de pagamento (`/recebimentos` e `/recebimentos/corrigir`) seguem e ficam como evidência. Com `divergente: true`, o aviso diz que a central vai conferir.
- **Mapa do Início** com MapLibre (`@maplibre/maplibre-react-native` 11.5.2, versão fixa) e estilos do OpenFreeMap, sem chave. É código nativo: a versão sobe para 1.1.0 e exige build nova (o `runtimeVersion` segue a versão, então o OTA do 1.0.0 não leva o mapa). Privacidade: o OpenFreeMap recebe o IP e a área vista do mapa, nunca a posição do motoboy.

Pendente dessas correções: teste no aparelho; tolerância na API para o refresh recém-trocado (a causa do logout forçado, exige revisão de segurança); tela "Atualize o app" no 426; confirmar que `POST /app/ofertas/{id}/aceitar` repete o 200 para a mesma chave. O checklist de trabalho fica em `C:\ProjetoMoto\PLANO-CORRECOES-APP.md`.

**Situação em 08/12/2026 (app 1.2.0, tudo na `main` com push):**
- **M0 a M7 com código na `main`.** Ficaram de fora: reordenar as paradas (`/app/rotas/{id}/ordem`), comprovante com foto (`/app/arquivos/*` e `/comprovantes`; a parada mostra "fale com a central") e a tela do `426`.
- **Expo SDK 58** (`expo` ~58.1.1, React Native 0.88.1, React 19.3) e suporte ao Expo Go para mexer na interface (`81369ad`). No Expo Go não há GPS em segundo plano, push nem mapa.
- **Versão 1.2.0** (`3d45d21`): o SDK 58 muda o código nativo e exige build nova; o `runtimeVersion` segue a versão, e o OTA feito para a 1.1.0 não chega a ela.
- **F4 do iFood** (`c258c4b`): selo "iFood #1234" no resumo da rota e na parada, e localizador do pedido no cartão de contato até a parada terminar.
- **Pendências das lojas** (`4028f70`): localização obrigatória só com turno aberto, divulgação antes do pedido, "Esqueci minha senha", links de privacidade e termos, "Excluir minha conta" no Perfil, time-sensitive e Privacy Manifest no iOS, ícone provisório e o componente `Aviso` (`src/components/ui/aviso.tsx`). O que falta está em `docs/lojas/README.md`.

---

## 4. Ordem para o piloto (junto com o painel web)

| Semana | Mobile | Web | Marco |
| --- | --- | --- | --- |
| 1 | M0, M1 | W0, W1 | Login nas duas pontas |
| 2 | M2 | W2 | Turno e GPS no celular; motoboys reais cadastrados |
| 3 | M3 | W3 | Restaurante distribui e o motoboy aceita no app |
| 4 | M4, M5 | W4 (começo) | **Entrega de ponta a ponta**, com ausente e devolução |
| 5 | M6 | W4 (fim), W5 (caixa) | Operação sem sinal; dinheiro conferido no fim do turno |
| 6 | M7 | W5 (fechamento e fatura) | Extrato no app; financeiro fecha a semana |
| 7 | M8 | W6, W7 | **Piloto com 2 motoboys** |

---

## 5. O que falta no contrato (pedir à API)

| Lacuna | Efeito no app | Pedido | Bloqueia? |
| --- | --- | --- | --- |
| A oferta não traz o ganho (o `kmEstimado` já vem desde 18/11/2026) | A tela de oferta mostra paradas, bairros e km, sem "quanto vou ganhar" | Incluir `ganhoEstimado` em `/app/ofertas` e `/app/inicio` | Não. Contorno em uso |
| ~~Push só para `oferta.nova` e `rota.transferida`~~ | Resolvida: push também para `entrega.atualizada` quando o motoboy precisa agir e para `rota.gps_parado` (documento 05 §2) | — | — |
| `arquivos` e `/comprovantes` já existem na API, mas o app ainda não envia foto | Entrega que exige comprovante fica com o aviso "fale com a central"; sem "autorizar terceiro" (exige foto) | Implementar no app | Não, se a política de comprovante das parcerias ficar desligada no piloto |
| Schemas sem nome no OpenAPI | Tipos como `Parada` e `Oferta` são extraídos à mão | Schemas com nome (`.meta({ id })`) | Não. Contorno: tipos derivados de `paths` em `src/api/turno.ts` e `src/api/rota.ts` |
| ~~Coordenada do destino depende de geocodificação~~ | Resolvida: a parada traz `coordenadaColeta` e `coordenadaDestino` | — | — |

---

## 6. Decisões em aberto

1. ~~Fila offline~~ **Decidido:** `expo-sqlite` (`src/fila/armazem-da-fila.ts`), porque a fila precisa de ordem e de reenvio parcial; MMKV não foi usado.
2. **iPhone no piloto?** Se algum dos 10 motoboys usar iPhone, o build de teste precisa de conta Apple Developer (US$ 99/ano) e TestFlight. Só Android dispensa isso no começo.
3. **GPS em segundo plano:** o Google Play pede justificativa para localização "o tempo todo". Para o piloto com APK direto isso não se aplica, mas para publicar na loja é preciso preparar o vídeo e o texto.

---

## 7. Definição de pronto (cada tela)

- [ ] Tipos só do `schema.d.ts`; nenhum `as` para forçar tipo da API
- [ ] Ações só pelo `acoesPermitidas`; tudo que não tem volta é deslizar para confirmar
- [ ] Toda ação de rota ou parada passa pela fila, com `Idempotency-Key` e `eventoEm`
- [ ] Erro mostrado pelo `codigo` em texto curto, legível de capacete
- [ ] Alvos de 56 px na barra de ação, contraste conferido no sol
- [ ] Funciona em modo avião (ou mostra claramente que precisa de internet)
- [ ] Testado em Android real; lint e typecheck sem `eslint-disable`
