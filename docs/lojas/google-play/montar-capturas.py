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
Com o argumento "app-store", gera docs/lojas/app-store/capturas/*.png em 1290x2796, o tamanho de
iPhone 6,7"/6,9" que o App Store Connect aceita (os outros tamanhos ele reduz a partir deste):
    python docs/lojas/google-play/montar-capturas.py app-store
Use só a organização de teste: nada de nome, telefone ou endereço de cliente real.
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PASTA = Path(__file__).parent
BRUTAS = PASTA / "brutas"

# loja -> (pasta de saída, largura, altura)
FORMATOS = {
    "google-play": (PASTA / "capturas", 1080, 1920),
    "app-store": (PASTA.parent / "app-store" / "capturas", 1290, 2796),
}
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


def montar(origem: Path, linha1: str, linha2: str, largura: int, altura: int) -> Image.Image:
    # As medidas foram desenhadas para 1080 de largura; os outros formatos escalam por ela.
    k = largura / 1080
    tela = Image.new("RGB", (largura, altura), FUNDO)
    desenho = ImageDraw.Draw(tela)
    fonte = ImageFont.truetype(FONTE, round(78 * k))

    y = round(110 * k)
    for texto, cor in ((linha1, BRANCO), (linha2, LARANJA)):
        largura_texto = desenho.textlength(texto, font=fonte)
        desenho.text(((largura - largura_texto) / 2, y), texto, font=fonte, fill=cor)
        y += round(100 * k)

    topo = round(400 * k)
    print_ = Image.open(origem).convert("RGB")
    area_alt = altura - topo - round(80 * k)
    escala = min(area_alt / print_.height, (largura - round(160 * k)) / print_.width)
    print_ = print_.resize((round(print_.width * escala), round(print_.height * escala)), Image.LANCZOS)

    mascara = Image.new("L", print_.size, 0)
    ImageDraw.Draw(mascara).rounded_rectangle((0, 0, *print_.size), radius=round(44 * k), fill=255)
    x = (largura - print_.width) // 2
    borda = round(6 * k)
    desenho.rounded_rectangle(
        (x - borda, topo - borda, x + print_.width + borda, topo + print_.height + borda),
        radius=round(50 * k),
        fill=(40, 40, 40),
    )
    tela.paste(print_, (x, topo), mascara)
    return tela


def main() -> None:
    loja = sys.argv[1] if len(sys.argv) > 1 else "google-play"
    if loja not in FORMATOS:
        sys.exit(f"loja desconhecida: {loja} (use {' ou '.join(FORMATOS)})")
    saida, largura, altura = FORMATOS[loja]
    saida.mkdir(parents=True, exist_ok=True)
    feitas = 0
    for nome, (l1, l2) in LEGENDAS.items():
        origem = next((p for p in BRUTAS.glob(f"{nome}.*") if p.suffix.lower() in {".png", ".jpg", ".jpeg"}), None)
        if origem is None:
            print(f"pulado: {nome} (sem arquivo em brutas/)")
            continue
        destino = saida / f"{nome}.png"
        montar(origem, l1, l2, largura, altura).save(destino, optimize=True)
        feitas += 1
        print(f"ok: {destino.relative_to(PASTA.parent)}")
    print(f"{feitas} captura(s) pronta(s) em {largura}x{altura}. O Play exige pelo menos 2; a App Store, 1.")


if __name__ == "__main__":
    main()
