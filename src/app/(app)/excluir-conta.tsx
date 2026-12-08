import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ehErroDaApi } from '@/api/erro-da-api';
import { useInicio } from '@/api/turno';
import { BarraDeAcao } from '@/components/app/barra-de-acao';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { abrirLink } from '@/lib/links';
import { useSessao } from '@/sessao/provedor-de-sessao';

const APAGADO = [
  'Seu nome, e-mail e telefone',
  'Telefone, apelido e chave Pix do cadastro',
  'Sua senha e todas as sessões abertas',
  'O token de notificação deste e de outros aparelhos',
  'Sua última posição registrada',
] as const;

const GUARDADO = [
  'CPF, entregas, ganhos, caixa e fechamentos, pelo prazo legal (fiscal e trabalhista)',
  'Documentos e veículo que a empresa cadastrou, pelo prazo legal',
  'A trilha das rotas já feitas, até vencer o prazo da empresa (padrão de 180 dias)',
] as const;

/**
 * Exclusão da conta pelo próprio app (Apple 5.1.1(v) e Google Play): explica o que é apagado e o que
 * fica, pede a senha e chama POST /app/conta/excluir. Com sucesso, a sessão some e o app volta ao login.
 */
export default function ExcluirConta(): ReactNode {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { excluirConta } = useSessao();
  const inicio = useInicio();
  const turnoAberto = inicio.data?.turno?.status === 'aberto';
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const pode = senha !== '' && !enviando && !turnoAberto;

  const excluir = async (): Promise<void> => {
    setEnviando(true);
    setErro(null);
    try {
      await excluirConta(senha);
    } catch (falha) {
      setErro(ehErroDaApi(falha) ? falha.message : 'Não deu certo. Tente de novo.');
      setEnviando(false);
    }
  };

  const confirmar = (): void => {
    if (!pode) return;
    Alert.alert(
      'Excluir a conta agora?',
      'Não dá para desfazer. Você sai do app e não consegue mais entrar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => void excluir() },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      style={{ paddingTop: top }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerClassName="gap-5 px-4 py-6" keyboardShouldPersistTaps="handled">
        <View className="gap-1">
          <Text variante="titulo" accessibilityRole="header">
            Excluir minha conta
          </Text>
          <Text variante="secundario">
            A exclusão vale na hora e não pode ser desfeita. Para voltar a trabalhar com a empresa, ela
            precisa cadastrar você de novo.
          </Text>
        </View>
        <ListaDoCard titulo="O que é apagado" itens={APAGADO} />
        <ListaDoCard titulo="O que a empresa guarda, sem o seu nome" itens={GUARDADO} />
        <Text variante="secundario">
          Valores a receber ou a acertar com a empresa continuam valendo. Se puder, acerte antes: ela não terá
          mais o seu telefone nem a sua chave Pix.
        </Text>
        <Button
          variante="fantasma"
          accessibilityRole="link"
          onPress={() => void abrirLink('exclusaoDeConta')}
        >
          <Text className="text-brand-text">Ler a página completa</Text>
        </Button>
        {turnoAberto ? (
          <Text accessibilityLiveRegion="polite" className="font-semibold text-brand-text">
            Encerre o turno antes de excluir a conta.
          </Text>
        ) : (
          <Input
            rotulo="Sua senha, para confirmar"
            value={senha}
            onChangeText={setSenha}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            erro={erro}
            onSubmitEditing={confirmar}
          />
        )}
      </ScrollView>
      <BarraDeAcao>
        <Button
          variante="destrutivo"
          disabled={!pode}
          accessibilityState={{ disabled: !pode }}
          onPress={confirmar}
        >
          <Text>{enviando ? 'Excluindo…' : 'Excluir minha conta'}</Text>
        </Button>
        <Button variante="contorno" disabled={enviando} onPress={() => router.back()}>
          <Text>Cancelar</Text>
        </Button>
      </BarraDeAcao>
    </KeyboardAvoidingView>
  );
}

function ListaDoCard({
  titulo,
  itens,
}: {
  readonly titulo: string;
  readonly itens: readonly string[];
}): ReactNode {
  return (
    <View className="gap-2">
      <Text className="font-semibold text-heading">{titulo}</Text>
      <Card className="gap-2 px-4 py-3">
        {itens.map((item) => (
          <Text key={item}>• {item}</Text>
        ))}
      </Card>
    </View>
  );
}
