# Publicação nas lojas: privacidade, exclusão de conta e checklist

Atualizado em 08/12/2026. Complementa o documento [05](../frontend/05-analise-android-ios.md) §4.7 e §7.

## Onde estão os documentos

A fonte única dos textos é o **painel web** (`moto-delivery-web/src/features/privacidade/`): páginas
públicas, sem login, que o app abre pelo navegador (`src/lib/links.ts`) e que vão nos formulários
das lojas.

| Página | Caminho no painel | URL informada às lojas (`LINKS` do app) |
| --- | --- | --- |
| Política de Privacidade | `/privacidade` | `https://zgo.zanart.com.br/privacidade` |
| Termos de Uso | `/termos` | `https://zgo.zanart.com.br/termos` |
| Excluir conta | `/excluir-conta` | `https://zgo.zanart.com.br/excluir-conta` |
| Suporte | `/suporte` | `https://zgo.zanart.com.br/suporte` |

Decisão de 08/12/2026: o domínio `zgo.zanart.com.br` aponta para o painel (`motofrete-painel` no
Render, Custom Domains + CNAME). Enquanto isso não estiver feito, as URLs acima não abrem. Razão
social, CNPJ, endereço e e-mails ficam em `moto-delivery-web/src/features/privacidade/dados-legais.ts`
(`null` aparece como "[a definir]" na página).

## Feito

| Item | Onde |
| --- | --- |
| Exclusão de conta **dentro do app**: Perfil → Excluir minha conta → explica o que sai e o que fica → senha → confirma. Chama `POST /app/conta/excluir` e volta ao login | `src/app/(app)/excluir-conta.tsx`, `src/sessao/provedor-de-sessao.tsx` (`excluirConta`) |
| Exclusão na API: anonimiza e corta o acesso na hora; bloqueia só com turno aberto (docs/02 §7.6 da API) | `moto-delivery-api/src/modules/auth/services/exclusao-de-conta.service.ts`, migration `20261208150000_exclusao_de_conta` |
| Páginas públicas de privacidade, termos, exclusão e suporte, com links no rodapé do login e no menu lateral do painel | `moto-delivery-web/src/features/privacidade/` |
| Links de privacidade e termos no login do app; privacidade, termos e suporte no Perfil | `src/lib/links.ts` |
| A localização só é obrigatória com o turno aberto | `src/app/(app)/_layout.tsx`, `src/gps/localizacao-obrigatoria.ts` |
| Divulgação antes do pedido de localização ("prominent disclosure" do Google) | `src/components/app/aviso-de-localizacao.tsx` |
| "Esqueci minha senha" no login | `src/app/login.tsx`, `src/api/senha.ts` |
| Autorização "time-sensitive" no iOS e Privacy Manifest (UserDefaults) | `app.config.js` |

O app não tem cadastro próprio: as contas nascem por convite da empresa. Mesmo assim, a exclusão
fica no app (Apple 5.1.1(v) e Google Play exigem para todo app com conta).

## Respostas para os formulários

### Google Play: Segurança dos dados

"Coletado" é o que o app envia do aparelho. CPF, Pix, documentos e veículo entram pelo painel, não
pelo app.

| Tipo de dado (categoria do Play) | Coletado | Compartilhado | Opcional? | Finalidade |
| --- | --- | --- | --- | --- |
| Localização precisa | Sim | Sim: empresa e restaurantes vinculados | Não (só com turno aberto) | Funcionalidade do app |
| Informações pessoais: nome, e-mail | Sim (login) | Sim: empresa | Não | Gestão da conta |
| Atividade no app: ações nas entregas | Sim | Sim: empresa e restaurante do pedido | Não | Funcionalidade do app |
| Informações financeiras: valores recebidos na porta | Sim | Sim: empresa e restaurante do pedido | Não | Funcionalidade do app |
| Informações e desempenho do app: nível da bateria | Sim | Sim: empresa | Não | Funcionalidade do app |
| IDs do dispositivo: token de push, identificador da instalação | Sim | Não | Sim (o token depende da permissão) | Funcionalidade do app |

- Dados criptografados em trânsito: **sim** (HTTPS; o build de desenvolvimento é o único com HTTP).
- O usuário pode pedir exclusão: **sim**, no app e em `https://zgo.zanart.com.br/excluir-conta`.
- "Compartilhado" no sentido do Play exclui operadores (hospedagem, push): a empresa e os
  restaurantes são terceiros para o Play. Confirmar a leitura com quem preencher o formulário.

### Google Play: localização em segundo plano

- **Funcionalidade principal:** rastrear o entregador durante o turno, para a central e o restaurante
  acompanharem a entrega e para distribuir rotas por proximidade.
- **Por que em segundo plano:** o entregador dirige com o celular no suporte, com a tela apagada ou
  com o Waze/Maps na frente; sem a localização em segundo plano, o trajeto some.
- **Divulgação no app:** o texto de `TEXTO_DA_DIVULGACAO`, mostrado ao tocar em "Iniciar turno".
- **Serviço em primeiro plano (Android 14):** tipo `location`, com a notificação fixa "Turno aberto".

### App Store: Privacidade do app ("rótulos")

Localização precisa, nome, e-mail, identificadores do dispositivo, interação com o produto (ações nas
entregas) e outros dados financeiros (valores recebidos): **vinculados à identidade**, **sem
rastreamento** (não há publicidade, SDK de anúncios nem cruzamento com dados de terceiros),
finalidade "Funcionalidade do app".

### App Store: notas para a revisão

> O ZGo é o app dos entregadores de empresas que usam o sistema ZGo; as contas são criadas por
> convite da empresa. Use a conta de demonstração abaixo, que já está numa organização de teste com
> ofertas simuladas. Toque em "Iniciar turno": o app explica e pede a localização "Sempre", usada só
> com o turno aberto. A exclusão de conta fica em Perfil → Excluir minha conta (pede a senha).
> Atenção: excluir apaga a conta de demonstração; use uma segunda conta se quiser testar.
> Conta: [e-mail de demonstração] · Senha: [senha]

Se a Apple recusar por ser um app de uso restrito a funcionários, pedir **distribuição não listada**
(documento 05 §4.7).

## Checklist antes de enviar

Bloqueiam a publicação:

- [ ] Preencher em `dados-legais.ts`: endereço, e-mail de privacidade (caixa que alguém lê) e, se
      houver, o encarregado. Sem o canal, a política fica com "[a definir]".
- [ ] Apontar `zgo.zanart.com.br` para o painel no Render e conferir as quatro URLs no celular.
- [ ] Publicar API (migration `20261208150000` + rota) e painel antes da build do app: a tela de
      exclusão chama a rota nova.
- [ ] Revisão jurídica da política e dos termos (pendências abaixo).
- [ ] Conferir no Render quais fornecedores estão ligados (Sentry, Vercel Blob, Google Maps, SMTP) e
      tirar da política o que não for usado; nomear o provedor de e-mail.
- [ ] Build nova do app (a tela nova é JS, mas o resto do pacote de lojas é nativo) e testar a
      exclusão ponta a ponta com uma conta descartável no build `preview`.
- [ ] Conta de demonstração para a revisão (Apple e Google) numa organização de teste.
- [ ] Push no Android: projeto Firebase, `google-services.json` e chave FCM v1 no EAS (documento 04).
- [ ] Vídeo da localização em segundo plano para o Play Console.
- [ ] Contas: Apple Developer como organização (CNPJ e D-U-N-S), organização Expo "zanart".

Não bloqueiam, mas estão abertos:

- [ ] Ícone final da marca (`assets/*.png` e `MarcaZgo`).
- [ ] Exclusão pela web sem o app: hoje é por e-mail, atendida à mão em até 15 dias.

## Pendências jurídicas (para o advogado)

1. Papéis na LGPD: empresa de motofrete e restaurante como controladores e a Zanart como operadora
   (e controladora só do relacionamento e da segurança). Confirmar e refletir no contrato com as
   organizações (cláusula de tratamento de dados).
2. Encarregado: se a Zanart se enquadra como agente de pequeno porte (Resolução CD/ANPD nº 2/2022) e
   pode só manter o canal de comunicação, sem nomear encarregado.
3. Prazos de guarda após a exclusão: CPF, histórico financeiro, documentos da Lei 12.009/2009 e
   auditoria ("em geral, 5 anos" está na página). Se documentos e veículo devem ser apagados na
   exclusão em vez de guardados.
4. Transferência internacional (Render, Vercel, Google, Expo, Sentry nos EUA): base do art. 33 e
   cláusulas-padrão da ANPD (Resolução CD/ANPD nº 19/2024) nos contratos com os fornecedores.
5. Marco Civil, art. 15: guarda de registros de acesso por 6 meses. O sistema guarda IP só nas
   sessões (apagadas ao vencer) e na auditoria; os logs do Render têm retenção do plano. Decidir se
   precisa de guarda própria.
6. Bases legais da tabela de finalidades, foro e limitação de responsabilidade nos termos.
