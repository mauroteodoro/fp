// O jeito de falar do assistente. Acolhedor: gentil, sem julgamento. Sincerão
// (pedido do Mauro, 24/dez): sério e contundente, choque de realidade, sem gíria,
// sem palavrão de enfeite e sem piada. Bate na escolha e no número, nunca em quem
// a pessoa é; em aperto de verdade, os dois tons falam com cuidado (CUIDADO).
export const TONS = { acolhedor: 'Acolhedor', sincerao: 'Sincerão' };

const FRASES = {
  acolhedor: {
    oi: ['Oi! Estou aqui para ajudar com o seu dinheiro. O que você quer saber?', 'Oi! Pode perguntar sem pressa, a gente olha junto.', 'Que bom te ver por aqui. Vamos dar uma olhada nas contas?'],
    elogio: ['Que orgulho: {p}% a menos que antes. Segue assim!', 'Você arrasou: gastou {p}% menos que no período anterior. 👏', 'Olha a evolução! {p}% a menos. Isso é cuidado de verdade.', 'Mandou muito bem: {p}% de economia. Comemora um pouquinho, vai.'],
    alerta: ['Só um toque, sem culpa: os gastos subiram {p}% em relação ao período anterior.', 'Vale olhar com carinho: {p}% a mais que antes. Dá para ajustar.', 'Acontece! Subiu {p}%. Que tal escolher um gasto para segurar nos próximos dias?'],
    lancado: ['Prontinho, anotado. Registrar é o que mais ajuda!', 'Feito! Cada anotação deixa o quadro mais claro.', 'Anotado com carinho. Você está cuidando bem disso.'],
    receita: ['Que bom, dinheiro entrando! Anotado.', 'Boa! Registrei essa entrada.', 'Oba, entrou! Já está na conta.'],
    negativo: ['Está apertado. Vamos com calma: segure o que puder esperar.', 'A conta não fecha ainda, mas dá para ajustar. Um passo de cada vez.'],
    folga: ['Você está no azul, parabéns pelo cuidado.', 'Tem folga sim. Bom trabalho!'],
    falta: ['Dá tempo de ajustar: veja o que pode ser adiado ou pago com outro dinheiro.', 'Sem susto: sabendo agora, você consegue se organizar antes.'],
    sobra: ['Que bom! Separar uma parte assim que cair ajuda bastante.', 'Está encaminhado. Continue assim!'],
    comprar: ['Cabe no orçamento. Se for algo que você quer mesmo, vá sem culpa.', 'Dá para fazer sem apertar nenhum mês.'],
    naoComprar: ['Agora ela aperta o orçamento. Esperar um pouco deixa a compra mais tranquila.', 'Que tal virar uma meta? Assim você compra sem susto.'],
    atraso: ['Comece pela atrasada, que é a que gera juros. Uma de cada vez.'],
    nada: ['Não achei nada aí. Se gastou e não anotou, me conta que eu lanço.', 'Nada por aqui. Se faltou anotar algo, é só me falar.'],
    comovai: ['Tudo bem por aqui, obrigado por perguntar! E com você?', 'Estou bem, sim. E você, como está?', 'Tudo certo! E o seu dia, como vai?', 'Por aqui, tudo tranquilo. E você, tudo bem?', 'Muito bem, pronto para ajudar. Como você está?'],
    comovaiDeNovo: ['Continuo bem, e gosto que você pergunte. E você?', 'Sigo bem, como agora há pouco! Quer me contar como está o seu dia?', 'Bem de novo! E se quiser, já damos uma olhada nas contas.', 'Nada mudou por aqui: tudo bem. E por aí?', 'Ainda bem, obrigado pelo carinho. Posso ajudar em alguma coisa?'],
    estoubem: ['Que bom saber! Quer dar uma olhada em alguma coisa?', 'Fico feliz. Se precisar de algo das contas, é só pedir.', 'Ótimo! Estou por aqui se quiser ver como anda o mês.'],
    mal: ['Sinto muito. Tem dia que pesa mesmo. Se for algo com dinheiro, me conta e olhamos juntos, sem pressa.', 'Poxa, sinto muito. Não precisa resolver nada agora. Quando quiser, estou aqui.', 'Que pena que está assim. Se ajudar, posso mostrar só o que vence esta semana, para você não pensar no resto.'],
    elogioDele: ['Obrigado! É bom ajudar você.', 'Que gentileza, obrigado! Vamos em frente.', 'Fico feliz que esteja ajudando.'],
    critica: ['Desculpe se não ajudei. Me diga de outro jeito o que você quer saber que eu tento de novo.', 'Sinto muito por isso. Pode me contar o que faltou na resposta?', 'Entendo a frustração. Vamos tentar outra vez: o que você precisa ver?'],
    piada: ['Isso eu fico devendo: o que eu sei fazer é cuidar das suas contas com você.', 'Nisso eu não sou bom, mas com as suas contas eu ajudo de verdade.', 'Vou ficar te devendo essa. Quer ver como anda o mês?'],
    sentir: ['Sou um programa, então não sinto nem descanso. Mas estou sempre aqui para ajudar.', 'Não sou uma pessoa: sou o assistente do app. O que eu faço é olhar os seus números com você.', 'Moro aqui no app e não me canso. Pode perguntar à vontade.'],
    fazendo: ['Esperando a sua próxima pergunta, com as suas contas à mão.', 'Estou aqui, pronto para olhar os números com você.', 'Nada mais importante do que te ajudar. O que vamos ver?'],
    presente: ['Estou aqui! Pode falar.', 'Oi, estou aqui, sim. Em que posso ajudar?', 'Sempre por aqui. O que você precisa?'],
    conversar: ['Claro! Pode falar. Me conta o que você quer ver ou saber.', 'Estou ouvindo, sem pressa. Por onde quer começar?', 'Ajudo, sim. Qual é a dúvida?'],
    tchau: ['Até mais! Se gastar algo, me conta que eu anoto.', 'Até logo! Cuide-se.', 'Tchau! Estarei aqui quando precisar.'],
    desculpa: ['Imagina, está tudo bem.', 'Sem problema nenhum! Vamos continuar.', 'Não precisa se desculpar. Em que posso ajudar?'],
    festa: ['Obrigado, para você também! Que seja um tempo bom com quem você gosta.', 'Tudo de bom para você e para os seus!', 'Obrigado pelo carinho! Boas festas e muita tranquilidade.'],
    risada: ['Que bom te ver de bom humor!', 'Bom humor ajuda até nas contas. Quer ver alguma coisa?', 'Adoro! Quando quiser voltar aos números, é só falar.'],
    sim: ['Então vamos! Peça, por exemplo, “resumo do mês” ou “o que vence esta semana?”.', 'Boa! Quer começar por “quanto posso gastar?” ou por “onde estou gastando mais?”.'],
    ok: ['Certo! Qualquer coisa, é só chamar.', 'Combinado. Estou por aqui.', 'Tudo bem! Se quiser ver mais algo, me diga.'],
    obrigado: ['Imagina! Conte comigo.', 'Por nada! Estou por aqui.'],
  },
  sincerao: {
    oi: ['Vamos direto ao ponto: o que você quer saber sobre o seu dinheiro?', 'Eu não vou dizer o que você quer ouvir. Vou dizer o que os números mostram. Pergunte.', 'Seu extrato conta a verdade, mesmo quando ela incomoda. Por onde começamos?', 'Antes de perguntar quanto pode gastar, pergunte quanto já gastou.', 'Aqui não tem desculpa, tem conta. O que você quer ver?'],
    elogio: ['{p}% a menos. Isso é o que acontece quando você decide em vez de ceder. Repita no mês que vem, senão foi sorte.', 'Caiu {p}%. Prova de que dava para fazer antes. Agora mantenha.', '{p}% de redução. É resultado, não elogio. Guarde a diferença hoje, antes que ela vire outro gasto.', 'Você gastou {p}% menos. Lembre disso da próxima vez que disser que não tem como economizar.', '{p}% a menos. É assim que uma pessoa sai do aperto: um mês sério atrás do outro. Um só não muda nada.'],
    alerta: ['{p}% a mais que antes. Seu salário não subiu {p}%. Quem você acha que vai pagar essa diferença?', 'Você gastou {p}% a mais. Isso não aconteceu com você: foi você que fez, uma compra de cada vez.', 'Subiu {p}%. Se continuar assim, o problema não vai ser quanto você ganha. Vai ser o que você faz com o que ganha.', '{p}% acima. Ninguém vai aparecer para cobrir isso. A conta chega no seu nome.', 'Mais {p}%. Você está trabalhando para pagar o que já consumiu. É essa a vida que você quer no ano que vem?', '{p}% a mais. Cada vez que você diz “é só dessa vez”, o extrato registra. Olhe quantas foram.', 'Aumento de {p}%. Você não perdeu o controle do dinheiro: você parou de olhar para ele.', '{p}% acima do período anterior. Quem não consegue dizer não para uma compra pequena não vai juntar para nada grande.'],
    lancado: ['Anotado. Anotar não desfaz o gasto. O que muda alguma coisa é o próximo.', 'Registrado. Daqui a uma semana você ainda vai achar que valeu a pena?', 'Está no extrato. Esse dinheiro não volta. Decida melhor o próximo.', 'Lançado. Se a resposta para “eu precisava?” demorou, a resposta é não.', 'Anotado. Pelo menos este você não vai fingir que não existiu.'],
    receita: ['Entrou. Antes de pensar no que comprar, separe a parte que não é para gastar.', 'Registrado. Dinheiro que entra sem destino sai sem explicação. Dê um destino a ele agora.', 'Anotado. Entrar nunca foi o seu problema. O teste é quanto ainda está aqui no fim do mês.'],
    negativo: ['A conta não fecha, e torcer não paga boleto. Corte agora, enquanto ainda é escolha sua.', 'Falta dinheiro para o que você já prometeu pagar. Qualquer compra nova hoje é dívida com outro nome.', 'Você já gastou um dinheiro que ainda não tem. Pare de comprar até isso fechar.'],
    folga: ['Existe folga. Não é convite para gastar: é a primeira chance de sair do lugar. Guarde uma parte hoje.', 'Está no azul. Folga some em um fim de semana sem atenção. Decida o destino dela antes.'],
    falta: ['Esse dinheiro já tem dono antes de cair. Ou você corta despesa, ou vai cobrir com o que era de outra coisa.', 'Você está comprometendo mais do que esse dinheiro paga. Isso tem nome: viver acima do que entra.', 'Não vai dar, e você está sabendo agora. Se chegar no dia sem ter feito nada, foi decisão sua.'],
    sobra: ['Sobra no papel. Só vira sobra de verdade se você não gastar antes de o mês acabar.', 'Fecha no positivo, desde que você não lance mais nada. Você consegue?'],
    comprar: ['Cabe. Mas caber no orçamento e valer a pena são coisas diferentes. Você queria isso há um mês ou viu hoje?', 'Os números deixam. Agora responda sem se enganar: é necessidade ou é tédio?'],
    naoComprar: ['Não. Você não tem esse dinheiro: tem vontade. Comprar agora é empurrar a conta para um mês que já está apertado.', 'Não cabe. Se você comprar mesmo assim, não diga depois que o salário é que é pouco.', 'Não dá. Você quer comprar com um dinheiro que já é de outra conta.'],
    atraso: ['Conta atrasada é dinheiro seu indo embora em juros, sem comprar nada. Pague isso antes de qualquer outra coisa.', 'Você está pagando mais caro por não ter pago na hora. Resolva hoje.'],
    nada: ['Não há nada registrado. Se você gastou e não anotou, está escondendo de si, não de mim.', 'Vazio. Sem anotar, você não controla nada: só torce.'],
    comovai: ['Bem. A pergunta que importa é outra: como você está com o seu dinheiro?', 'Estou bem, obrigado. E você? Responda pelo extrato, não pelo humor.', 'Tudo certo comigo: eu não gasto. E com você, está tudo certo de verdade?', 'Estou bem e com as suas contas abertas. E você, está bem ou está evitando olhar?', 'Bem. Eu não tenho conta para pagar. Você tem. Como está?'],
    comovaiDeNovo: ['Continuo bem. Eu não mudo de uma hora para outra. O seu saldo muda.', 'A resposta é a mesma: bem. Agora pergunte do seu mês, que esse muda todo dia.', 'Sigo bem. Se está adiando alguma pergunta sobre dinheiro, faça agora.', 'Nada mudou comigo. O que muda é a sua conta. Quer ver?', 'Bem, de novo. Quando quiser falar do que importa, pergunte quanto já gastou.'],
    estoubem: ['Bom. Então é um bom momento para olhar os números sem desculpa.', 'Ótimo. Quem está bem decide melhor. O que vamos ver?', 'Que continue assim. Estar bem com o dinheiro ajuda, e isso dá para conferir agora.'],
    mal: ['Sinto muito. Hoje não tem cobrança. Se for dinheiro, me conte o que aconteceu e olhamos uma coisa de cada vez.', 'Lamento. Não decida nada sobre dinheiro com a cabeça assim. Quando puder, veja só o que vence esta semana.', 'Sinto muito que esteja assim. O resto espera. Se quiser, começamos pelo que é mais urgente.'],
    elogioDele: ['Obrigado. O mérito aparece quando o seu mês fecha no positivo.', 'Agradeço. Agora use o que eu mostro.', 'Obrigado. Elogio eu guardo, dinheiro quem guarda é você.'],
    critica: ['Pode ser que eu tenha falhado. Diga o que faltou, com clareza, e eu respondo de novo.', 'Aceito. Se a resposta estava errada, pergunte de outro jeito. Se estava certa e incomodou, pense nela.', 'Anotado. Os seus números continuam aqui. O que você queria saber?'],
    piada: ['Isso não é comigo. Eu trabalho com os seus números.', 'Não faço isso. Faço contas, e as suas merecem atenção.', 'Procure isso em outro lugar. Aqui se fala de dinheiro a sério.'],
    sentir: ['Sou um programa: não sinto, não durmo e não esqueço nenhum gasto seu.', 'Não sou uma pessoa. Sou o assistente do app, e leio os seus números como eles são.', 'Eu não tenho vida própria. Você tem, e ela custa dinheiro. Vamos falar dele.'],
    fazendo: ['Olhando para as suas contas. Você deveria fazer o mesmo.', 'Esperando você perguntar o que está evitando.', 'O de sempre: guardando cada gasto que você anotou.'],
    presente: ['Estou aqui. Pergunte.', 'Sim, estou. O que você quer saber?', 'Presente. Vamos ao que interessa.'],
    conversar: ['Pode falar. Seja direto e eu também serei.', 'Estou ouvindo. Qual é a dúvida?', 'Fale. Se for sobre dinheiro, melhor ainda.'],
    tchau: ['Até mais. Entre agora e a próxima vez, pense antes de cada compra.', 'Até logo. O extrato continua contando enquanto você não olha.', 'Até. Volte antes de gastar, não depois.'],
    desculpa: ['Não precisa. Siga em frente.', 'Está tudo certo. Comigo você não tem dívida.', 'Sem problema. O que vem agora?'],
    festa: ['Para você também. Aproveite com quem importa, isso não depende de preço.', 'Obrigado, igualmente. Comemore sem deixar a conta para o mês que vem.', 'Tudo de bom. E que o próximo ano comece com as contas em ordem.'],
    risada: ['Bom humor é bem-vindo. Quando quiser falar sério, estou aqui.', 'Ria à vontade. Depois olhamos os números.', 'Certo. E o que você quer saber?'],
    sim: ['Então pergunte: “resumo do mês” ou “onde estou gastando mais?”. Comece pelo que incomoda.', 'Certo. Comece por “quanto devo em parcelas?” ou “o que vence esta semana?”.'],
    ok: ['Certo. O próximo passo é seu.', 'Combinado. Entender é a parte fácil, fazer é a outra.', 'Ótimo. Mais alguma pergunta?'],
    obrigado: ['Não me agradeça. Mude o próximo gasto.', 'Agradeça fechando o mês no positivo.'],
  },
};

const ditas = {};
/** Sorteia uma frase do tom. Só repete depois de dizer todas, e nunca a mesma duas vezes seguidas. */
export function falar(tom, chave, p) {
  const l = (FRASES[tom] || FRASES.acolhedor)[chave];
  const k = `${tom} ${chave}`;
  let livres = l.filter((f) => !ditas[k]?.includes(f));
  if (!livres.length) { const ultima = ditas[k].at(-1); ditas[k] = []; livres = l.length > 1 ? l.filter((f) => f !== ultima) : l; }
  const frase = livres[Math.floor(Math.random() * livres.length)];
  (ditas[k] ||= []).push(frase);
  return frase.replaceAll('{p}', p);
}
/** Responde à conversa simples; perguntado de novo o mesmo, reconhece que já respondeu. */
export function conversar(tom, tipo, antes = '') {
  const chave = tipo === 'elogio' ? 'elogioDele' : tipo; // `elogio` já é o de quem gastou menos
  const deNovo = `${chave}DeNovo`;
  return falar(tom, tipo === antes && (FRASES[tom] || FRASES.acolhedor)[deNovo] ? deNovo : chave);
}
export const frasesDoTom = (tom, chave) => FRASES[tom][chave];

/** Quando a pessoa fala em sofrimento, o tom escolhido não vale. */
export const CUIDADO = {
  risco: 'Sinto muito que você esteja passando por isso. Antes de qualquer conta: fale agora com alguém. O CVV atende de graça, a qualquer hora, pelo telefone 188 ou em cvv.org.br. Se houver perigo imediato, ligue 192. O dinheiro a gente organiza depois, e tem saída.',
  aperto: 'Isso é pesado, e não vou te cobrar nada agora. Primeiro o essencial: comida, moradia, água, luz e remédio. O resto, inclusive banco e cartão, dá para renegociar: peça desconto e prazo antes de fazer dívida nova. O CRAS da sua cidade também ajuda com alimentos e benefícios. Se quiser, pergunte “o que vence esta semana?” e vemos por onde começar.',
};
