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

export interface AccountVerificationResponse {
  verified: boolean;
  accountId?: number;
  accountNumber?: string;
  customerCode?: string;
  customerName?: string;
  currency?: string;
  status?: string;
  message?: string;
  code?: string;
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

export interface TransferHistoryEntry {
  id: number;
  referenceNumber: string;
  description: string;
  transactionDate: string;
  status: string;
  createdBy: string;
  reversedFromJournalId?: string | null;
  reversalReason?: string | null;
  isReversed: boolean;
  isReversible: boolean;
  amount: number;
  currencyCode?: string | null;
  debitAccountId?: number | null;
  debitAccountNumber?: string | null;
  creditAccountId?: number | null;
  creditAccountNumber?: string | null;
  lines: Array<{
    id: number;
    accountId: number;
    accountNumber: string;
    entryType: string;
    amount: number;
    currencyCode: string;
    narration?: string | null;
  }>;
}

export interface StandingInstruction {
  id: number;
  referenceNumber: string;
  customerId: number;
  sourceAccountId: number;
  sourceAccountNumber: string;
  destinationAccountId: number | null;
  destinationAccountNumber?: string | null;
  amount: number;
  currencyCode: string;
  frequency: string;
  startDate: string;
  endDate?: string | null;
  maxRetries: number;
  retryCount: number;
  isActive: boolean;
  lastExecutedAt?: string | null;
  nextExecutionAt: string;
  purpose?: string | null;
}

export interface StatementTransaction {
  date: string;
  referenceNumber: string;
  narration?: string | null;
  entryType: 'Debit' | 'Credit' | string;
  amount: number;
  runningBalance: number;
}

export interface AccountStatement {
  accountId: number;
  accountNumber: string;
  currencyCode: string;
  startDate: string;
  endDate: string;
  openingBalance: number;
  closingBalance: number;
  transactions: StatementTransaction[];
}

export interface SavedPayee {
  accountNumber: string;
  name: string;
  currency?: string;
}

export interface Hold {
  id: number;
  accountId: number;
  accountNumber?: string;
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