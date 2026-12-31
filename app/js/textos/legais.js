// Os Termos de Uso e a Política de Privacidade. Descrevem o que o app faz de
// verdade: mudou para onde um dado vai, muda aqui também, com uma linha nova em MUDANCAS.
// Trocar só palavras, sem mudar o que vale para a pessoa, não é mudança: não entra lá.
// Cada seção: [título, [parágrafos]]; um parágrafo em lista vira tópicos.

/**
 * O que mudou desde a primeira versão, a mais nova no alto. `versao` é o dia em que passa a
 * valer (AAAA-MM-DD; outra no mesmo dia leva um número no fim). `aceite`: a pessoa precisa
 * concordar de novo. Só para mudança importante: dado que passa a ir para outra empresa,
 * uso novo dos dados, obrigação ou preço. As outras ficam só na lista do alto do texto.
 * Quem é chamado a aceitar vê `oQue` e `porque`, com o caminho até a parte (`texto` e `secao`).
 */
export const MUDANCAS = [
  { versao: '2026-12-31-2', aceite: true, texto: 'privacidade', secao: 'Dados fora do Brasil',
    oQue: 'A política agora diz quais empresas recebem cada dado, em que países, por quanto tempo ele fica depois de apagado, todos os seus direitos, as proteções que existem e o que acontece num incidente de segurança.',
    porque: 'Para você saber exatamente o que acontece com os seus dados.' },
  { versao: '2026-12-31-2', aceite: true, texto: 'termos', secao: 'Suporte e disponibilidade',
    oQue: 'Os termos agora dizem como pedir ajuda, que o app não garante funcionar o tempo todo e os cuidados ao registrar dados de outras pessoas.',
    porque: 'Para ficar claro o que você pode esperar do Vard e o que cabe a você.' },
  { versao: '2026-12-31', texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Dá para mandar problemas e sugestões sem se identificar. Fica o texto, o tipo do aparelho e a semana, sem nada que diga quem mandou.',
    porque: 'Para saber o que melhorar no app.' },
  { versao: '2026-12-26', texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Dá para importar o extrato ou a fatura do banco. O arquivo é lido no seu aparelho, sem ser enviado nem guardado.',
    porque: 'Para você lançar os gastos do mês de uma vez.' },
  { versao: '2026-12-25-8', texto: 'privacidade', secao: 'Notificações do banco',
    oQue: 'A leitura das notificações do banco passou a ser só no iPhone. O Vard não usa mais o MacroDroid.',
    porque: 'Para nenhum outro app precisar ler as suas notificações.' },
  { versao: '2026-12-25-7', texto: 'privacidade', secao: 'Quem pode acessar',
    oQue: 'O app mostra a todos quantas pessoas usam o Vard, só o número. O responsável vê a lista de cadastros (nome, e-mail, data e último uso), sem os registros de ninguém.',
    porque: 'Para saber quem usa o app e poder congelar ou apagar um acesso.' },
  { versao: '2026-12-25-6', texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'O servidor conta quanto da IA cada conta usou no dia, sem nome nem e-mail.',
    porque: 'Para dividir a cota por igual e mostrar quanto resta a você.' },
  { versao: '2026-12-25-5', texto: 'privacidade', secao: 'O que fica no seu aparelho',
    oQue: 'Suas últimas 20 conversas com o assistente ficam guardadas no aparelho.',
    porque: 'Para você rever e continuar de onde parou.' },
  { versao: '2026-12-25-4', texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Suas escolhas nos Ajustes (tema, jeito do assistente, Face ID ligado) ficam guardadas na sua conta.',
    porque: 'Para não se perderem quando você troca de ícone ou de aparelho.' },
  { versao: '2026-12-25-2', aceite: true, texto: 'privacidade', secao: 'O assistente e a sua voz',
    oQue: 'Ao lançar falando, o áudio vai para a Cloudflare só para virar texto.',
    porque: 'Para o app entender melhor o que você fala. O áudio não fica guardado.' },
  { versao: '2026-12-25', texto: 'privacidade', secao: 'O que fica no seu aparelho',
    oQue: 'O aparelho guarda uma cópia dos seus dados enquanto você está na conta.',
    porque: 'Para o app abrir mais rápido e funcionar sem internet.' },
];
const PRIMEIRA = '2026-12-24';
export const VERSAO = MUDANCAS[0]?.versao || PRIMEIRA;

const partes = (v) => String(v).split('-').map(Number);
/** A versão `a` é mais nova que `b`? */
const maisNova = (a, b) => { const x = partes(a), y = partes(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export const maior = (a, b) => (!b || (a && maisNova(a, b)) ? a : b) || '';
/** O que mudou depois da versão que a pessoa aceitou e precisa do aceite dela. */
export const mudancasAAceitar = (aceita, mudancas = MUDANCAS) => mudancas.filter((m) => m.aceite && maisNova(m.versao, aceita));

/** Quem responde pelo Vard. Sem nome ou e-mail, aparece "a preencher" e a publicação para (tools/publicar.mjs). O documento (CNPJ ou CPF) é opcional. */
export const RESPONSAVEL = { nome: 'Mauro Teodoro dos Santos Júnior', documento: '', email: 'mauroteojunior@gmail.com' };

const quem = [RESPONSAVEL.nome || '[a preencher: nome do responsável]', RESPONSAVEL.documento].filter(Boolean).join(', ');
const email = RESPONSAVEL.email || '[a preencher: e-mail de contato]';

export const TERMOS = {
  titulo: 'Termos de Uso',
  resumo: [
    'O Vard ajuda você a organizar o seu dinheiro. Ele não é banco e não movimenta nada.',
    'Salário, projeções e respostas do assistente são estimativas. Confira antes de decidir.',
    'O que você registra é seu. Dá para baixar uma cópia ou apagar a conta quando quiser.',
    'O Vard é para maiores de 18 anos.',
    'O suporte é por e-mail. O app pode ter falhas ou pausas.',
  ],
  secoes: [
    ['Quem oferece o Vard', [
      `O Vard é oferecido por ${quem}, que nestes termos aparece como "nós". Para falar com a gente, escreva para ${email}.`,
    ]],
    ['Quando estes termos valem', [
      'Ao criar uma conta ou entrar com o Google, você concorda com estes Termos de Uso e confirma que leu a Política de Privacidade. Guardamos na sua conta a data e a versão que você aceitou.',
      'Se você não concorda, não crie a conta. Se já criou, pode apagá-la em Ajustes.',
    ]],
    ['O que o Vard faz', [
      'O Vard é uma ferramenta de organização financeira pessoal. Nele você registra contas, cartões, gastos, recebimentos, metas e comprovantes, simula o salário e vê projeções dos próximos meses.',
    ]],
    ['O que o Vard não é', [
      [
        'Não é banco, corretora nem instituição de pagamento. Não guarda dinheiro, não faz pagamentos nem transferências.',
        'Não se conecta às suas contas e nunca pede senha de banco. Os saldos são os que você informa e podem ser diferentes dos reais.',
        'Não dá consultoria financeira, de investimentos, contábil, trabalhista ou jurídica.',
        'Não é parceiro dos bancos que aparecem no app. Nomes, logos e desenhos de cartões pertencem aos seus donos e servem só para você reconhecer as suas contas.',
      ],
    ]],
    ['Cálculos são estimativas', [
      'O simulador de salário, férias, 13º e descontos usa as regras gerais e os dados que você informa. Acordos coletivos, regras da empresa e mudanças na lei podem alterar o resultado. O que vale é o holerite e os documentos oficiais.',
      'Projeções, "quanto pode gastar", metas e investimentos também são estimativas e não garantem resultado.',
    ]],
    ['O assistente', [
      'O assistente pode usar inteligência artificial e pode errar. Confira as respostas antes de tomar uma decisão. Nenhum lançamento preparado por ele é salvo sem a sua confirmação.',
      'A inteligência artificial pode ser desligada em Ajustes.',
    ]],
    ['Sua conta', [
      'Para usar o Vard você precisa ter 18 anos ou mais e informar dados verdadeiros. A conta é pessoal.',
      'Cuide da sua senha e do acesso ao seu aparelho. O PIN e a biometria do Vard bloqueiam a tela do app naquele aparelho; não substituem o bloqueio do próprio celular. Se desconfiar que alguém entrou na sua conta, troque a senha e avise a gente.',
    ]],
    ['O que você registra', [
      'Os dados e os comprovantes que você coloca no Vard continuam sendo seus. Você nos autoriza a guardá-los e processá-los só para o app funcionar para você, como explica a Política de Privacidade.',
      'Ao anotar algo sobre outra pessoa, como um nome, a divisão de uma conta ou um comprovante em que ela aparece:',
      [
        'registre só o necessário para as suas finanças;',
        'evite CPF, endereço, número de conta, dados de saúde e qualquer outra informação delicada dela;',
        'só anexe um comprovante de outra pessoa se você puder guardá-lo, e não use o Vard para vigiar ou expor alguém.',
      ],
      'Você responde pelos dados de outras pessoas que decidir registrar. Se uma delas pedir, apague o que for sobre ela.',
    ]],
    ['Uso correto', [
      'Ao usar o Vard, você concorda em não:',
      [
        'usar o app para atividade ilegal ou para enganar alguém;',
        'tentar entrar na conta ou nos dados de outra pessoa;',
        'atacar, sobrecarregar ou burlar as proteções do app;',
        'copiar, revender ou criar um produto a partir do código ou do visual do Vard sem autorização por escrito.',
      ],
    ]],
    ['Marca e código', [
      'O nome, o visual, os textos e o código do Vard são protegidos por lei. Você recebe o direito de usar o app, pessoal e que não pode ser transferido, enquanto tiver a conta.',
    ]],
    ['Preço', [
      'Hoje o Vard é gratuito. Se um dia houver plano ou função paga, você será avisado antes e nada será cobrado sem você contratar.',
    ]],
    ['Suporte e disponibilidade', [
      `O suporte é por e-mail, em ${email}, ou em Ajustes, Problema ou sugestão. O envio por essa tela é anônimo e, por isso, não recebe resposta. Se quiser resposta, use o e-mail.`,
      'Respondemos em [PREENCHER: prazo de resposta do suporte, sugestão: até 5 dias úteis].',
      'Trabalhamos para o app funcionar bem, mas não garantimos que ele fique disponível o tempo todo. Ele depende da internet e de serviços de outras empresas, e pode ter falhas, pausas ou mudanças. Se uma função importante for encerrada, avisaremos com antecedência sempre que possível.',
      'Recomendamos baixar uma cópia dos seus dados de tempos em tempos, em Ajustes, Backup.',
      'Nada disso tira os direitos que a lei garante a você como consumidor.',
    ]],
    ['Responsabilidade', [
      'Você é responsável pelas informações que registra e pelas decisões que toma com base nelas. Nos limites da lei, não respondemos por prejuízo causado por dado informado errado, por uso contrário a estes termos, por acesso feito com a sua senha ou com o seu aparelho sem falha nossa, nem por decisão tomada só com base em estimativas.',
      'Nada nestes termos retira direitos que a lei garante a você, como os do Código de Defesa do Consumidor, nem a nossa responsabilidade por falhas do serviço.',
    ]],
    ['Encerrar a conta', [
      'Você pode apagar a conta a qualquer momento, em Ajustes, Apagar a conta. Isso apaga os seus registros e não pode ser desfeito.',
      'Podemos suspender ou encerrar uma conta que descumpra estes termos ou coloque outras pessoas em risco. Sempre que possível, avisaremos antes, para você explicar o que houve e baixar os seus dados.',
      'Uma conta suspensa fica congelada: você não entra, mas os seus dados continuam guardados. Pelo nosso e-mail você pode pedir uma cópia deles ou a exclusão. O prazo máximo de guarda está na Política de Privacidade.',
    ]],
    ['Mudanças nestes termos', [
      'Quando houver mudança importante, o app avisa e pede o seu aceite de novo. A data da versão atual fica no alto desta página.',
    ]],
    ['Lei e foro', [
      'Valem as leis brasileiras. Qualquer questão pode ser levada à Justiça da cidade onde você mora. Antes, escreva para a gente: queremos resolver.',
    ]],
  ],
};

export const PRIVACIDADE = {
  titulo: 'Política de Privacidade',
  resumo: [
    'Usamos os seus dados para o app funcionar. Não vendemos, não mostramos anúncios e não rastreamos você.',
    'Os registros ficam no Firebase, do Google. O responsável pelo Vard administra esse banco de dados e tem meios técnicos de acessá-los.',
    'O assistente usa inteligência artificial da Cloudflare. Dá para desligar.',
    'Os dados podem ser guardados ou processados fora do Brasil, principalmente nos Estados Unidos.',
    'A pesquisa de público é opcional, começa desligada e não envia nome, e-mail nem valores.',
    'Você pode corrigir, baixar ou apagar os seus dados no próprio app.',
  ],
  secoes: [
    ['Quem cuida dos seus dados', [
      `O controlador dos seus dados, segundo a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018), é ${quem}, pessoa que criou e mantém o Vard. [PREENCHER: CPF ou CNPJ e endereço, só se decidir formalizar; se não, apagar este trecho]`,
      `O canal para qualquer assunto de privacidade, inclusive com o encarregado, é ${email}.`,
    ]],
    ['Que dados o Vard guarda', [
      [
        'Conta: nome, e-mail, foto (se você usar o Google ou escolher uma) e a data em que aceitou os termos. O Firebase também guarda a data do cadastro e a do último uso. A senha é cuidada pelo Google Firebase e nós não a vemos.',
        'Perfil de trabalho: tipo de contrato (o atual e os anteriores), salário ou ganhos, profissão (se você informar), jornada, cidade, vale, adicionais, dependentes, descontos e regras da empresa.',
        'Finanças: contas, saldos, cartões (apelido, banco, os números finais e o limite), gastos, recebimentos, metas, conquistas e as ações que você acompanha na Bolsa.',
        'Preferências: o tema, o jeito do assistente falar, se a IA está ligada, se os valores ficam escondidos e se você abre o app com PIN ou biometria, para não se perderem quando você troca de ícone ou de aparelho. O PIN em si não vai.',
        'Comprovantes: as fotos e os PDFs que você anexa.',
        'Extratos importados, só se você usar essa função: o arquivo é lido no seu aparelho e não é enviado nem guardado. De cada lançamento que você confirma ficam o valor, a data, o nome do arquivo e o texto que o banco escreveu, sem CPF nem número de conta, para não lançar duas vezes e poder desfazer.',
        'Uso da IA: um código embaralhado da sua conta, o último dia em que você abriu o app e quanto da IA usou nesse dia. Fica na Cloudflare, sem nome, e-mail nem conversa, e é apagado depois de 30 dias sem uso ou quando você apaga a conta.',
        'Problemas e sugestões, só se você mandar: o texto, o tipo do aparelho (iPhone, Android ou computador) e a semana. Fica na Cloudflare, sem nome, e-mail nem código da sua conta. O servidor confere o login só para limitar os envios. Só o responsável lê.',
        'Notificações do banco, só se você ligar essa função: o texto de cada aviso, até você lançar ou ignorar.',
      ],
      'Nunca pedimos senha de banco, número completo de cartão ou código de segurança. Não coloque esses dados em descrições nem em comprovantes.',
      'Alguns registros podem revelar assuntos delicados, como gastos com saúde, doações religiosas ou pensão. Registrar ou não é escolha sua, e usamos isso só para mostrar as suas finanças a você.',
    ]],
    ['Dados de outras pessoas', [
      'Nomes em lançamentos, divisões de gastos e comprovantes podem trazer dados de outras pessoas. Registre só o necessário, evite CPF, endereço, número de conta e informações de saúde delas, e apague se a pessoa pedir.',
      `Essas pessoas também podem escrever para ${email} sobre os próprios dados.`,
    ]],
    ['O que fica no seu aparelho', [
      'O PIN (guardado embaralhado) e o que o assistente aprendeu com as suas perguntas ficam só no aparelho. O rosto e a digital são conferidos pelo próprio celular; o Vard nunca os recebe.',
      'As últimas 20 conversas com o assistente também ficam só no aparelho, sem criptografia própria. Você apaga quando quiser, no próprio assistente, e elas somem quando você sai ou apaga a conta.',
      'Enquanto você está na conta, o aparelho também guarda uma cópia dos seus dados (nome, e-mail, foto, perfil, salário, metas, cartões, lançamentos, contas e categorias), para o app abrir mais rápido e funcionar sem internet. Essa cópia não tem criptografia própria e é apagada quando você sai ou apaga a conta. Mudanças que ainda não chegaram ao Firebase ficam no aparelho até serem enviadas, mesmo depois de sair. Em aparelho compartilhado, saia da conta ao terminar, com internet.',
      'O próprio Vard não cria cookies. Ele usa só o armazenamento do navegador, necessário para funcionar:',
      [
        'Login: o Firebase guarda no aparelho o que mantém você na conta.',
        'Armazenamento local e da sessão: preferências, PIN embaralhado, conversas, aceite e marcas como a data da última cópia.',
        'Banco local do navegador: a cópia dos seus dados.',
        'Cache do app: os arquivos do Vard, para abrir sem internet.',
      ],
      'Ao entrar com o Google, e no gráfico da TradingView, essas empresas podem usar cookies próprios nas janelas delas.',
      'Não há cookies de propaganda nem ferramentas que medem o seu uso, e o Vard não envia relatórios de erro. A Cloudflare pode receber do navegador um aviso técnico quando a conexão com o app falha.',
    ]],
    ['Para que usamos e com que base na lei', [
      [
        'Fazer o app funcionar, guardar os seus registros, calcular e responder as suas perguntas: execução do contrato com você (LGPD, art. 7º, V).',
        'Saber quem usa o app, proteger contas e evitar abuso: legítimo interesse (art. 7º, IX).',
        'Pesquisa de público: só com o seu consentimento (art. 7º, I).',
        'Cumprir ordem judicial ou obrigação legal: art. 7º, II e VI.',
      ],
      'Não usamos os seus dados para publicidade e não tomamos decisões automáticas que afetem os seus direitos.',
    ]],
    ['Quem pode acessar', [
      'Seus registros são protegidos por login e não aparecem para outros usuários. O responsável pelo Vard administra o banco de dados e, por isso, tem meios técnicos de acessar o que está guardado nele. Esse acesso só deve acontecer para manter o app, corrigir um problema, atender a um pedido seu ou cumprir a lei.',
      'Para saber quem usa o app e cuidar dos acessos, o responsável tem uma tela com o cadastro de cada conta: nome, e-mail, se ele foi confirmado, como a pessoa entra, a data do cadastro e a do último uso. Os seus registros financeiros não aparecem nela. Os outros usuários veem só quantas pessoas usam o Vard, sem nenhum nome.',
      'Não vendemos nem alugamos dados. Eles passam pelas empresas abaixo, que prestam serviço para o app funcionar:',
      [
        'Autenticação: Google (Firebase Authentication), que cuida do login, da senha e dos e-mails de confirmação e de senha nova.',
        'Banco de dados: Google (Cloud Firestore), onde ficam os registros e os comprovantes com as fotos.',
        'Hospedagem: Cloudflare, que entrega o app e roda o nosso servidor (avisos do banco, pesquisa de público, contagem de uso da IA e problemas e sugestões). O Google entrega as partes do Firebase que o app carrega.',
        'Inteligência artificial: Cloudflare (Workers AI), que recebe o texto e o áudio do assistente. Os comprovantes e as fotos não vão para a IA.',
        'Cotações: brapi.dev para os preços da Bolsa, pedidos pelo nosso servidor sem nenhum dado seu; TradingView para os gráficos; Banco Central do Brasil para as taxas.',
        'Número no ícone do app, se você ligar essa função: Apple, Google, Mozilla ou Microsoft, conforme o seu aparelho.',
        'E-mail de contato: o que você escrever para nós fica no Gmail, do Google.',
      ],
      'Nas taxas do Banco Central e nos gráficos da TradingView, o pedido sai direto do seu aparelho, e quem recebe vê o seu endereço IP. A TradingView também recebe o endereço da página e o papel do gráfico, e segue a política de privacidade dela. O Vard não envia a ela seu nome, seu e-mail nem seus registros.',
      'Esses serviços também registram dados técnicos de acesso, como endereço IP e horário, para segurança e funcionamento. O nosso servidor não guarda registros de acesso próprios.',
    ]],
    ['O assistente e a sua voz', [
      'Quando o app não sabe responder sozinho, a sua pergunta segue para a inteligência artificial da Cloudflare com o resumo financeiro necessário: saldos, gastos por categoria, contas a pagar, faturas, metas e a profissão, se você informou. Seu nome de cadastro e seu e-mail não vão junto. Nomes que você escreveu em perguntas, contas ou lançamentos podem ir.',
      'Se você falar com o assistente ou lançar falando, o áudio vai para a Cloudflare só para virar texto. O Vard não guarda a conversa nem o áudio no servidor, e a Cloudflare informa que não usa esse conteúdo para treinar modelos.',
      'Para desligar a inteligência artificial: Ajustes, IA no assistente.',
      'No lançamento falado ou ditado, o texto pode voltar à inteligência artificial da Cloudflare quando a descrição ou a observação precisa de correção. Vai só o que você disse, sem saldos nem outros lançamentos.',
      'Sem internet, com a inteligência artificial desligada ou no ditado do teclado, quem transforma a fala em texto é o seu navegador ou o teclado do celular, pelas regras de quem os fabrica.',
    ]],
    ['Notificações do banco', [
      'Só no iPhone: se você ligar essa função, o app Atalhos manda ao Vard o texto das notificações que você escolher. O texto passa pela Cloudflare, fica no Firebase à espera da sua confirmação e é apagado quando você lança ou ignora. Mensagens que parecem propaganda ficam separadas e são apagadas depois de 7 dias, na próxima vez que você abrir o app. Na Cloudflare ficam só o endereço de aviso do aparelho, a contagem e a hora do último envio.',
      'Dá para desligar em Ajustes, Notificações do banco.',
    ]],
    ['Pesquisa de público', [
      'É um convite separado, que você pode aceitar ou não, sem perder nada do app. Pergunta situação de trabalho, empresa e cargo, ramo, faixa de idade, cidade e como você usa o Vard. Todas as perguntas podem ficar em branco. Nenhuma pede valor.',
      'As respostas ficam fora da sua conta, sem nome nem e-mail e separadas umas das outras, cada uma com um código que só permite ao servidor encontrá-la quando você quiser mudar ou retirar. O responsável pelo Vard vê totais, e uma resposta só aparece neles quando pelo menos 5 pessoas deram a mesma.',
      'Usamos os totais para conhecer o público e melhorar o app. Você pode mudar ou retirar as respostas quando quiser, em Ajustes, Pesquisa de público.',
    ]],
    ['Dados fora do Brasil', [
      'Parte do tratamento acontece fora do Brasil:',
      [
        'Login (Firebase Authentication): só em centros de dados dos Estados Unidos.',
        'Banco de dados e comprovantes (Cloud Firestore): [PREENCHER: região do banco, vista no painel do Firebase, por exemplo "Estados Unidos" ou "São Paulo, Brasil"]. O Google também pode tratar dados em outros países onde ele ou os fornecedores dele têm instalações.',
        'App, servidor e inteligência artificial (Cloudflare): na rede mundial da Cloudflare. O texto e o áudio do assistente podem ser processados em qualquer país dessa rede, inclusive fora do Brasil.',
        'TradingView, só se você abrir os gráficos, e o serviço de número no ícone, só se você ligar: fora do Brasil.',
      ],
      'Essas transferências são necessárias para prestar o serviço que você pediu (LGPD, art. 33, IX, com o art. 7º, V). Google e Cloudflare também assumem obrigações de proteção de dados nos contratos deles, e o Google publica cláusulas-padrão aprovadas pela ANPD (art. 33, II).',
      'Se você não quiser que o texto e o áudio do assistente sejam enviados à inteligência artificial, desligue em Ajustes, IA no assistente.',
    ]],
    ['Por quanto tempo', [
      'Guardamos os seus dados enquanto a conta existir. Ao apagar um lançamento, ele sai da tela, mas pode continuar nas cópias de segurança da sua conta (até 10) até elas serem trocadas por outras. Um comprovante tirado de um lançamento também continua guardado na conta.',
      'Quando você apaga a conta, registros, cópias, comprovantes, respostas da pesquisa e o acesso são apagados do Vard na hora. Depois disso:',
      [
        'Google: pode levar até 180 dias para os dados saírem também dos sistemas e das cópias de segurança dele. Os registros de IP do login ficam por algumas semanas.',
        'Cloudflare: o que estava no nosso servidor (pesquisa, contagem da IA, avisos) ainda pode ser recuperado por até 30 dias. O texto e o áudio enviados à IA não são guardados depois da resposta, salvo exceções limitadas da Cloudflare, como obrigação legal.',
        'Se você usava os avisos do banco, podem restar um código técnico, a contagem e a hora do último envio, sem o texto das notificações.',
      ],
      'Hoje nenhuma lei nos obriga a guardar os seus registros depois que você apaga a conta. Se houver ordem judicial ou uma obrigação legal nova, guardamos só o necessário, pelo prazo que ela mandar. O registro de um incidente de segurança fica guardado por 5 anos, como manda a ANPD.',
      'Conta suspensa: os dados ficam guardados por no máximo [PREENCHER: prazo máximo, sugestão: 6 meses] e depois são apagados. Você pode pedir a exclusão antes.',
      'Os problemas e sugestões ficam por até [PREENCHER: prazo, sugestão: 12 meses]. Como não guardamos quem mandou, não dá para achar os seus depois nem apagar junto com a conta.',
      'As mensagens que você manda para o nosso e-mail ficam por até [PREENCHER: prazo, sugestão: 2 anos].',
    ]],
    ['Seus direitos', [
      'A LGPD (art. 18) garante a você, a qualquer momento:',
      [
        'saber se tratamos os seus dados e ter acesso a eles;',
        'corrigir dados incompletos, errados ou desatualizados;',
        'pedir a anonimização, o bloqueio ou a eliminação do que for desnecessário, excessivo ou tratado fora da lei;',
        'levar os seus dados para outro serviço (portabilidade);',
        'apagar os dados tratados com o seu consentimento;',
        'saber com quem os seus dados foram compartilhados;',
        'saber que pode não consentir e o que acontece se não consentir;',
        'retirar um consentimento e se opor a um uso que descumpra a lei;',
        'pedir a revisão de uma decisão tomada só por máquina (art. 20). O Vard não toma decisões que afetem os seus direitos.',
      ],
      'O consentimento só é pedido para a pesquisa de público. Se você não aceitar, ou retirar depois, o app continua igual.',
      'Muita coisa você faz sozinho:',
      [
        'Corrigir: direto nas telas do app.',
        'Baixar: Ajustes, Backup.',
        'Apagar tudo: Ajustes, Apagar a conta.',
        'Retirar a pesquisa: Ajustes, Pesquisa de público.',
      ],
      `Para o resto, escreva para ${email}. Respondemos em até 15 dias. A confirmação simples de que tratamos os seus dados sai assim que possível.`,
      'Para confirmar que é você, o pedido deve sair do e-mail da sua conta, ou você responde a uma mensagem que mandarmos para ele. Se você não tiver mais esse e-mail, pedimos informações que só o dono da conta saberia. Nunca pedimos a sua senha.',
      'Você também pode reclamar à Agência Nacional de Proteção de Dados (ANPD), em gov.br/anpd.',
    ]],
    ['Segurança', [
      'O que existe hoje:',
      [
        'conexão protegida (HTTPS) entre o aparelho e os serviços;',
        'login do Firebase em cada conta, com a senha cuidada pelo Google;',
        'regras no banco de dados para cada conta ver só os próprios registros;',
        'as funções do responsável conferidas no servidor, e as chaves guardadas só nele;',
        'bloqueio opcional da tela do app por PIN ou biometria.',
      ],
      'O que não existe: os registros não têm criptografia de ponta a ponta, o responsável tem meios técnicos de acessá-los, o login não pede uma segunda etapa de confirmação e o PIN protege só a tela, não os dados. Nenhum sistema é totalmente seguro.',
    ]],
    ['Se houver um incidente de segurança', [
      'Vamos conter o problema, apurar o que foi afetado e corrigir a falha.',
      'Se o incidente puder trazer risco ou dano relevante, avisaremos a ANPD e as pessoas afetadas em até 3 dias úteis depois de sabermos dele, como manda a Resolução CD/ANPD nº 15/2024. O aviso vai para o e-mail da conta e, quando possível, aparece no app, dizendo o que aconteceu, quais dados foram atingidos, os riscos, o que já fizemos e o que você pode fazer.',
    ]],
    ['Menores de idade', [
      'O Vard não é feito para menores de 18 anos. Se soubermos que uma conta é de um menor, ela poderá ser encerrada e os dados, apagados.',
    ]],
    ['Mudanças nesta política', [
      'Quando houver mudança importante, o app avisa antes de você continuar usando. Um uso novo que dependa do seu consentimento só começa se você aceitar.',
    ]],
  ],
};
