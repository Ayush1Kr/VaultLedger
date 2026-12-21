export interface Customer {
  id: number;
  customerCode: string;
  firstName: string;
  lastName: string;
  email: string;
  panNumber: string;
  aadhaarNumber?: string;
  phoneNumber?: string;
  kycStatus: 'Pending' | 'Verified' | 'Rejected' | 'Frozen';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: number;
  accountNumber: string;
  customerId: number;
  customerCode: string;
  currencyId: number;
  currency: string;
  accountType: 'Savings' | 'Current' | 'Escrow' | 'Loan' | 'InternalGL';
  status: 'Active' | 'Dormant' | 'Frozen' | 'Closed';
  ledgerBalance: number;
  holdBalance: number;
  availableBalance: number;
  minimumBalance?: number;
  dailyDebitLimit?: number;
  overdraftLimit?: number;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransferRequest {
  idempotencyKey: string;
  debitAccountId: number;
  creditAccountId: number;
  amount: number;
  currencyCode: string;
  description: string;
  narration?: string;
  externalReference?: string;
}

export interface TransferResponse {
  success: boolean;
  referenceNumber?: string;
  errorMessage?: string;
  journal?: JournalHeader;
}

export interface JournalLine {
  id: number;
  accountId: number;
  accountNumber: string;
  entryType: 'Debit' | 'Credit';
  amount: number;
  currencyCode: string;
  narration?: string;
}

export interface JournalHeader {
  id: number;
  referenceNumber: string;
  description: string;
  transactionDate: string;
  status: string;
  lines: JournalLine[];
}

export interface Hold {
  id: number;
  accountId: number;
  amount: number;
  currencyCode: string;
  status: 'Active' | 'Captured' | 'Released' | 'Expired';
  authorizationReference?: string;
  purpose?: string;
  expiresAt?: string;
  createdAt: string;
  capturedAt?: string;
  releasedAt?: string;
}

export interface HoldResponse {
  success: boolean;
  holdId?: number;
  errorMessage?: string;
}

export interface FraudAlert {
  id: number;
  alertCode: string;
  customerId: number;
  customerCode: string;
  accountId?: number;
  ruleCode: string;
  actionTaken: 'Allow' | 'Challenge' | 'HoldForReview' | 'BlockAndFreeze';
  detailsJson: string;
  status: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface TrialBalanceResult {
  balanced: boolean;
  totalDebits: number;
  totalCredits: number;
  difference: number;
  journalCount: number;
}

export interface EODJobRun {
  id: number;
  jobType: string;
  runDate: string;
  status: string;
  resultJson: string;
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface MakerCheckerRequest {
  id: number;
  referenceNumber: string;
  requestType: string;
  payloadJson: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  makerId: number;
  checkerId?: number;
  checkerRemarks?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface AuditLog {
  id: number;
  entityType: string;
  entityId: number;
  action: string;
  previousHash?: string;
  currentHash: string;
  payloadJson: string;
  changedBy: string;
  changedAt: string;
  journalHeaderId?: number;
}

export interface ApiError {
  error: string;
  code: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}