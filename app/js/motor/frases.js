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
    obrigado: ['Não me agradeça. Mude o próximo gasto.', 'Agradeça fechando o mês no positivo.'],
  },
};

const ultima = {};
/** Sorteia uma frase do tom, sem repetir a anterior. */
export function falar(tom, chave, p) {
  const l = (FRASES[tom] || FRASES.acolhedor)[chave];
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && l[i] === ultima[chave]) i = (i + 1) % l.length;
  ultima[chave] = l[i];
  return l[i].replaceAll('{p}', p);
}
export const frasesDoTom = (tom, chave) => FRASES[tom][chave];

/** Quando a pessoa fala em sofrimento, o tom escolhido não vale. */
export const CUIDADO = {
  risco: 'Sinto muito que você esteja passando por isso. Antes de qualquer conta: fale agora com alguém. O CVV atende de graça, a qualquer hora, pelo telefone 188 ou em cvv.org.br. Se houver perigo imediato, ligue 192. O dinheiro a gente organiza depois, e tem saída.',
  aperto: 'Isso é pesado, e não vou te cobrar nada agora. Primeiro o essencial: comida, moradia, água, luz e remédio. O resto, inclusive banco e cartão, dá para renegociar: peça desconto e prazo antes de fazer dívida nova. O CRAS da sua cidade também ajuda com alimentos e benefícios. Se quiser, pergunte “o que vence esta semana?” e vemos por onde começar.',
};
