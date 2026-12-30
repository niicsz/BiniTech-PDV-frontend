import {
  EXTRA_USER_MONTHLY_PRICE,
  FREE_MONTHS,
  PLAN_MONTHLY_PRICE,
  YEARLY_MONTHS_CHARGED,
  brl,
  operatorsLabel,
  productsLabel,
  yearlyPrice,
} from './plans';

const annual = (plan: string): string => `R$ ${brl(yearlyPrice(PLAN_MONTHLY_PRICE[plan]))}/ano`;

export const FAQ_ITEMS = [
  {
    q: 'O que é um sistema PDV online?',
    a: 'É um ponto de venda que funciona no navegador, sem instalação. O BiniTech PDV reúne frente de caixa, estoque, crediário, delivery, relatórios e emissão de NFC-e em um só lugar.',
  },
  {
    q: 'O BiniTech PDV serve para mercadinhos e lojas pequenas?',
    a: 'Sim. A plataforma foi feita para mercadinhos, padarias, lojas de bairro, hortifrúti, açougues, papelarias e outros pequenos comércios.',
  },
  {
    q: 'Preciso instalar algum programa?',
    a: 'Não. O sistema roda na nuvem e pode ser acessado pelo navegador em um computador ou outro dispositivo conectado à internet.',
  },
  {
    q: 'O sistema tem controle de estoque?',
    a: 'Sim. O estoque é atualizado a cada venda e o sistema ajuda a identificar produtos com pouca quantidade.',
  },
  {
    q: 'Posso controlar vendas fiadas?',
    a: 'Sim, em todos os planos. O recurso de crediário permite registrar vendas fiadas e acompanhar os valores pendentes de cada cliente.',
  },
  {
    q: 'O BiniTech PDV emite nota fiscal (NFC-e)?',
    a: 'Sim, de forma opcional. Lojas com CNPJ, inscrição estadual e certificado digital A1 podem ativar a NFC-e, que é enviada direto para a SEFAZ, com contingência offline se ela estiver fora do ar. Quem vende como pessoa física pode deixar a nota desligada.',
  },
  {
    q: 'Funciona com impressora matricial ou térmica?',
    a: 'Sim. O comprovante sai no formato de 48 colunas usado por impressoras matriciais e térmicas de cupom, e pode ser reimpresso pelo relatório de vendas.',
  },
  {
    q: 'Consigo importar meus produtos de uma planilha?',
    a: 'Sim. Envie um arquivo CSV, XLSX ou XLS com até 50 mil produtos, revise os dados na tela e confirme a importação.',
  },
  {
    q: 'Tem teste grátis?',
    a: 'Sim. Depois que a conta é aprovada, você usa o BiniTech PDV por 7 dias grátis, sem cadastrar cartão. Ao fim do teste, assine no cartão ou no Pix para continuar; seus produtos e vendas ficam salvos.',
  },
  {
    q: 'Quanto custa o BiniTech PDV?',
    a: `Starter R$ ${PLAN_MONTHLY_PRICE['starter']}/mês (${operatorsLabel('starter')} de caixa, até ${productsLabel('starter')}), Pro R$ ${PLAN_MONTHLY_PRICE['pro']}/mês (${operatorsLabel('pro')}, até ${productsLabel('pro')}) e Enterprise R$ ${PLAN_MONTHLY_PRICE['enterprise']}/mês (${operatorsLabel('enterprise')}, ${productsLabel('enterprise')}). Todos têm vendas ilimitadas. No anual, com ${FREE_MONTHS} meses grátis: Starter ${annual('starter')}, Pro ${annual('pro')} e Enterprise ${annual('enterprise')}. Paga no cartão, que renova sozinho, ou no Pix, 30 dias ou 12 meses por vez.`,
  },
  {
    q: 'Tem desconto no plano anual?',
    a: `Sim. No anual você paga ${YEARLY_MONTHS_CHARGED} mensalidades e usa 12 meses, inclusive os usuários adicionais. No cartão, a assinatura anual renova sozinha a cada 12 meses; no Pix, você paga o ano de uma vez. Com o anual pago, a troca de plano, de usuários adicionais ou de volta para o mensal fica liberada nos 30 dias antes da renovação.`,
  },
  {
    q: 'Posso ter mais operadores do que o meu plano permite?',
    a: `Sim. Em Assinatura você contrata usuários adicionais por R$ ${EXTRA_USER_MONTHLY_PRICE}/mês cada, em qualquer plano, cobrados na mesma fatura. O administrador da loja não conta no limite de operadores.`,
  },
  {
    q: 'O que acontece se eu passar do limite de produtos?',
    a: 'O sistema avisa e não deixa cadastrar novos produtos ativos além do limite. Você pode inativar os que não vende mais ou mudar de plano. Não existe cobrança por produto ou por venda a mais.',
  },
  {
    q: 'Posso mudar de plano ou cancelar?',
    a: 'Sim, sem taxa de adesão e, no mensal, sem fidelidade. A troca de plano é feita em Assinatura. No cartão, o novo valor é cobrado na hora, um novo período começa e a assinatura anterior é encerrada; no Pix, os novos limites valem na hora e o novo valor entra no próximo pagamento. O cancelamento vale ao fim do período já pago.',
  },
  {
    q: 'O BiniTech PDV tem delivery?',
    a: 'Sim. A loja ganha um link de cardápio online para divulgar. O cliente escolhe os produtos pelo celular, informa entrega ou retirada e forma de pagamento, e o pedido chega no WhatsApp da loja. Na tela de Delivery você aceita, acompanha e conclui o pedido, que entra no caixa como venda e baixa o estoque.',
  },
  {
    q: 'Quais formas de pagamento o caixa aceita?',
    a: 'Dinheiro com troco automático, Pix, cartão de crédito, cartão de débito e fiado. Uma mesma venda pode ser dividida entre várias formas.',
  },
] as const;
