"""Monta as capturas de tela do Google Play a partir de prints do celular.

Uso (dentro de moto-delivery-mobile):
    python docs/lojas/google-play/montar-capturas.py

Coloque os prints do app em docs/lojas/google-play/brutas/ com estes nomes (os que faltarem são
pulados):
    1-inicio.png    Início com o mapa e o turno aberto
    2-oferta.png    Oferta de entrega chegando
    3-rota.png      Rota / parada da vez
    4-entregas.png  Lista de entregas
    5-perfil.png    Perfil (ou extrato)

Saída: docs/lojas/google-play/capturas/*.png, 1080x1920 (9:16), prontas para o Play Console.
Use só a organização de teste: nada de nome, telefone ou endereço de cliente real.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PASTA = Path(__file__).parent
BRUTAS = PASTA / "brutas"
SAIDA = PASTA / "capturas"

LARGURA, ALTURA = 1080, 1920
FUNDO = (10, 10, 10)  # #0A0A0A, o preto do app
LARANJA = (255, 77, 0)  # --primary do app (hsl 18.1 100% 50%)
BRANCO = (245, 245, 245)

LEGENDAS = {
    "1-inicio": ("Seu turno", "no mapa"),
    "2-oferta": ("Aceite entregas", "com um toque"),
    "3-rota": ("Siga a rota", "parada por parada"),
    "4-entregas": ("Tudo registrado", "do início ao fim"),
    "5-perfil": ("Sua conta", "sob seu controle"),
}

FONTE = "C:/Windows/Fonts/segoeuib.ttf"


def montar(origem: Path, linha1: str, linha2: str) -> Image.Image:
    tela = Image.new("RGB", (LARGURA, ALTURA), FUNDO)
    desenho = ImageDraw.Draw(tela)
    fonte = ImageFont.truetype(FONTE, 78)

    y = 110
    for texto, cor in ((linha1, BRANCO), (linha2, LARANJA)):
        largura_texto = desenho.textlength(texto, font=fonte)
        desenho.text(((LARGURA - largura_texto) / 2, y), texto, font=fonte, fill=cor)
        y += 100

    print_ = Image.open(origem).convert("RGB")
    area_alt = ALTURA - 400 - 80
    escala = min(area_alt / print_.height, (LARGURA - 160) / print_.width)
    print_ = print_.resize((round(print_.width * escala), round(print_.height * escala)), Image.LANCZOS)

    mascara = Image.new("L", print_.size, 0)
    ImageDraw.Draw(mascara).rounded_rectangle((0, 0, *print_.size), radius=44, fill=255)
    x = (LARGURA - print_.width) // 2
    topo = 400
    desenho.rounded_rectangle(
        (x - 6, topo - 6, x + print_.width + 6, topo + print_.height + 6), radius=50, fill=(40, 40, 40)
    )
    tela.paste(print_, (x, topo), mascara)
    return tela


def main() -> None:
    SAIDA.mkdir(exist_ok=True)
    feitas = 0
    for nome, (l1, l2) in LEGENDAS.items():
        origem = next((p for p in BRUTAS.glob(f"{nome}.*") if p.suffix.lower() in {".png", ".jpg", ".jpeg"}), None)
        if origem is None:
            print(f"pulado: {nome} (sem arquivo em brutas/)")
            continue
        destino = SAIDA / f"{nome}.png"
        montar(origem, l1, l2).save(destino, optimize=True)
        feitas += 1
        print(f"ok: {destino.relative_to(PASTA)}")
    print(f"{feitas} captura(s) pronta(s). O Play exige pelo menos 2.")


if __name__ == "__main__":
    main()
