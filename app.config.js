// JavaScript puro de propósito: o EAS CLI lê este arquivo com o próprio leitor, que em Node 20
// não entende TypeScript (vem com o TypeScript 7, sem a função de conversão que ele usa).

/**
 * Uma configuração, três variantes (o `APP_VARIANT` vem do perfil do `eas.json`):
 * - development: build de desenvolvimento, fala com a API da máquina pela rede local (HTTP);
 * - preview: APK/ad hoc do piloto, contra a homologação com HTTPS;
 * - production: lojas.
 * Cada variante tem identificador próprio para as três conviverem no mesmo aparelho.
 * @typedef {'development' | 'preview' | 'production'} Variante
 */

/** @type {readonly Variante[]} */
const VARIANTES = ['development', 'preview', 'production'];

/**
 * Fora do EAS (Metro e build local), sem `APP_VARIANT` é desenvolvimento. Dentro de um build EAS
 * (`EAS_BUILD=true`), falha fechado: variante ausente ou desconhecida é erro, nunca development,
 * que libera HTTP.
 * @returns {Variante}
 */
function varianteAtual() {
  const valor = process.env.APP_VARIANT;
  const variante = VARIANTES.find((item) => item === valor);
  if (variante) return variante;
  if (process.env.EAS_BUILD === 'true') {
    throw new Error(
      `APP_VARIANT ${valor ? `inválido ("${valor}")` : 'ausente'} no build EAS: defina development, preview ou production no perfil do eas.json.`,
    );
  }
  if (valor) throw new Error(`APP_VARIANT inválido ("${valor}"): use development, preview ou production.`);
  return 'development';
}

/** Não dá para trocar depois de publicar nas lojas (documento 05 §4.1). */
const IDENTIFICADOR = 'tec.zanart.zgo';
const NOME = 'ZGo';
const PRETO = '#0A0A0A';
/**
 * Mapa do Início: estilos vetoriais do OpenFreeMap (OpenStreetMap, sem chave, uso comercial
 * permitido). Nunca tile.openstreetmap.org: a política dele proíbe uso pesado de app.
 */
const MAPA_ESTILO_PADRAO = 'https://tiles.openfreemap.org/styles/liberty';
const MAPA_ESTILO_ESCURO_PADRAO = 'https://tiles.openfreemap.org/styles/dark';

/** Projeto no EAS: identifica as builds e o endereço das atualizações pelo ar. */
const PROJETO_EAS = '95136fd4-f517-4db2-94a6-f3fa78585879';

/** @type {Readonly<Record<Variante, { id: string; nome: string }>>} */
const SUFIXOS = {
  development: { id: '.dev', nome: ' (dev)' },
  preview: { id: '.preview', nome: ' (teste)' },
  production: { id: '', nome: '' },
};

/**
 * Só o build de desenvolvimento fala HTTP com `192.168.x.x`; os demais usam HTTPS.
 * @param {Variante} variante
 */
function redeLocal(variante) {
  if (variante !== 'development') return { android: {}, ios: {} };
  return {
    android: { usesCleartextTraffic: true },
    ios: {
      NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
      NSLocalNetworkUsageDescription: 'Para falar com a API na sua máquina durante o desenvolvimento.',
    },
  };
}

/**
 * @param {import('expo/config').ConfigContext} contexto
 * @returns {import('expo/config').ExpoConfig}
 */
module.exports = ({ config }) => {
  const variante = varianteAtual();
  const sufixo = SUFIXOS[variante];
  const rede = redeLocal(variante);
  return {
    ...config,
    name: `${NOME}${sufixo.nome}`,
    /** Conta da Expo dona do projeto no EAS. */
    owner: 'arthurreiss-zanart',
    slug: 'moto-delivery-mobile',
    scheme: 'motodelivery',
    /** Vai no X-App-Version: abaixo do APP_VERSAO_MINIMA da API (hoje 1.0.0), tudo dá 426. */
    // 1.1.0: entrou o MapLibre (código nativo). Como o runtimeVersion segue a versão, a build nova não
    // recebe atualização pelo ar feita para a 1.0.0, nem o contrário.
    // 1.2.0: Expo SDK 58 (React Native 0.88), também nativo; mesma separação de atualizações.
    version: '1.2.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    backgroundColor: PRETO,
    runtimeVersion: { policy: 'appVersion' },
    // Atualização pelo ar (eas update): o build ouve o canal do perfil do eas.json. Só JS vai assim;
    // mudança nativa ou de versão exige build nova.
    updates: { url: `https://u.expo.dev/${PROJETO_EAS}` },
    ios: {
      bundleIdentifier: `${IDENTIFICADOR}${sufixo.id}`,
      supportsTablet: false,
      // Só HTTPS do próprio sistema: isento da declaração de exportação de criptografia. Sem isto, o
      // App Store Connect pergunta a cada build e ela fica parada antes do TestFlight.
      config: { usesNonExemptEncryption: false },
      infoPlist: rede.ios,
      // O push da oferta sai com interruptionLevel "time-sensitive" (documento 05 §4.3): sem esta
      // autorização, o iOS o trata como comum e o "Não perturbe" o segura.
      entitlements: { 'com.apple.developer.usernotifications.time-sensitive': true },
      // Privacy Manifest (exigido pela App Store): o Expo junta o dos módulos; o app declara o
      // UserDefaults, que o AsyncStorage usa (documento 05 §4.7).
      privacyManifests: {
        NSPrivacyAccessedAPITypes: [
          {
            NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
            NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
          },
        ],
      },
    },
    android: {
      package: `${IDENTIFICADOR}${sufixo.id}`,
      adaptiveIcon: {
        backgroundColor: PRETO,
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      // Permissões que as bibliotecas trazem e o app não usa (nem câmera, nem arquivos, nem sobreposição).
      // Tirá-las evita declarações e perguntas na revisão da Play. O build de desenvolvimento fica com
      // elas, porque o menu de desenvolvimento pode usar a sobreposição.
      blockedPermissions:
        variante === 'development'
          ? []
          : [
              'android.permission.SYSTEM_ALERT_WINDOW',
              'android.permission.READ_EXTERNAL_STORAGE',
              'android.permission.WRITE_EXTERNAL_STORAGE',
              'android.permission.DUMP',
            ],
    },
    plugins: [
      'expo-router',
      'expo-font',
      'expo-secure-store',
      // O som da oferta vai no app para o push tocá-lo (canal "ofertas" no Android, sound no iOS).
      ['expo-notifications', { sounds: ['./assets/sons/oferta.wav'] }],
      [
        // GPS do turno com o app em segundo plano (documento 05 §4.2). Os textos dizem o porquê,
        // como a revisão das lojas exige (documento 02 §6).
        'expo-location',
        {
          locationWhenInUsePermission: 'Para a central ver onde você está durante o turno e as entregas.',
          locationAlwaysAndWhenInUsePermission:
            'Para a central ver onde você está durante o turno, mesmo com a tela apagada. Só enquanto o turno estiver aberto.',
          isIosBackgroundLocationEnabled: true,
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true,
        },
      ],
      [
        'expo-splash-screen',
        { image: './assets/splash-icon.png', imageWidth: 160, backgroundColor: PRETO, resizeMode: 'contain' },
      ],
      ['expo-build-properties', { android: rede.android }],
      // Mapa do Início (só nova arquitetura). A posição no mapa usa a permissão que o expo-location já pede.
      '@maplibre/maplibre-react-native',
    ],
    experiments: { typedRoutes: true },
    /** O EAS não grava em configuração dinâmica: o id do projeto fica aqui. */
    extra: {
      variante,
      mapaEstiloUrl: process.env.EXPO_PUBLIC_MAPA_ESTILO_URL || MAPA_ESTILO_PADRAO,
      mapaEstiloEscuroUrl: process.env.EXPO_PUBLIC_MAPA_ESTILO_ESCURO_URL || MAPA_ESTILO_ESCURO_PADRAO,
      eas: { projectId: PROJETO_EAS },
    },
  };
};
