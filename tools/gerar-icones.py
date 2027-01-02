#!/usr/bin/env python3 -I
"""Gera app/js/ui/icones-solidos.js a partir do Phosphor (MIT), um só sistema de ícones cheios.

uso: python3 -I tools/gerar-icones.py <pasta "package" de @phosphor-icons/core>
"""
import re, sys, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PH = pathlib.Path(sys.argv[1]) / 'assets'

# nome no Vard = nome no Phosphor (variante "fill"; "b:" usa o traço grosso, para setas e sinais)
PARES = """
calculadora=calculator cartao=credit-card pizza=chart-pie-slice casa=house garfo=fork-knife carro=car carroApp=taxi
coracao=heart livro=book filme=film-strip sacola=tote etiqueta=tag pata=paw-print presente=gift entrega=bowl-food posto=gas-pump
grade=squares-four inicio=house banco=currency-circle-dollar bancoCheio=currency-circle-dollar movimentos=list-bullets
movimentosCheio=list-bullets dinheiroCheio=money carteira=wallet investir=trend-up planejar=compass ajustes=gear-six sol=sun
lua=moon aparelho=device-mobile mais=b:plus olho=eye olhoFechado=eye-slash sino=bell transferir=b:arrows-left-right pagar=b:check
microfone=microphone imagem=image camera=camera dinheiro=money carta=envelope-simple pessoa=user tesoura=scissors
potes=coins mala=suitcase-rolling maleta=briefcase conversa=chat-circle-dots ajuda=question sair=sign-out seta=b:caret-right
baixo=b:caret-down ferramenta=wrench novaConversa=chat-circle-dots historico=clock-counter-clockwise voltar=b:caret-left
lateral=sidebar-simple bussola=compass calendario=calendar-blank alerta=warning entrada=b:arrow-down-left saida=b:arrow-up-right
alvo=target clipe=b:paperclip busca=b:magnifying-glass fechar=b:x repetir=b:repeat editar=pencil-simple ajuste=sliders
lixeira=trash importar=file-arrow-down guardar=archive enquete=chart-bar pessoas=users-three documento=file-text
recolher=sidebar-simple cima=b:caret-up ordenar=b:arrows-down-up medalha=medal chama=fire escudo=shield-check trofeu=trophy
cadeado=lock rosto=scan-smiley externo=b:arrow-square-out
l-house=house l-building-2=buildings l-key-round=key l-lightbulb=lightbulb l-zap=lightning l-droplet=drop l-flame=fire
l-wifi=b:wifi-high l-router=wifi-high l-phone=phone l-smartphone=device-mobile l-sofa=couch l-lamp=lamp l-bed=bed l-bath=bathtub
l-shower-head=shower l-refrigerator=thermometer-cold l-washing-machine=washing-machine l-microwave=oven l-cooking-pot=cooking-pot
l-utensils-crossed=fork-knife l-paint-roller=paint-roller l-hammer=hammer l-wrench=wrench l-drill=screwdriver l-plug=plug
l-trash-2=trash l-brush-cleaning=broom l-shield-check=shield-check l-cctv=security-camera l-trees=tree l-flower-2=flower-tulip
l-air-vent=wind l-fan=fan l-heater=thermometer-hot l-fence=barricade l-blinds=rows l-utensils=fork-knife l-shopping-cart=shopping-cart
l-shopping-basket=basket l-apple=orange l-carrot=carrot l-beef=knife l-fish=fish l-egg-fried=egg l-croissant=bread l-cake=cake
l-cake-slice=cake l-candy=cookie l-ice-cream-cone=ice-cream l-ice-cream-bowl=ice-cream l-pizza=pizza l-hamburger=hamburger
l-sandwich=hamburger l-soup=bowl-steam l-salad=bowl-food l-drumstick=fork-knife l-coffee=coffee l-cup-soda=pint-glass l-beer=beer-stein
l-wine=wine l-martini=martini l-milk=beer-bottle l-popcorn=popcorn l-chef-hat=chef-hat l-bike=bicycle l-package=package
l-cookie=cookie l-banana=orange-slice l-glass-water=pint-glass l-car=car l-car-front=car-profile l-car-taxi-front=taxi l-bus=bus
l-train-front=train l-tram-front=tram l-motorbike=motorcycle l-scooter=scooter l-truck=truck l-van=van l-fuel=gas-pump
l-ev-charger=charging-station l-circle-parking=letter-circle-p l-traffic-cone=traffic-cone l-construction=barricade l-road=road-horizon
l-cog=gear l-circle-gauge=gauge l-life-buoy=lifebuoy l-plane=airplane-tilt l-ship=boat l-sailboat=sailboat l-ticket=ticket
l-map-pin=map-pin l-map=map-trifold l-navigation=navigation-arrow l-footprints=footprints l-id-card=identification-card
l-heart-pulse=heartbeat l-heart=heart l-hospital=hospital l-stethoscope=stethoscope l-pill=pill l-pill-bottle=prescription
l-syringe=syringe l-thermometer=thermometer l-bandage=bandaids l-test-tube=test-tube l-microscope=microscope l-glasses=eyeglasses
l-eye=eye l-ear=ear l-brain=brain l-activity=b:pulse l-dumbbell=barbell l-waves-ladder=swimming-pool l-scissors=scissors
l-sparkles=sparkle l-spray-can=spray-bottle l-hand=hand l-leaf=leaf l-baby=baby l-accessibility=wheelchair l-cigarette=cigarette
l-scale=scales l-clapperboard=film-slate l-film=film-strip l-tv=television l-play=play l-music=music-notes l-headphones=headphones
l-mic=microphone l-guitar=guitar l-piano=piano-keys l-drama=mask-happy l-party-popper=confetti l-gamepad-2=game-controller
l-joystick=joystick l-dices=dice-five l-puzzle=puzzle-piece l-palette=palette l-camera=camera l-book-open=book-open
l-volleyball=volleyball l-trophy=trophy l-goal=flag-banner l-fishing-rod=fish-simple l-tent=tent l-mountain=mountains
l-tree-palm=tree-palm l-umbrella=umbrella l-sun=sun l-ferris-wheel=park l-binoculars=binoculars l-luggage=suitcase-rolling
l-hotel=building-office l-bed-double=bed l-compass=compass l-globe=globe l-church=church l-shopping-bag=shopping-bag
l-shirt=t-shirt l-watch=watch l-gem=diamond l-crown=crown l-backpack=backpack l-briefcase=briefcase l-laptop=laptop
l-monitor=monitor l-tablet=device-tablet l-keyboard=keyboard l-mouse=mouse l-printer=printer l-cpu=cpu l-hard-drive=hard-drive
l-battery-charging=battery-charging l-speaker=speaker-hifi l-armchair=armchair l-store=storefront l-gift=gift l-tag=tag
l-percent=b:percent l-scan-barcode=b:barcode l-users=users l-user=user l-toy-brick=lego-smiley l-blocks=cube l-school=chalkboard-teacher
l-hand-coins=hand-coins l-heart-handshake=handshake l-hand-heart=hand-heart l-flower=flower l-dog=dog l-cat=cat l-bird=bird
l-rabbit=rabbit l-paw-print=paw-print l-bone=bone l-ribbon=seal l-graduation-cap=graduation-cap l-book=book l-notebook-pen=notebook
l-pencil=pencil l-ruler=ruler l-calculator=calculator l-languages=translate l-code=b:code l-briefcase-business=briefcase
l-hard-hat=hard-hat l-toolbox=toolbox l-paperclip=b:paperclip l-presentation=presentation-chart l-badge-check=seal-check
l-megaphone=megaphone l-cloud=cloud l-server=hard-drives l-mail=envelope-simple l-users-round=users-three l-banknote=money
l-coins=coins l-wallet=wallet l-piggy-bank=piggy-bank l-landmark=bank l-credit-card=credit-card l-badge-dollar-sign=currency-circle-dollar
l-circle-dollar-sign=currency-circle-dollar l-trending-up=b:trend-up l-chart-line=chart-line-up l-chart-pie=chart-pie l-bitcoin=currency-btc
l-vault=vault l-receipt-text=receipt l-receipt=receipt l-file-text=file-text l-scroll-text=scroll l-calendar-check=calendar-check
l-repeat=b:repeat l-refresh-cw=b:arrows-clockwise l-arrow-left-right=b:arrows-left-right l-qr-code=qr-code l-shield=shield
l-target=target l-tree-pine=tree-evergreen l-hand-helping=hand-arrow-up l-triangle-alert=warning l-ellipsis=b:dots-three
"""

def desenho(alvo):
    # "f:" é o traço fino das categorias; "b:" o grosso, das setas e sinais; o resto é cheio
    peso, nome = {'b:': ('bold', alvo[2:]), 'f:': ('light', alvo[2:])}.get(alvo[:2], ('fill', alvo))
    svg = (PH / peso / f'{nome}-{peso}.svg').read_text()
    return re.search(r'<svg[^>]*>(.*)</svg>', svg, re.S).group(1)

pares = dict(p.split('=') for p in PARES.split())
# cheios só os da barra de telas e o alerta; grossos só as setas e sinais
CHEIOS = {'carteira', 'movimentos', 'movimentosCheio', 'calculadora', 'grade', 'alerta'}
SINAIS = {'mais', 'pagar', 'seta', 'baixo', 'voltar', 'fechar', 'cima', 'entrada', 'saida', 'ordenar', 'externo'}
pares = {n: a if n in CHEIOS | SINAIS else 'f:' + a.removeprefix('b:') for n, a in pares.items()}
faltam = [a for a in pares.values() if not any((PH / w / f"{a.split(':')[-1]}-{w}.svg").exists() for w in ('fill', 'bold'))]
if faltam:
    sys.exit('não existe no Phosphor: ' + ' '.join(faltam))
# o mesmo desenho usado por dois nomes entra uma vez só
alvos = sorted(set(pares.values()))
saida = ['// Gerado por tools/gerar-icones.py: ícones cheios do Phosphor (https://phosphoricons.com), licença MIT. Não editar à mão.',
         'const D = [']
saida += [f"  '{desenho(a)}'," for a in alvos]
saida += ['];', f"const N = '{' '.join(f'{n}:{alvos.index(a)}' for n, a in pares.items())}';",
          "export const SOLIDOS = Object.fromEntries(N.split(' ').map((p) => { const [n, i] = p.split(':'); return [n, D[i]]; }));", '']
(RAIZ / 'app/js/ui/icones-solidos.js').write_text('\n'.join(saida))
print(len(pares), 'nomes,', len(alvos), 'desenhos')
