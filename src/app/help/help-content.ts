export interface HelpLink {
  label: string;
  route: string;
  adminOnly?: boolean;
}

export interface NewsEntry {
  id: string;
  date: string;
  title: string;
  text: string;
  link?: HelpLink;
}

export interface HelpArticle {
  id: string;
  title: string;
  keywords: string;
  steps: string[];
  link?: HelpLink;
}

export const NEWS: NewsEntry[] = [
  {
    id: 'fiado-em-partes',
    date: '2026-12-17',
    title: 'Receber o fiado em partes',
    text: 'O cliente pode pagar só parte do que deve. Na tela de receber, digite o valor: o resto continua em aberto, e o valor abate das vendas mais antigas primeiro.',
    link: { label: 'Ver devedores', route: '/debtors' },
  },
  {
    id: 'cadastro-de-clientes',
    date: '2026-12-17',
    title: 'Cadastro de clientes',
    text: 'Os clientes do fiado viraram um cadastro, com telefone e CPF. No caixa, o F1 identifica o cliente e mostra quanto ele deve, com o botão para receber.',
    link: { label: 'Ver clientes', route: '/clientes' },
  },
  {
    id: 'fiado-com-pin',
    date: '2026-12-17',
    title: 'Fiado com a liberação do gerente',
    text: 'Quem usa a liberação do gerente pode exigir o PIN para o operador vender no fiado. O fiado recebido em dinheiro também passou a contar no fechamento do caixa.',
    link: { label: 'Liberações do caixa', route: '/liberacoes', adminOnly: true },
  },
  {
    id: 'varias-lojas',
    date: '2026-12-16',
    title: 'Várias lojas na mesma conta',
    text: 'Abra outras lojas na mesma conta e troque de uma para outra sem sair. Cada loja tem o seu plano, os seus produtos e o seu caixa.',
    link: { label: 'Minhas lojas', route: '/lojas', adminOnly: true },
  },
  {
    id: 'curva-abc',
    date: '2026-12-16',
    title: 'Curva ABC e resultado do período',
    text: 'Nos relatórios, veja quais produtos trazem mais faturamento e o lucro bruto do período. O custo dos produtos fica visível só para o administrador.',
    link: { label: 'Abrir relatórios', route: '/sales-report', adminOnly: true },
  },
  {
    id: 'liberacao-do-gerente',
    date: '2026-12-16',
    title: 'Liberação do gerente com PIN',
    text: 'Desconto acima do limite e retirada de item do carrinho podem pedir o PIN de 6 números de um gerente. Cada gerente cria o próprio PIN.',
    link: { label: 'Liberações do caixa', route: '/liberacoes', adminOnly: true },
  },
  {
    id: 'promocoes',
    date: '2026-12-16',
    title: 'Promoções programadas',
    text: 'Programe promoções com dia e hora para começar e acabar. O caixa e o cardápio online aplicam sozinhos, sem precisar mudar o preço do produto.',
    link: { label: 'Abrir promoções', route: '/promocoes', adminOnly: true },
  },
  {
    id: 'venda-sem-internet',
    date: '2026-12-15',
    title: 'Venda sem internet',
    text: 'Se a internet cair, o caixa continua vendendo. As vendas ficam guardadas no computador e entram sozinhas quando a conexão volta, com a hora e o preço da venda.',
  },
  {
    id: 'encomendas',
    date: '2026-12-14',
    title: 'Encomendas com data marcada no delivery',
    text: 'No cardápio online, o cliente pode escolher o dia e a hora para receber ou retirar. As encomendas ficam separadas até o dia.',
    link: { label: 'Abrir delivery', route: '/delivery' },
  },
  {
    id: 'plano-anual',
    date: '2026-12-08',
    title: 'Plano anual com 2 meses grátis',
    text: 'No plano anual você paga 10 mensalidades e usa 12 meses.',
    link: { label: 'Ver assinatura', route: '/billing', adminOnly: true },
  },
  {
    id: 'saida-por-produto',
    date: '2026-12-07',
    title: 'Saída de estoque por produto',
    text: 'Nos relatórios, veja quanto saiu de cada produto no período, para planejar a próxima compra.',
    link: { label: 'Abrir relatórios', route: '/sales-report', adminOnly: true },
  },
];

export const ARTICLES: HelpArticle[] = [
  {
    id: 'abrir-fechar-caixa',
    title: 'Abrir e fechar o caixa',
    keywords: 'turno troco sangria suprimento conferência gaveta',
    steps: [
      'Na Frente de Caixa, clique em Abrir caixa e informe o troco que está na gaveta.',
      'Durante o dia, use Suprimento para colocar dinheiro e Sangria para tirar.',
      'Para fechar, clique em Fechar caixa, conte as notas e moedas e informe o valor.',
      'O administrador vê a conferência de cada turno, com a sobra ou a falta, na tela Caixas.',
    ],
    link: { label: 'Abrir a Frente de Caixa', route: '/pdv' },
  },
  {
    id: 'vender',
    title: 'Fazer uma venda',
    keywords: 'código de barras busca quantidade pagamento troco dinheiro cartão pix',
    steps: [
      'Leia o código de barras ou digite o nome do produto e aperte Enter.',
      'F2 muda a quantidade ou o peso do último item. Delete remove o item selecionado.',
      'Escolha a forma de pagamento: F4 dinheiro, F7 crédito, F8 débito, F9 Pix e F10 crediário.',
      'Dá para dividir o pagamento em mais de uma forma. No dinheiro, o caixa calcula o troco.',
    ],
    link: { label: 'Abrir a Frente de Caixa', route: '/pdv' },
  },
  {
    id: 'fiado',
    title: 'Vender e receber no fiado',
    keywords: 'crediário devedores receber dívida parte cliente caderno',
    steps: [
      'Na venda, escolha Crediário (F10) e informe o nome e o telefone do cliente, ou identifique o cliente antes com o F1.',
      'Para receber, aperte F1 no caixa, escolha o cliente e clique em Receber. Também dá para receber pela tela Devedores.',
      'Se o cliente pagar só uma parte, digite o valor recebido. O resto continua em aberto.',
      'O fiado recebido entra no fechamento do caixa de quem recebeu.',
    ],
    link: { label: 'Ver devedores', route: '/debtors' },
  },
  {
    id: 'clientes',
    title: 'Cadastro de clientes',
    keywords: 'cliente telefone cpf cnpj buscar excluir',
    steps: [
      'Na tela Clientes, busque por nome, telefone ou CPF, mesmo sem acento.',
      'Clique em Novo cliente para cadastrar. Quem vende no fiado é cadastrado sozinho na venda.',
      'Só o administrador exclui um cliente, e só quando ele não tem fiado em aberto.',
    ],
    link: { label: 'Ver clientes', route: '/clientes' },
  },
  {
    id: 'produtos',
    title: 'Cadastrar produtos e importar planilha',
    keywords: 'produto estoque preço custo planilha csv xlsx excel importar',
    steps: [
      'Na tela Produtos, cadastre o produto com código de barras, preço e estoque.',
      'Para cadastrar muitos de uma vez, importe uma planilha CSV ou Excel. Você confere tudo na tela antes de salvar.',
      'Cada venda baixa o estoque sozinha, e o caixa avisa quando um produto está acabando.',
    ],
    link: { label: 'Abrir produtos', route: '/products' },
  },
  {
    id: 'liberacao',
    title: 'Liberação do gerente (PIN)',
    keywords: 'pin gerente desconto limite fiado retirar item cancelar operador',
    steps: [
      'Em Usuários, abra Liberações do caixa. Cada administrador cria o próprio PIN de 6 números.',
      'Ligue a liberação e escolha o que pede o PIN: desconto acima do limite, venda no fiado e retirada de item.',
      'Quando o operador precisar, o caixa pede o PIN de um gerente na hora.',
      'Sem internet não dá para conferir o PIN: o operador fica sem vender no fiado, e a venda com desconto fica para conferir.',
    ],
    link: { label: 'Liberações do caixa', route: '/liberacoes', adminOnly: true },
  },
  {
    id: 'delivery',
    title: 'Delivery e cardápio online',
    keywords: 'pedido cardápio whatsapp entrega retirada encomenda',
    steps: [
      'Em Delivery, abra a Configuração, ligue o delivery e informe o WhatsApp da loja.',
      'Em Produtos, marque o que aparece no cardápio. O link do cardápio fica na tela de delivery.',
      'O pedido chega na tela de delivery: aceite, marque quando sair para entrega e conclua.',
      'Ao concluir, o pedido vira venda no caixa, com baixa no estoque.',
    ],
    link: { label: 'Abrir delivery', route: '/delivery' },
  },
  {
    id: 'sem-internet',
    title: 'Vender sem internet',
    keywords: 'offline conexão caiu sem internet',
    steps: [
      'Se a internet cair, continue vendendo normalmente.',
      'As vendas ficam guardadas no computador e entram sozinhas quando a conexão volta.',
      'Sem internet não dá para emitir NFC-e nem gerar o Pix integrado. Receba em dinheiro ou no cartão.',
    ],
  },
  {
    id: 'varias-lojas',
    title: 'Várias lojas na mesma conta',
    keywords: 'loja filial trocar de loja',
    steps: [
      'Clique em Lojas, no topo, e adicione uma loja nova.',
      'Para trocar de loja, escolha a loja na mesma tela. Cada loja tem o seu plano, os seus produtos e o seu caixa.',
    ],
    link: { label: 'Minhas lojas', route: '/lojas', adminOnly: true },
  },
  {
    id: 'nfce',
    title: 'Emitir NFC-e',
    keywords: 'nota fiscal nfce sefaz certificado a1 csc cpf na nota',
    steps: [
      'Em Nota Fiscal, preencha os dados fiscais da loja, envie o certificado digital A1 e informe o CSC.',
      'Escolha se a nota sai sozinha ao finalizar a venda ou só quando o cliente pedir.',
      'Para o CPF na nota, informe na hora do pagamento.',
    ],
    link: { label: 'Abrir Nota Fiscal', route: '/fiscal', adminOnly: true },
  },
];
