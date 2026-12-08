# Publicação nas lojas: o que está pronto e o que falta

Levantamento de 07/12/2026 (commit `4028f70`, na `main` pelo merge `009066b`). Complementa o documento
[05](../frontend/05-analise-android-ios.md) §4.7 e §7.

## Feito no app

| Item | Onde |
| --- | --- |
| A localização só é obrigatória com o turno aberto. Antes, o app inteiro travava sem ela (risco de recusa na Apple 5.1.1 e no Google) | `src/app/(app)/_layout.tsx`, `src/gps/localizacao-obrigatoria.ts` |
| Divulgação antes do pedido de localização ("prominent disclosure" do Google), com o botão "Continuar" | `src/components/app/aviso-de-localizacao.tsx` (texto em `TEXTO_DA_DIVULGACAO`) |
| Links de política de privacidade e termos no login; privacidade, termos e suporte no Perfil | `src/lib/links.ts` |
| "Excluir minha conta" no Perfil, que abre a página de exclusão | `src/app/(app)/perfil.tsx` |
| "Esqueci minha senha" no login (`POST /auth/senha/esqueci`) | `src/app/login.tsx`, `src/api/senha.ts` |
| Autorização "time-sensitive" no iOS, sem a qual a oferta não fura o "Não perturbe" | `app.config.js` |
| Privacy Manifest com o uso do UserDefaults | `app.config.js` |
| Ícone e tela de abertura **provisórios** da marca. Antes eram os modelos padrão do Expo | `assets/*.png`, `src/components/app/marca/marca-zgo.tsx` |

As mudanças no `app.config.js` e nos ícones são nativas: só valem num **build novo**, não pelo ar.

## Falta (fora deste repositório)

| # | O quê | Quem / onde |
| --- | --- | --- |
| 1 | Publicar `/privacidade`, `/termos`, `/excluir-conta` e `/suporte` em `zgo.zanart.com.br` | Landing page (Cloudflare). Partida: [politica-de-privacidade.md](politica-de-privacidade.md) e [excluir-conta.md](excluir-conta.md) |
| 2 | Exclusão de conta na API: rota para o motoboy pedir e processo para apagar ou anonimizar | `moto-delivery-api` ([excluir-conta.md](excluir-conta.md)) |
| 3 | Organização de demonstração com ofertas simuladas para o revisor da Apple e do Google | `moto-delivery-api` (há o `npm run simular:motoboy` como base) |
| 4 | Push no Android: projeto Firebase, `google-services.json` em `android.googleServicesFile` e chave FCM v1 no EAS | Documento 04, "Falta" |
| 5 | Ícone final desenhado pela marca | Design. Trocar os PNGs de `assets/` e o `MarcaZgo` juntos |
| 6 | Revisão jurídica da política de privacidade e dos termos | Advogado |
| 7 | Contas: Apple Developer como organização (CNPJ e D-U-N-S), organização Expo "zanart" | Sócios |
| 8 | Vídeo da localização em segundo plano para o Play Console | Gravar num build `preview`: abrir o turno → divulgação → permissão → tela apagada com a notificação "Turno aberto" |

## Respostas para os formulários das lojas

### Google Play: localização em segundo plano

- **Funcionalidade principal:** rastrear o entregador durante o turno, para a central e o restaurante
  acompanharem a entrega e para distribuir rotas por proximidade.
- **Por que em segundo plano:** o entregador dirige com o celular no suporte, com a tela apagada ou
  com o Waze/Maps na frente; sem a localização em segundo plano, o trajeto some.
- **Divulgação no app:** o texto de `TEXTO_DA_DIVULGACAO`, mostrado ao tocar em "Iniciar turno".
- **Serviço em primeiro plano (Android 14):** tipo `location`, com a notificação fixa "Turno aberto".

### Google Play: Segurança dos dados

| Tipo de dado | Coletado | Compartilhado | Obrigatório | Finalidade |
| --- | --- | --- | --- | --- |
| Localização precisa | Sim | Sim (empresa e restaurantes parceiros) | Sim, no turno | Funcionalidade do app |
| Nome, e-mail | Sim | Sim (empresa) | Sim | Gestão da conta |
| ID do dispositivo (token de push) | Sim | Não | Sim | Funcionalidade (notificações) |
| Informações do app e desempenho (bateria) | Sim | Sim (empresa) | Sim | Funcionalidade |

Dados criptografados em trânsito: **sim**. Pedido de exclusão: **sim**, link
`https://zgo.zanart.com.br/excluir-conta`.

### App Store: Privacidade do app ("rótulos")

Localização precisa, nome, e-mail e identificador do dispositivo: **vinculados à identidade**,
**sem rastreamento** (não há publicidade nem cruzamento com dados de terceiros) e com a finalidade
"Funcionalidade do app".

### App Store: notas para a revisão

> O ZGo é o app dos entregadores de empresas que usam o sistema ZGo; as contas são criadas por
> convite da empresa. Use a conta de demonstração abaixo, que já está numa organização de teste com
> ofertas simuladas. Toque em "Iniciar turno": o app explica e pede a localização "Sempre", usada só
> com o turno aberto para mostrar o entregador à central e aos restaurantes. A exclusão de conta
> fica em Perfil → Privacidade e ajuda.
> Conta: [e-mail de demonstração] · Senha: [senha]

Se a Apple recusar por ser um app de uso restrito a funcionários, pedir **distribuição não listada**
(documento 05 §4.7).
