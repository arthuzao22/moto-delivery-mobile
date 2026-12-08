import { Eye, EyeOff } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VERSAO_DO_APP } from '@/api/cliente';
import { ehErroDaApi } from '@/api/erro-da-api';
import { useEsqueciASenha } from '@/api/senha';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { MarcaZgo } from '@/components/app/marca/marca-zgo';
import { Aviso } from '@/components/ui/aviso';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { abrirLink } from '@/lib/links';
import { DESENVOLVEDORA, NOME_DO_PRODUTO } from '@/lib/marca';
import { useCores } from '@/lib/provedor-de-tema';
import { COR_DO_CHROME } from '@/lib/tema';
import { useSessao } from '@/sessao/provedor-de-sessao';

type Modo = 'entrar' | 'recuperar' | 'enviado';

const TAMANHO_DO_OLHO = 22;

/**
 * Entrar com e-mail e senha (documento 04 M1). O motoboy recebeu o convite por e-mail e criou a
 * senha na página pública do painel; aqui ele entra ou pede o link para criar uma nova.
 * O topo é a faixa escura da marca (documento 01 §1), maior aqui por ser a porta de entrada.
 */
export default function Login(): ReactNode {
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Cabecalho />
      {modo === 'entrar' ? (
        <Entrar email={email} setEmail={setEmail} esqueci={() => setModo('recuperar')} />
      ) : (
        <Recuperar
          email={email}
          setEmail={setEmail}
          enviado={modo === 'enviado'}
          aoEnviar={() => setModo('enviado')}
          voltar={() => setModo('entrar')}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function Cabecalho(): ReactNode {
  const { top } = useSafeAreaInsets();
  return (
    <View className="gap-4 bg-chrome px-6 pb-8" style={{ paddingTop: top + 32 }}>
      <MarcaZgo tamanho={56} />
      <View className="gap-1">
        <Text
          accessibilityRole="header"
          className="font-bold text-[34px] leading-10"
          style={{ color: COR_DO_CHROME.texto }}
        >
          {NOME_DO_PRODUTO}
        </Text>
        <Text className="text-base leading-6 text-chrome-foreground/70">
          Suas entregas, do aceite à porta do cliente.
        </Text>
      </View>
    </View>
  );
}

function Rodape(): ReactNode {
  return (
    <View className="items-center gap-3 pt-2">
      <View className="flex-row items-center gap-2">
        <LinkDeTexto rotulo="Política de privacidade" aoTocar={() => void abrirLink('privacidade')} />
        <Text variante="secundario">·</Text>
        <LinkDeTexto rotulo="Termos de uso" aoTocar={() => void abrirLink('termos')} />
      </View>
      <Text variante="secundario" className="text-center text-xs">
        {NOME_DO_PRODUTO} {VERSAO_DO_APP} · Desenvolvido por {DESENVOLVEDORA}
      </Text>
    </View>
  );
}

function LinkDeTexto({
  rotulo,
  aoTocar,
}: {
  readonly rotulo: string;
  readonly aoTocar: () => void;
}): ReactNode {
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={8}
      onPress={aoTocar}
      className="min-h-11 justify-center active:opacity-70"
    >
      <Text className="font-semibold text-sm text-brand-text">{rotulo}</Text>
    </Pressable>
  );
}

function Entrar({
  email,
  setEmail,
  esqueci,
}: {
  readonly email: string;
  readonly setEmail: (valor: string) => void;
  readonly esqueci: () => void;
}): ReactNode {
  const { entrar } = useSessao();
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const campoSenha = useRef<TextInputInstance>(null);
  const preenchido = email.trim() !== '' && senha !== '';
  const Olho = verSenha ? EyeOff : Eye;
  const cores = useCores();

  const enviar = async (): Promise<void> => {
    if (!preenchido || enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      await entrar({ email, senha });
    } catch (falha) {
      setErro(ehErroDaApi(falha) ? falha.message : 'Não deu certo. Tente de novo.');
      setEnviando(false);
    }
  };

  return (
    <>
      <ScrollView contentContainerClassName="grow gap-5 px-6 py-8" keyboardShouldPersistTaps="handled">
        <View className="gap-1">
          <Text variante="titulo">Entrar</Text>
          <Text variante="secundario">Use o e-mail e a senha que você criou pelo convite.</Text>
        </View>
        <Input
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => campoSenha.current?.focus()}
        />
        <View className="gap-1">
          <Input
            ref={campoSenha}
            rotulo="Senha"
            value={senha}
            onChangeText={setSenha}
            secureTextEntry={!verSenha}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void enviar()}
            acessorio={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={verSenha ? 'Esconder a senha' : 'Mostrar a senha'}
                onPress={() => setVerSenha((atual) => !atual)}
                className="h-12 w-12 items-center justify-center active:opacity-70"
              >
                <Olho size={TAMANHO_DO_OLHO} color={cores.muted} />
              </Pressable>
            }
          />
          <View className="items-end">
            <LinkDeTexto rotulo="Esqueci minha senha" aoTocar={esqueci} />
          </View>
        </View>
        {erro ? <Aviso texto={erro} /> : null}
        <View className="flex-1" />
        <Rodape />
      </ScrollView>
      <BarraDeAcao>
        <Button disabled={!preenchido || enviando} onPress={() => void enviar()}>
          <Text>{enviando ? 'Entrando…' : 'Entrar'}</Text>
        </Button>
      </BarraDeAcao>
    </>
  );
}

function Recuperar({
  email,
  setEmail,
  enviado,
  aoEnviar,
  voltar,
}: {
  readonly email: string;
  readonly setEmail: (valor: string) => void;
  readonly enviado: boolean;
  readonly aoEnviar: () => void;
  readonly voltar: () => void;
}): ReactNode {
  const pedido = useEsqueciASenha();
  const preenchido = email.trim() !== '';
  const erro =
    pedido.error === null
      ? null
      : ehErroDaApi(pedido.error)
        ? pedido.error.message
        : 'Não deu certo. Tente de novo.';

  if (enviado) {
    return (
      <>
        <ScrollView contentContainerClassName="grow gap-5 px-6 py-8">
          <View className="gap-1">
            <Text variante="titulo">Confira seu e-mail</Text>
            <Text variante="secundario">
              Se existir uma conta com {email.trim()}, o link para criar uma nova senha chega em alguns
              minutos. Olhe também a caixa de spam.
            </Text>
          </View>
          <View className="flex-1" />
          <Rodape />
        </ScrollView>
        <BarraDeAcao>
          <Button onPress={voltar}>
            <Text>Voltar para o login</Text>
          </Button>
        </BarraDeAcao>
      </>
    );
  }

  return (
    <>
      <ScrollView contentContainerClassName="grow gap-5 px-6 py-8" keyboardShouldPersistTaps="handled">
        <View className="gap-1">
          <Text variante="titulo">Recuperar acesso</Text>
          <Text variante="secundario">
            Digite o e-mail da sua conta. Vamos mandar um link para você criar uma nova senha.
          </Text>
        </View>
        <Input
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="send"
          onSubmitEditing={() => {
            if (preenchido) pedido.mutate(email, { onSuccess: aoEnviar });
          }}
        />
        {erro === null ? null : <Aviso texto={erro} />}
        <View className="flex-1" />
        <Rodape />
      </ScrollView>
      <BarraDeAcao>
        <Button
          disabled={!preenchido || pedido.isPending}
          onPress={() => pedido.mutate(email, { onSuccess: aoEnviar })}
        >
          <Text>{pedido.isPending ? 'Enviando…' : 'Enviar link'}</Text>
        </Button>
        <Button variante="fantasma" onPress={voltar}>
          <Text>Voltar para o login</Text>
        </Button>
      </BarraDeAcao>
    </>
  );
}
