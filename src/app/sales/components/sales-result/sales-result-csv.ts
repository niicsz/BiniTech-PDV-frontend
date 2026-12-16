import { csvMoney, csvQuantity, csvText } from '../product-outflow/product-outflow-csv';
import { AbcCriterion, AbcRow } from './abc-curve';

export interface StatementLine {
  label: string;
  value: number;
  percent: number | null;
  total?: boolean;
  note?: string;
}

function percent(value: number | null): string {
  return value === null ? '' : value.toFixed(1).replace('.', ',');
}

function csv(lines: string[][]): string {
  return lines.map(line => line.join(';')).join('\r\n') + '\r\n';
}

export function buildAbcCsv(rows: AbcRow[], criterion: AbcCriterion): string {
  const base = criterion === 'revenue' ? 'faturamento' : 'lucro';
  return csv([
    [
      'Posição', `Classe por ${base}`, 'Produto', 'Quantidade', 'Unidade', 'Faturamento (R$)', 'Custo (R$)', 'Lucro (R$)', 'Margem (%)',
      'Participação (%)', 'Acumulado (%)', 'Sem custo cadastrado'
    ],
    ...rows.map(row => [
      String(row.position), row.abcClass, csvText(row.product.description || 'Produto sem nome'), csvQuantity(row.product),
      row.product.unit === 'KG' ? 'KG' : 'UN', csvMoney(row.product.revenue), csvMoney(row.product.cost), csvMoney(row.product.profit),
      percent(row.margin), percent(row.share), percent(row.accumulated), row.product.withoutCost ? 'sim' : ''
    ])
  ]);
}

export function buildStatementCsv(lines: StatementLine[], startDate: string, endDate: string): string {
  return csv([
    ['Período', `${startDate} a ${endDate}`, ''],
    ['Linha', 'Valor (R$)', '% da receita líquida'],
    ...lines.map(line => [csvText(line.label), csvMoney(line.value), percent(line.percent)])
  ]);
}
