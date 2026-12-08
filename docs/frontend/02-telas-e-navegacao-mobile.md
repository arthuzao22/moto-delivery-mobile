# 02 — Telas, navegação e componentes (app do motoboy)

> Depende de: `01-identidade-visual-mobile.md`. Rotas da API: `/api/v1/app/*` (Documentação Técnica do backend, seção 7.6).
> Proposta mobile: **o app é guiado pelo estado do motoboy**, não por menus. A tela inicial muda sozinha conforme o momento (offline → disponível → oferta → coleta → parada → fim). O motoboy quase nunca precisa navegar.

---

## 1. Navegação (Expo Router)

```
src/app/
├── _layout.tsx                 providers; Stack.Protected: login sem sessão, (app) com sessão
├── login.tsx                   entrar, "Esqueci minha senha", links de privacidade e termos
└── (app)/
    ├── _layout.tsx             Stack (sem Tabs do Expo Router); socket, GPS, push e fila ligados aqui
    ├── index.tsx               Início — tela guiada pelo estado (ver §2); encerrar o turno é deslizar aqui
    ├── entregas.tsx            Entregas terminadas no período (GET /app/entregas)
    ├── caixa.tsx               Dinheiro em mãos e recebimentos do turno
    ├── extrato.tsx             Ganhos com memória de cálculo + fechamentos
    ├── perfil.tsx              Conta, restaurantes, aparência, privacidade e ajuda, diagnóstico, sair
    ├── entrega/[id]/index.tsx  parada em detalhe (empilhada, com voltar)
    ├── entrega/[id]/pagamento.tsx  modal
    ├── entrega/[id]/recusa.tsx     modal
    ├── entrega/[id]/devolucao.tsx  modal (código de 6 dígitos)
    ├── ocorrencia.tsx          modal (avisar a central)
    ├── oferta/[id].tsx         fullScreenModal, sem gesto de voltar
    └── localizacao.tsx         bloqueio por cima de tudo (turno aberto sem localização)
```

A barra de abas é própria (`src/components/app/barra-de-abas.tsx`), montada em cada tela de aba.

| Tab | Ícone Lucide | Conteúdo |
| --- | --- | --- |
| Início | `home` | O que fazer agora |
| Entregas | `package-check` | Entregas terminadas no período, com situação, horário e ganho (`GET /app/entregas`) |
| Caixa | `wallet` | Dinheiro dos clientes que está com ele |
| Extrato | `receipt` | Quanto ganhou e por quê |
| Perfil | `user` | Conta (e-mail, empresa), restaurantes que veem a localização (`GET /app/vinculos`), aparência, privacidade e ajuda (inclui excluir a conta), diagnóstico (versão e servidor), sair |

**Durante uma rota**, a tab bar continua visível e as abas ficam livres (desde 04/12/2026): o Início mostra o resumo da rota (próximo passo e paradas) e o mapa, e a parada abre em detalhe (`entrega/[id]`), de onde o motoboy sai quando quiser. Oferta nova só chega depois de terminar a rota. Notificações levam direto à tela certa (deep link `motodelivery://oferta/:id`).

---

## 2. A tela Início em cada estado

O estado vem de `GET /app/inicio` (turno, oferta aberta, rota ativa, caixa) e da ação permitida (`acoesPermitidas`).

**Mapa do Início** (04/12/2026, app 1.1.0): com o turno aberto, `@maplibre/maplibre-react-native` mostra a posição do celular e os pontos da rota (restaurante e clientes). A posição do mapa é só local: não vai ao servidor e só é lida com o Início em foco e o app ativo (o GPS do turno é outro). Os estilos vêm do OpenFreeMap (`EXPO_PUBLIC_MAPA_ESTILO_URL` e `EXPO_PUBLIC_MAPA_ESTILO_ESCURO_URL` trocam o provedor; `src/lib/mapa.ts` só aceita `https` e recusa os tiles do OpenStreetMap). Sem GPS, o mapa enquadra só os lugares. No Expo Go (sem o módulo nativo), o Início mostra um aviso no lugar do mapa e, em rota, o próximo destino em texto.

| Estado | O que aparece | Ação dominante (barra inferior) |
| --- | --- | --- |
| **Offline** | Saudação, resumo do último turno | **Iniciar turno** |
| **Disponível, sem oferta** | Indicador calmo "Aguardando ofertas", entregas e dinheiro do turno | Pausar · deslizar para encerrar o turno |
| **Em pausa** | Indicador de pausa e o dia em números | **Voltar a receber ofertas** · deslizar para encerrar o turno |
| **Oferta** | Modal tela cheia (§3) | **Aceitar** · Recusar |
| **Indo ao restaurante** | Restaurante, endereço, **troco a levar** (se houver dinheiro na rota) | Abrir no Waze · **Cheguei no restaurante** |
| **Coleta** | Lista de pedidos com checkbox grande; desmarcar = pedido não pronto | **Sair para entrega** |
| **A caminho** | Barra de progresso das paradas, cliente, endereço completo, forma de pagamento | Abrir no Waze · **Cheguei** |
| **No cliente** | Pagamento esperado com troco calculado; atalhos Ligar / WhatsApp | Registrar pagamento → Foto (se exigida) → **Deslizar para concluir** |
| **Cliente ausente** | Cronômetro, "restaurante já foi avisado", tentativas de contato | Ligar · WhatsApp · (concluir se o cliente aparecer) |
| **Aguardando decisão** | Mensagem clara: "Aguarde a decisão do restaurante" | Ligar para a central |
| **Retornando** | Endereço do restaurante, pedido a devolver | Abrir no Waze · **Digitar o código de devolução** que o restaurante passa (6 dígitos) |
| **Rota finalizada** | Volta direto ao "Disponível"; o ganho aparece nas abas Entregas e Extrato | — |

### Regras de interação
- **Uma** ação primária laranja por estado, sempre na barra inferior fixa (safe area).
- **Deslizar para confirmar** (`SlideToConfirm`) em: Concluir entrega, Cliente ausente, Encerrar turno. Evita toque acidental com a moto em movimento.
- Bloqueios da API (guards) aparecem **antes** do gesto: o botão de concluir fica desabilitado com o motivo visível ("Registre o pagamento primeiro"), em vez de deixar tentar e falhar.
- Ações enviadas sem sinal ficam com ícone `clock` e o texto "Aguardando sinal"; o fluxo continua normalmente.

---

## 3. Oferta (a tela mais importante do app)

```
┌──────────────────────────────┐
│ NOVA ROTA · R-0013           │  eyebrow
│ 3 paradas                    │  32pt
│ 6,7 km no total              │
│ ████████████░░░░  22s        │  barra de tempo (linear)
├──────────────────────────────┤
│ Coleta   Hamburgueria Central│
│ 1  Centro        Dinheiro    │
│ 2  São Mateus    Cartão      │
│ 3  São Mateus    Pago online │
│                              │
│ [        Aceitar rota       ]│  56px, laranja
│ [          Recusar          ]│  48px, outline
└──────────────────────────────┘
```

- Chega por **push de alta prioridade com som** (canal Android dedicado) e abre por cima de qualquer tela.
- Mostra **paradas, bairros e km** (`kmEstimado`) antes de aceitar; o ganho estimado espera a API (documento 04 §5).
- Aceitar = **1 toque** (velocidade). Recusar pede motivo opcional depois, sem travar.
- Se outro motoboy aceitar primeiro (modo broadcast), a tela fecha com a mensagem "Esta rota já foi aceita" (resposta `409 oferta_indisponivel`).
- Tela mantida acesa (`expo-keep-awake`) enquanto a oferta estiver aberta.

---

## 4. Componentes

Base: **React Native Reusables** (copiados para `components/ui/`, personalizados uma vez com os tokens). Componentes específicos do app em `components/app/`.

> **Em 08/12/2026:** existem em `src/components/ui/` `aviso`, `badge`, `button`, `card`, `checkbox`, `input`, `skeleton` e `text`, com variantes em português (botão: `primario`, `secundario`, `contorno`, `fantasma`, `destrutivo`; selo: `neutro`, `contorno`, `atencao`, `apagado`, `destrutivo`). Os do app têm nomes em português: `barra-de-acao` (ActionBar), `deslizar-para-confirmar` (SlideToConfirm), `rota/parada-da-vez` (StopCard), `rota/progresso-das-paradas` (StopProgress), `aviso-de-sinal` (SyncBadge), `barra-de-abas` (TabBar), `rota/botoes-de-navegacao` (NavButtons); a oferta é a tela `oferta/[id]`. `Switch`, `Separator`, `Progress`, `Avatar` e `AlertDialog` não foram criados.

| Componente | Origem | Especificação Zanart |
| --- | --- | --- |
| `Button` | RN Reusables | `default` laranja/texto preto 56px · `secondary` 48px · `outline` · `ghost` · `destructive`. Sempre largura total na barra inferior |
| `Text` | RN Reusables | Variantes da escala do `01` §3 (`valor`, `titulo`, `corpo`, `secundario`, `eyebrow`, `mono`) |
| `Card` | RN Reusables | `rounded-2xl p-4 border`, sem sombra |
| `Badge` | RN Reusables | `neutral` · `attention` (laranja) · `muted` · `destructive` |
| `Checkbox` | RN Reusables | 28px, área de toque 48px (linha inteira clicável) |
| `Switch`, `Separator`, `Skeleton`, `Progress`, `Avatar`, `AlertDialog` | RN Reusables | Padrão com tokens |
| Pagamento, recusa, devolução e ocorrência | telas `presentation: 'modal'` do Expo Router | Sem `@gorhom/bottom-sheet`. Preferido a `Select`/dropdown no celular |
| `ActionBar` | próprio | Barra inferior fixa com safe area, fundo `background` + borda superior |
| `SlideToConfirm` | próprio (Reanimated + Gesture Handler) | Trilho 56px, polegar laranja, texto "Deslize para concluir" |
| `OfferSheet` | próprio | Tela da oferta (§3) |
| `StopCard` | próprio | Parada atual: cliente, endereço, pagamento, comprovante exigido |
| `StopProgress` | próprio | Barras por parada (feita / atual / pendente) |
| `MoneyLine` | próprio | Linha rótulo + valor `tabular-nums` |
| `SyncBadge` | próprio | "Aguardando sinal (2)" quando há ações na fila offline |
| `TabBar` | próprio sobre Tabs do Expo Router | Fundo `chrome` + borda `chrome-border`; ativo laranja, `strokeWidth 2.5` |
| `NavButtons` | próprio | Abrir no Waze / Google Maps por **coordenadas** (`destino_lat/lng` da API) com fallback por texto |

**Não usar no app**: tabelas, dropdown/`Select` com lista longa, tooltip (não existe hover), menus de contexto.

---

## 5. Estados de sistema

| Situação | Tratamento |
| --- | --- |
| Sem conexão | Faixa discreta no topo "Sem sinal — suas ações serão enviadas quando voltar". Nada bloqueia |
| Carregando a tela inicial | `Skeleton` no formato do card do estado |
| Erro da API | Mensagem em linguagem simples + "Tentar de novo"; Perfil → Diagnóstico mostra a versão do app e o servidor |
| App desatualizado (`426`) | Hoje só a mensagem "Atualize o app para continuar." no erro; a tela com botão para a loja está pendente (documento 04) |
| Localização negada | Tela explicando por que precisa ("para a central ver onde você está durante a entrega") + botão para Ajustes |
| Economia de bateria ligada (Android) | Impede abrir o turno e avisa no Início com o turno aberto, com botão "Abrir economia de bateria" (o nível da carga só vai nos pontos de GPS) |

---

## 6. Permissões (onboarding)

Sem telas de onboarding; cada permissão é pedida no momento em que faz sentido, com o motivo antes do pedido do sistema:
1. **Notificações** — cartão "Notificações" no Início, com "Permitir notificações".
2. **Localização** — ao tocar em "Iniciar turno" sem permissão, a divulgação (`aviso-de-localizacao.tsx`) vem antes do pedido do sistema; só é obrigatória com o turno aberto.
3. **Câmera** — não é pedida: o comprovante com foto ainda não existe no app.

---

## 7. Acessibilidade

- `accessibilityLabel` em todo botão com ícone; `accessibilityRole` correto.
- Leitores de tela anunciam a oferta ("Nova rota, 25 reais, 3 paradas, 22 segundos para responder").
- Fonte ampliada até 130% sem cortar endereço nem valores.
- Nunca informação só por cor: estado sempre com texto.

---

## 8. Linguagem

- Imperativo curto nos botões: "Cheguei", "Sair para entrega", "Registrar pagamento".
- Valores sempre com a explicação: "R$ 7,00 · valor por entrega", "R$ 3,39 · 2,8 km × R$ 1,20".
- Nada de jargão interno (`no_local_entrega`, `rota.atualizada`) na tela.
