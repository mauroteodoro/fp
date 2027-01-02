// Os Termos de Uso e a Política de Privacidade. Descrevem o que o app faz de
// verdade: mudou para onde um dado vai, muda aqui também, com uma linha nova em MUDANCAS.
// Trocar só palavras, sem mudar o que vale para a pessoa, não é mudança: não entra lá.
// Cada seção: [título, [parágrafos]]; um parágrafo em lista vira tópicos.

/**
 * O que mudou desde a primeira versão, a mais nova no alto. `versao` é o dia em que passa a
 * valer (AAAA-MM-DD; outra no mesmo dia leva um número no fim). Toda versão nova pede o
 * aceite de novo na entrada (pedido do dono, 31/12/2026); trocar só palavras não entra aqui.
 * Quem é chamado a aceitar vê `oQue` e `porque`, com o caminho até a parte (`texto` e `secao`).
 */
export const MUDANCAS = [
  { versao: '2027-01-02-2', aceite: true, texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Se você ligar "Ensinar o app", pode mandar as perguntas que o app não entendeu. Nomes e valores são trocados no seu aparelho, você vê cada uma antes, e fica só o texto e a semana, por até 90 dias, sem dizer quem mandou.',
    porque: 'Para o app aprender a responder mais, para todos. Começa desligado, e aceitar estes termos não liga.' },
  { versao: '2027-01-02', aceite: true, texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Dá para marcar eventos no Calendário. O Vard guarda o nome, o tipo, o dia e os valores, e eles entram no resumo que o assistente usa quando a pergunta vai para a inteligência artificial da Cloudflare.',
    porque: 'Para prever quanto o evento custa e separar esse dinheiro do que você pode gastar.' },
  { versao: '2027-01-01', aceite: true, texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Dá para lançar pela foto da nota. Ela é lida no seu aparelho e só vai para a inteligência artificial da Cloudflare se você deixar, a cada vez.',
    porque: 'Para você não digitar a compra. Os itens ficam no lançamento; a foto, só se você quiser.' },
  { versao: '2026-12-31-3', aceite: true, texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Dá para criar uma casa compartilhada. Quem mora nela vê as despesas comuns que vocês anotarem lá, e só elas.',
    porque: 'Para quem divide as contas da casa. Só vale para quem cria ou aceita um convite.' },
  { versao: '2026-12-31-2', aceite: true, texto: 'privacidade', secao: 'Que dados o Vard guarda',
    oQue: 'Se você permitir, o Vard conta quantas vezes cada tela e botão é usado, sem dizer quem usou.',
    porque: 'Para saber o que melhorar. Começa desligado e dá para desligar em Ajustes.' },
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
export const mudancasAAceitar = (aceita, mudancas = MUDANCAS) => mudancas.filter((m) => maisNova(m.versao, aceita));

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
      'Ao registrar algo sobre outra pessoa, coloque só o necessário.',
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
    ['Funcionamento e cópias', [
      'Trabalhamos para o app funcionar bem, mas ele depende da internet e de serviços de outras empresas, e pode ter falhas, pausas ou mudanças. Se uma função importante for encerrada, avisaremos com antecedência sempre que possível.',
      'Recomendamos baixar uma cópia dos seus dados de tempos em tempos, em Ajustes, Backup.',
    ]],
    ['Responsabilidade', [
      'Você é responsável pelas informações que registra e pelas decisões que toma com base nelas. Nos limites da lei, não respondemos por prejuízo causado por dado informado errado, por uso contrário a estes termos, por acesso feito com a sua senha ou com o seu aparelho sem falha nossa, nem por decisão tomada só com base em estimativas.',
      'Nada nestes termos retira direitos que a lei garante a você, como os do Código de Defesa do Consumidor, nem a nossa responsabilidade por falhas do serviço.',
    ]],
    ['Encerrar a conta', [
      'Você pode apagar a conta a qualquer momento, em Ajustes, Apagar a conta. Isso apaga os seus registros e não pode ser desfeito.',
      'Podemos suspender ou encerrar uma conta que descumpra estes termos ou coloque outras pessoas em risco. Sempre que possível, avisaremos antes, para você explicar o que houve e baixar os seus dados.',
      'Uma conta suspensa fica congelada: você não entra, mas os seus dados continuam guardados, e pode pedir uma cópia deles pelo nosso e-mail.',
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
    'A pesquisa de público é opcional, começa desligada e não envia nome, e-mail nem valores.',
    'Você pode corrigir, baixar ou apagar os seus dados no próprio app.',
  ],
  secoes: [
    ['Quem cuida dos seus dados', [
      `O controlador dos seus dados, segundo a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018), é ${quem}. O canal para qualquer assunto de privacidade é ${email}.`,
    ]],
    ['Que dados o Vard guarda', [
      [
        'Conta: nome, e-mail, foto (se você usar o Google ou escolher uma) e a data em que aceitou os termos. O Firebase também guarda a data do cadastro e a do último uso. A senha é cuidada pelo Google Firebase e nós não a vemos.',
        'Perfil de trabalho: tipo de contrato (o atual e os anteriores), salário ou ganhos, profissão (se você informar), jornada, cidade, vale, adicionais, dependentes, descontos e regras da empresa.',
        'Finanças: contas, saldos, cartões (apelido, banco, os números finais e o limite), gastos, recebimentos, metas, eventos do Calendário (nome, tipo, dia e valores), conquistas e as ações que você acompanha na Bolsa.',
        'Preferências: o tema, o jeito do assistente falar, se a IA está ligada, se os valores ficam escondidos e se você abre o app com PIN ou biometria, para não se perderem quando você troca de ícone ou de aparelho. O PIN em si não vai.',
        'Comprovantes: as fotos e os PDFs que você anexa.',
        'Foto da nota, só se você usar essa função: a foto ou o PDF é lido no seu aparelho. No lançamento ficam a loja, a data, a hora, os itens, o desconto, a taxa, o total e o número da nota. A foto só fica guardada, como comprovante, se você escolher.',
        'Extratos importados, só se você usar essa função: o arquivo é lido no seu aparelho e não é enviado nem guardado. De cada lançamento que você confirma ficam o valor, a data, o nome do arquivo e o texto que o banco escreveu, sem CPF nem número de conta, para não lançar duas vezes e poder desfazer.',
        'Uso da IA: um código embaralhado da sua conta, o último dia em que você abriu o app e quanto da IA usou nesse dia. Fica na Cloudflare, sem nome, e-mail nem conversa, e é apagado depois de 30 dias sem uso ou quando você apaga a conta.',
        'Contagem de uso, só se você permitir: o dia, o nome da tela ou da ação (por exemplo, "abriu o Extrato" ou "salvou um lançamento falado") e quantas vezes. Fica na Cloudflare, sem nome, e-mail, código da sua conta, valor, descrição nem qualquer texto seu, e é apagada depois de 90 dias. Dá para desligar em Ajustes, em "Contagem de uso anônima".',
        'Problemas e sugestões, só se você mandar: o texto, o tipo do aparelho (iPhone, Android ou computador) e a semana. Fica na Cloudflare, sem nome, e-mail nem código da sua conta. O servidor confere o login só para limitar os envios. Só o responsável lê.',
        'Perguntas para ensinar o app, só se você ligar essa função: as que o app não entendeu, com nomes, bancos, marcas, valores, datas e contatos trocados por palavras como [nome] e [valor]. A troca é feita no seu aparelho e pode deixar passar alguma coisa; por isso você vê cada pergunta e só vai o que você mandar. Ficam na Cloudflare o texto e a semana, sem nome, e-mail nem código da sua conta, por até 90 dias. O servidor confere o login só para limitar os envios. Só o responsável lê.',
        'Casa compartilhada, só se você criar uma ou aceitar um convite: o nome da casa, o nome com que você aparece, as etiquetas de pessoas e pets e cada despesa comum (descrição, valor, dia, quem pagou e quem anotou). Fica na Cloudflare, ligada ao código da sua conta, que os outros moradores não veem. Quando você sai, perde o acesso, e o que anotou continua para quem ficou. Quando a última pessoa sai, tudo é apagado.',
        'Grupos de rateio: o nome do grupo, os nomes que você escrever, os gastos e as fotos de nota. Ficam só na sua conta. As pessoas citadas não recebem nada.',
        'Notificações do banco, só se você ligar essa função: o texto de cada aviso, até você lançar ou ignorar.',
      ],
      'Nunca pedimos senha de banco, número completo de cartão ou código de segurança. Não coloque esses dados em descrições nem em comprovantes.',
      'Alguns registros podem revelar assuntos delicados, como gastos com saúde, doações religiosas ou pensão. Registrar ou não é escolha sua, e usamos isso só para mostrar as suas finanças a você.',
    ]],
    ['O que fica no seu aparelho', [
      'O PIN (guardado embaralhado) e o que o assistente aprendeu com as suas perguntas ficam só no aparelho. O rosto e a digital são conferidos pelo próprio celular; o Vard nunca os recebe.',
      'As últimas 20 conversas com o assistente também ficam só no aparelho, sem criptografia própria. Você apaga quando quiser, no próprio assistente, e elas somem quando você sai ou apaga a conta.',
      'Se você ligar "Ensinar o app", até 20 perguntas já sem nomes nem valores esperam no aparelho até você mandar ou tirar. Elas somem quando você desliga a função, sai ou apaga a conta.',
      'Enquanto você está na conta, o aparelho também guarda uma cópia dos seus dados (nome, e-mail, foto, perfil, salário, metas, eventos, cartões, lançamentos, contas e categorias), para o app abrir mais rápido e funcionar sem internet. Essa cópia não tem criptografia própria e é apagada quando você sai ou apaga a conta. Mudanças que ainda não chegaram ao Firebase ficam no aparelho até serem enviadas, mesmo depois de sair. Em aparelho compartilhado, saia da conta ao terminar, com internet.',
      'O app usa o armazenamento do navegador para funcionar. Não usa cookies de propaganda nem ferramentas que medem o seu comportamento.',
    ]],
    ['Para que usamos e com que base na lei', [
      [
        'Fazer o app funcionar, guardar os seus registros, calcular e responder as suas perguntas: execução do contrato com você (LGPD, art. 7º, V).',
        'Saber quem usa o app, proteger contas e evitar abuso: legítimo interesse (art. 7º, IX).',
        'Pesquisa de público: só com o seu consentimento (art. 7º, I).',
        'Ensinar o app com as perguntas que ele não entendeu: só com o seu consentimento, separado destes termos (art. 7º, I).',
        'Cumprir ordem judicial ou obrigação legal: art. 7º, II e VI.',
      ],
      'Não usamos os seus dados para publicidade e não tomamos decisões automáticas que afetem os seus direitos.',
    ]],
    ['Quem pode acessar', [
      'Seus registros são protegidos por login e não aparecem para outros usuários, com uma exceção: o que você ou outra pessoa anotar numa casa compartilhada aparece para quem mora nela. O responsável pelo Vard administra o banco de dados e, por isso, tem meios técnicos de acessar o que está guardado nele. Esse acesso só deve acontecer para manter o app, corrigir um problema, atender a um pedido seu ou cumprir a lei.',
      'Para saber quem usa o app e cuidar dos acessos, o responsável tem uma tela com o cadastro de cada conta: nome, e-mail, se ele foi confirmado, como a pessoa entra, a data do cadastro e a do último uso. Os seus registros financeiros não aparecem nela. Os outros usuários veem só quantas pessoas usam o Vard, sem nenhum nome.',
      'Não vendemos nem alugamos dados. Eles passam pelas empresas abaixo, que prestam serviço para o app funcionar:',
      [
        'Google (Firebase): login, banco de dados e comprovantes.',
        'Cloudflare: entrega do app, inteligência artificial do assistente, leitura da foto de uma nota quando você deixar, avisos do banco, pesquisa de público, contagem de uso, casa compartilhada, os problemas e sugestões e as perguntas para ensinar o app que você mandar.',
        'Apple, Google, Mozilla ou Microsoft: entrega do número no ícone do app, se você ligar essa função.',
      ],
      'O app também consulta taxas no Banco Central, sem enviar nenhum dado seu.',
      'Se você abrir a Bolsa, em Mercado financeiro, os gráficos são carregados pelo seu aparelho direto da TradingView, uma empresa de fora do Brasil. Ela recebe o endereço IP, o endereço da página e o papel que está no gráfico, e segue a política de privacidade dela. O Vard não envia a ela seu nome, seu e-mail nem seus registros. Os preços da B3 vêm da brapi.dev pelo nosso servidor, e ela não recebe nada seu.',
      'Esses serviços também registram dados técnicos de acesso, como endereço IP e horário, para segurança e funcionamento.',
    ]],
    ['O assistente e a sua voz', [
      'Quando o app não sabe responder sozinho, a sua pergunta segue para a inteligência artificial da Cloudflare com o resumo financeiro necessário: saldos, gastos por categoria, contas a pagar, faturas, metas, eventos marcados e a profissão, se você informou. Seu nome de cadastro e seu e-mail não vão junto. Nomes que você escreveu em perguntas, contas ou lançamentos podem ir.',
      'Se você falar com o assistente ou lançar falando, o áudio vai para a Cloudflare só para virar texto. O Vard não guarda a conversa nem o áudio no servidor (a única exceção são as perguntas que você escolher mandar para ensinar o app), e a Cloudflare informa que não usa esse conteúdo para treinar modelos.',
      'Ensinar o app é opcional, começa desligado e não treina os modelos da Cloudflare: o responsável lê as perguntas e melhora as respostas do próprio app. Ligue ou desligue em Ajustes, Assistente, Ensinar o app.',
      'Para desligar a inteligência artificial: Ajustes, IA no assistente.',
      'No lançamento falado ou ditado, o texto pode voltar à inteligência artificial da Cloudflare quando a descrição ou a observação precisa de correção. Vai só o que você disse, sem saldos nem outros lançamentos.',
      'Quando a foto de uma nota não dá para ler bem no aparelho, o app pergunta se pode mandá-la para a inteligência artificial da Cloudflare. Ela só vai se você deixar, e a pergunta se repete a cada nota. A foto vai inteira, com tudo o que aparece nela, até um CPF impresso. O Vard não guarda essa foto no servidor, e a Cloudflare informa que não guarda nem usa esse conteúdo para treinar modelos.',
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
      'Google e Cloudflare, e a TradingView se você abrir a Bolsa, podem guardar ou processar dados em outros países. Nesses casos, a transferência segue as regras da LGPD e as garantias dos contratos dessas empresas.',
    ]],
    ['Por quanto tempo', [
      'Guardamos os seus dados enquanto a conta existir. Ao apagar um lançamento, ele sai da tela, mas pode continuar nas cópias de segurança da sua conta até elas serem trocadas por outras. Um comprovante tirado de um lançamento também continua guardado na conta.',
      'Quando você apaga a conta, registros, cópias, comprovantes, respostas da pesquisa e o acesso são apagados do Vard. Se você morava numa casa compartilhada, sai dela, e o seu nome é trocado por "Quem saiu" nas despesas que ficam para os outros. Se você usava os avisos do banco, podem restar um código técnico, a contagem e a hora do último envio, sem o texto das notificações. Cópias técnicas do Google e da Cloudflare podem levar mais algum tempo para sair, pelas regras deles.',
      'Os problemas e sugestões ficam até o responsável apagar. Como não guardamos quem mandou, não dá para achar os seus depois nem apagar junto com a conta.',
      'As perguntas para ensinar o app são apagadas em até 90 dias. Como também não guardamos quem mandou, não dá para achar as suas antes disso nem apagar junto com a conta.',
      'Só guardaremos algo além disso se a lei obrigar.',
    ]],
    ['Seus direitos', [
      'A LGPD garante a você confirmar se tratamos os seus dados, acessar, corrigir, levar para outro serviço, pedir que sejam bloqueados ou apagados, saber com quem foram compartilhados, se opor a um uso e retirar um consentimento.',
      [
        'Corrigir: direto nas telas do app.',
        'Baixar: Ajustes, Backup.',
        'Apagar tudo: Ajustes, Apagar a conta.',
        'Retirar a pesquisa: Ajustes, Pesquisa de público.',
        'Parar de ensinar o app: Ajustes, Assistente, Ensinar o app. Isso apaga o que ainda não foi mandado.',
      ],
      `Para o resto, escreva para ${email}. Podemos pedir uma confirmação de que é você e respondemos nos prazos da lei. Você também pode reclamar à Agência Nacional de Proteção de Dados (ANPD), em gov.br/anpd.`,
    ]],
    ['Segurança', [
      'Os dados trafegam por conexão protegida, cada conta exige login e você pode bloquear o app com PIN ou biometria. Nenhum sistema é totalmente seguro. Se acontecer um incidente que possa trazer risco ou dano relevante a você, avisaremos você e a ANPD, como manda a lei.',
    ]],
    ['Menores de idade', [
      'O Vard não é feito para menores de 18 anos. Se soubermos que uma conta é de um menor, ela poderá ser encerrada e os dados, apagados.',
    ]],
    ['Mudanças nesta política', [
      'Quando houver mudança importante, o app avisa antes de você continuar usando. Um uso novo que dependa do seu consentimento só começa se você aceitar.',
    ]],
  ],
};
