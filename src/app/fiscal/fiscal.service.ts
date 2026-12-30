import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { DocumentKind } from './document-rules';
import { Observable } from 'rxjs';

export type TaxRegime = 'SIMPLES_NACIONAL' | 'MEI';

export interface FiscalAddress {
  logradouro: string;
  numero: string | null;
  complemento: string | null;
  bairro: string;
  codigoMunicipio: string;
  cidade: string;
  uf: string;
  cep: string;
}

export interface FiscalIssuer {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  inscricaoEstadual: string;
  regime: TaxRegime;
  address: FiscalAddress;
  telefone: string | null;
  email: string | null;
  serie: number;
  nfeSerie: number;
  environment: number;
  defaultNcm: string | null;
  defaultCfop: string | null;
  defaultCsosn: string | null;
  autoIssue: boolean;
  contingencyEnabled: boolean;
  footerMessage?: string | null;
  showOperator?: boolean;
  certificateHolder: string | null;
  certificateValidUntil: string | null;
  readyToIssue: boolean;
}

export type FiscalIssuerRequest = Omit<
  FiscalIssuer,
  'environment' | 'certificateHolder' | 'certificateValidUntil' | 'readyToIssue'
>;

export type NfceStatus =
  | 'AWAITING_REQUEST'
  | 'PENDING'
  | 'CONTINGENCY'
  | 'AUTHORIZED'
  | 'REJECTED'
  | 'DENIED'
  | 'CANCELLED'
  | 'VOIDED';

export interface NfceDocument {
  saleId: string;
  status: NfceStatus;
  environment: number;
  serie: number | null;
  numero: number | null;
  chave: string | null;
  protocolo: string | null;
  cStat: string | null;
  xMotivo: string | null;
  lastError: string | null;
  qrCode: string | null;
  urlChave: string | null;
  total: number | null;
  consumerCpf: string | null;
  contingency: boolean;
  authorizedAt: string | null;
  cancelledAt: string | null;
  simplesWarning?: string | null;
  createdAt?: string | null;
}

export type SimplesActivity = '01' | '02' | '03' | '04' | '90';

export interface SimplesSettings {
  activity: SimplesActivity;
  classTrib: string;
  ibsRate: number | null;
  cbsRate: number | null;
  ratesPeriod: string | null;
}

export const SIMPLES_ACTIVITIES: ReadonlyArray<{ value: SimplesActivity; label: string }> = [
  { value: '01', label: '01 - Revenda de mercadorias ou venda da própria produção (Anexo I)' },
  { value: '02', label: '02 - Demais bens materiais, sem ICMS (Anexo I)' },
  { value: '03', label: '03 - Produção própria com incentivo na Zona Franca de Manaus (Anexo II)' },
  { value: '04', label: '04 - Demais bens com incentivo na Zona Franca de Manaus, sem ICMS (Anexo II)' },
  { value: '90', label: '90 - Operações não tributáveis' },
];

export type FiscalReturnStatus =
  | 'WAITING_ORIGINAL'
  | 'PENDING'
  | 'AUTHORIZED'
  | 'REJECTED'
  | 'NFCE_CANCELLED'
  | 'NOT_REQUIRED'
  | 'VOIDED';

export interface FiscalReturnDocument {
  returnId: string;
  saleId: string;
  status: FiscalReturnStatus;
  environment: number | null;
  serie: number | null;
  numero: number | null;
  chave: string | null;
  protocolo: string | null;
  referencedChave: string | null;
  cStat: string | null;
  xMotivo: string | null;
  lastError: string | null;
  total: number | null;
  authorizedAt: string | null;
  createdAt?: string | null;
}

export function fiscalReturnLabel(document: FiscalReturnDocument | undefined): string {
  if (!document) return 'Nota fiscal: aguardando o serviço fiscal';
  switch (document.status) {
    case 'AUTHORIZED': return `NF-e de devolução nº ${document.numero} autorizada`;
    case 'NFCE_CANCELLED': return 'NFC-e da venda cancelada (devolução total no prazo)';
    case 'NOT_REQUIRED': return document.lastError ?? 'Sem nota fiscal a emitir';
    case 'REJECTED': return `NF-e de devolução rejeitada: ${document.cStat ?? ''} ${document.xMotivo ?? ''}`.trim();
    case 'VOIDED': return 'NF-e de devolução rejeitada e numeração inutilizada';
    case 'WAITING_ORIGINAL':
      return document.lastError?.startsWith('Aguardando')
        ? document.lastError
        : 'Nota fiscal da devolução em processamento: a SEFAZ não respondeu, tentando de novo';
    default:
      return document.lastError
        ? 'NF-e de devolução em processamento: a SEFAZ não respondeu, tentando de novo'
        : 'Enviando NF-e de devolução para a SEFAZ...';
  }
}

export interface DocumentQuery {
  start: string;
  end: string;
  status: string;
  numero: number | null;
  page: number;
}

export interface DocumentPage<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface DocumentOf {
  nfce: NfceDocument;
  returns: FiscalReturnDocument;
}

export interface FiscalPreferences {
  decided: boolean;
  nfceEnabled: boolean;
  decidedAt: string | null;
}

export interface SefazStatus {
  kind: string;
  cStat: string;
  xMotivo: string;
}

export function canPrintNfce(document: NfceDocument | null): boolean {
  return !!document && (document.status === 'AUTHORIZED' || document.status === 'CONTINGENCY');
}

export function isNfceInProgress(document: NfceDocument | null): boolean {
  return !document || document.status === 'PENDING';
}

@Injectable({ providedIn: 'root' })
export class FiscalService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/fiscal';

  getPreferences(): Observable<FiscalPreferences> {
    return this.http.get<FiscalPreferences>(`${this.base}/preferences`);
  }

  updatePreferences(nfceEnabled: boolean): Observable<FiscalPreferences> {
    return this.http.put<FiscalPreferences>(`${this.base}/preferences`, { nfceEnabled });
  }

  getIssuer(): Observable<FiscalIssuer | null> {
    return this.http.get<FiscalIssuer | null>(`${this.base}/issuer`);
  }

  saveIssuer(issuer: FiscalIssuerRequest): Observable<FiscalIssuer> {
    return this.http.put<FiscalIssuer>(`${this.base}/issuer`, issuer);
  }

  uploadCertificate(file: File, password: string): Observable<FiscalIssuer> {
    const form = new FormData();
    form.append('file', file);
    form.append('password', password);
    return this.http.post<FiscalIssuer>(`${this.base}/issuer/certificate`, form);
  }

  getSimples(): Observable<SimplesSettings | null> {
    return this.http.get<SimplesSettings | null>(`${this.base}/issuer/simples-nacional`);
  }

  saveSimples(settings: SimplesSettings): Observable<SimplesSettings> {
    return this.http.put<SimplesSettings>(`${this.base}/issuer/simples-nacional`, settings);
  }

  sefazStatus(): Observable<SefazStatus> {
    return this.http.get<SefazStatus>(`${this.base}/issuer/sefaz-status`);
  }

  lookupCep(cep: string): Observable<FiscalAddress> {
    return this.http.get<FiscalAddress>(`${this.base}/cep/${cep}`);
  }

  getNfce(saleId: string): Observable<NfceDocument | null> {
    return this.http.get<NfceDocument | null>(`${this.base}/nfce/${saleId}`);
  }

  issueNfce(saleId: string, consumerCpf: string | null): Observable<NfceDocument> {
    return this.http.post<NfceDocument>(`${this.base}/nfce/${saleId}/issue`, { consumerCpf });
  }

  searchDocuments<K extends DocumentKind>(kind: K, query: DocumentQuery): Observable<DocumentPage<DocumentOf[K]>> {
    let params = new HttpParams().set('start', query.start).set('end', query.end).set('page', query.page);
    if (query.status) params = params.set('status', query.status);
    if (query.numero) params = params.set('numero', query.numero);
    return this.http.get<DocumentPage<DocumentOf[K]>>(`${this.base}/documents/${kind}`, { params });
  }

  voidNfce(saleId: string, reason: string): Observable<NfceDocument> {
    return this.http.post<NfceDocument>(`${this.base}/nfce/${saleId}/void`, { reason });
  }

  cancelNfce(saleId: string, reason: string): Observable<NfceDocument> {
    return this.http.post<NfceDocument>(`${this.base}/nfce/${saleId}/cancel`, { reason });
  }

  downloadDanfe(saleId: string): Observable<Blob> {
    return this.http.get(`${this.base}/nfce/${saleId}/danfe`, { responseType: 'blob' });
  }

  listReturns(saleId: string): Observable<FiscalReturnDocument[]> {
    return this.http.get<FiscalReturnDocument[]>(`${this.base}/returns`, { params: { saleId } });
  }

  retryReturn(returnId: string): Observable<FiscalReturnDocument> {
    return this.http.post<FiscalReturnDocument>(`${this.base}/returns/${returnId}/retry`, {});
  }

  downloadReturnDanfe(returnId: string): Observable<Blob> {
    return this.http.get(`${this.base}/returns/${returnId}/danfe`, { responseType: 'blob' });
  }
}
