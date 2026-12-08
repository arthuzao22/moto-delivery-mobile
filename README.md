# moto-delivery-mobile

App do motoboy (Android e iOS). Expo SDK 58, Expo Router, TypeScript estrito, NativeWind v4 com os
tokens da Zanart e RN Reusables. Planos em `docs/frontend/` (o 04 diz a ordem; o 05, o que muda por
plataforma).

## Rodar no celular

Para mexer na interface, dá para usar o Expo Go (SDK 58), sem build: `npx expo start --go`. Lá
ficam de fora o GPS em segundo plano, o push e o mapa (MapLibre), que mostra só o próximo destino
em texto.

Para testar tudo, o app não roda no Expo Go (GPS em segundo plano, som próprio de push e módulos nativos exigem o
build de desenvolvimento). Uma vez por máquina e por conta:

```bash
npm ci
npx eas-cli@latest login                     # conta com acesso ao projeto (owner e projectId fixos no app.config.js)
npx eas-cli@latest build --profile development --platform android
```

Instale o APK que o EAS gerar. No iPhone, registre o aparelho antes (`eas device:create`, exige a
conta Apple Developer) e use `--platform ios`.

Depois, no dia a dia:

1. Copie `.env.example` para `.env` e ponha o IP da sua máquina na rede local.
2. Suba a API (`npm run dev` em `moto-delivery-api`).
3. `npm start` e abra o app de desenvolvimento no celular, na mesma rede Wi-Fi.

Perfil → Diagnóstico mostra a versão do app e o servidor configurado (`EXPO_PUBLIC_API_URL`): "não
configurado" quando falta a variável ou ela é `http://` fora do `development`.

## Perfis do EAS

| Perfil        | Para quê                 | Rede                                         |
| ------------- | ------------------------ | -------------------------------------------- |
| `development` | Build de desenvolvimento | HTTP liberado só aqui, para a API da máquina |
| `preview`     | APK e _ad hoc_ do piloto | HTTPS (API do Render, a mesma do production) |
| `production`  | Lojas                    | HTTPS                                        |

Cada perfil tem identificador próprio (`tec.zanart.zgo.dev`, `.preview` e sem sufixo),
para os três conviverem no mesmo aparelho. O identificador de produção não muda depois de publicar.

Nos perfis `preview` e `production`, o `EXPO_PUBLIC_API_URL` vem do `env` do `eas.json`; o `.env` local
vale só para o `development`.

## Comandos

| Comando             | O que faz                                                                             |
| ------------------- | ------------------------------------------------------------------------------------- |
| `npm run typecheck` | TypeScript                                                                            |
| `npm run lint`      | ESLint (mesmas regras do painel: sem `as`, sem `any`, sem desativar regra)            |
| `npm test`          | Testes da lógica pura (Vitest)                                                        |
| `npm run gerar:api` | Regera `src/api/schema.d.ts` a partir de `../moto-delivery-api/contrato/openapi.json` |
| `npx expo-doctor`   | Confere as versões do SDK (o CI usa a 1.20.5; `npm run doctor` falha sem o pacote)    |

Instale dependências com `npx expo install <pacote>`, que escolhe a versão do SDK. O TypeScript fica
no 5.9 (exceção registrada no `package.json`) porque o `openapi-typescript` ainda não aceita o 6.
