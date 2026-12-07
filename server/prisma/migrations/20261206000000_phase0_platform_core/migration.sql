-- AlterTable
ALTER TABLE "LeaveRequest" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Channel" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "SalesDocument" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "SupportTicket" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "CommunicationLog" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "EmployeeDetail" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HemShift" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "AttendanceLog" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "LeaveBalance" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "PayrollRecord" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "PerformanceReview" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "JobOpening" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "FinanceTransaction" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "Asset" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "PosOrder" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "MeetingSession" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "OnlineStoreSettings" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "WebProduct" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "WebOrder" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "OndcOrder" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "PaymentTransaction" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "PaymentLink" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "WhatsAppAccount" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "AiInteractionLog" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "CrmDeal" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "CrmGoal" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "CrmCampaign" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "TelephonyCallLog" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HrDocument" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HrCommunication" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HrSurvey" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "StatutoryReport" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HrLetterTemplate" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HrLetterHistory" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "HrFormSubmission" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "RecruitmentRequisition" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "SourcingChannel" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "SourcingCampaign" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "RecruitmentCandidate" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "CandidateCommunication" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "CommunicationTemplate" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "BackgroundScreening" ADD COLUMN "tenantId" TEXT;

-- AlterTable
ALTER TABLE "OfferLetter" ADD COLUMN "tenantId" TEXT;

-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'Enterprise',
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "location" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Branch_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RolePermissionRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "access" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "notes" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ApprovalRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "amount" REAL,
    "requesterId" TEXT NOT NULL,
    "requesterName" TEXT NOT NULL,
    "department" TEXT,
    "branchId" TEXT,
    "currentStep" INTEGER NOT NULL DEFAULT 1,
    "totalSteps" INTEGER NOT NULL DEFAULT 2,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ApprovalStep" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "approverRole" TEXT NOT NULL,
    "approverId" TEXT,
    "approverName" TEXT,
    "decision" TEXT NOT NULL DEFAULT 'Pending',
    "comment" TEXT,
    "decidedAt" DATETIME,
    CONSTRAINT "ApprovalStep_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ApprovalRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ApprovalChainRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "entityType" TEXT NOT NULL,
    "minAmount" REAL NOT NULL DEFAULT 0,
    "steps" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'Employee',
    "department" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "tenantId" TEXT,
    "branchId" TEXT,
    "managerId" TEXT,
    "moduleAdminScopesJson" TEXT,
    "customerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "department", "email", "id", "name", "password", "role", "status", "updatedAt", "username") SELECT "createdAt", "department", "email", "id", "name", "password", "role", "status", "updatedAt", "username" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "new_AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "details" TEXT,
    "userId" TEXT,
    "userName" TEXT,
    "userRole" TEXT,
    "method" TEXT,
    "endpoint" TEXT,
    "statusCode" INTEGER,
    "severity" TEXT NOT NULL DEFAULT 'LOW',
    "ipAddress" TEXT,
    "beforeJson" TEXT,
    "afterJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AuditLog" ("action", "createdAt", "details", "entity", "entityId", "id", "userId") SELECT "action", "createdAt", "details", "entity", "entityId", "id", "userId" FROM "AuditLog";
DROP TABLE "AuditLog";
ALTER TABLE "new_AuditLog" RENAME TO "AuditLog";
CREATE INDEX "AuditLog_tenantId_idx" ON "AuditLog"("tenantId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_code_key" ON "Tenant"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Branch_tenantId_code_key" ON "Branch"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "RolePermissionRule_role_module_key" ON "RolePermissionRule"("role", "module");

-- CreateIndex
CREATE INDEX "ApprovalRequest_tenantId_idx" ON "ApprovalRequest"("tenantId");

-- CreateIndex
CREATE INDEX "ApprovalChainRule_entityType_idx" ON "ApprovalChainRule"("entityType");

-- CreateIndex
CREATE INDEX "LeaveRequest_tenantId_idx" ON "LeaveRequest"("tenantId");

-- CreateIndex
CREATE INDEX "Channel_tenantId_idx" ON "Channel"("tenantId");

-- CreateIndex
CREATE INDEX "Message_tenantId_idx" ON "Message"("tenantId");

-- CreateIndex
CREATE INDEX "Lead_tenantId_idx" ON "Lead"("tenantId");

-- CreateIndex
CREATE INDEX "Customer_tenantId_idx" ON "Customer"("tenantId");

-- CreateIndex
CREATE INDEX "SalesDocument_tenantId_idx" ON "SalesDocument"("tenantId");

-- CreateIndex
CREATE INDEX "SupportTicket_tenantId_idx" ON "SupportTicket"("tenantId");

-- CreateIndex
CREATE INDEX "CommunicationLog_tenantId_idx" ON "CommunicationLog"("tenantId");

-- CreateIndex
CREATE INDEX "EmployeeDetail_tenantId_idx" ON "EmployeeDetail"("tenantId");

-- CreateIndex
CREATE INDEX "HemShift_tenantId_idx" ON "HemShift"("tenantId");

-- CreateIndex
CREATE INDEX "AttendanceLog_tenantId_idx" ON "AttendanceLog"("tenantId");

-- CreateIndex
CREATE INDEX "LeaveBalance_tenantId_idx" ON "LeaveBalance"("tenantId");

-- CreateIndex
CREATE INDEX "PayrollRecord_tenantId_idx" ON "PayrollRecord"("tenantId");

-- CreateIndex
CREATE INDEX "PerformanceReview_tenantId_idx" ON "PerformanceReview"("tenantId");

-- CreateIndex
CREATE INDEX "Task_tenantId_idx" ON "Task"("tenantId");

-- CreateIndex
CREATE INDEX "JobOpening_tenantId_idx" ON "JobOpening"("tenantId");

-- CreateIndex
CREATE INDEX "FinanceTransaction_tenantId_idx" ON "FinanceTransaction"("tenantId");

-- CreateIndex
CREATE INDEX "Product_tenantId_idx" ON "Product"("tenantId");

-- CreateIndex
CREATE INDEX "Supplier_tenantId_idx" ON "Supplier"("tenantId");

-- CreateIndex
CREATE INDEX "Project_tenantId_idx" ON "Project"("tenantId");

-- CreateIndex
CREATE INDEX "Asset_tenantId_idx" ON "Asset"("tenantId");

-- CreateIndex
CREATE INDEX "PosOrder_tenantId_idx" ON "PosOrder"("tenantId");

-- CreateIndex
CREATE INDEX "EmailMessage_tenantId_idx" ON "EmailMessage"("tenantId");

-- CreateIndex
CREATE INDEX "MeetingSession_tenantId_idx" ON "MeetingSession"("tenantId");

-- CreateIndex
CREATE INDEX "OnlineStoreSettings_tenantId_idx" ON "OnlineStoreSettings"("tenantId");

-- CreateIndex
CREATE INDEX "WebProduct_tenantId_idx" ON "WebProduct"("tenantId");

-- CreateIndex
CREATE INDEX "WebOrder_tenantId_idx" ON "WebOrder"("tenantId");

-- CreateIndex
CREATE INDEX "OndcOrder_tenantId_idx" ON "OndcOrder"("tenantId");

-- CreateIndex
CREATE INDEX "PaymentTransaction_tenantId_idx" ON "PaymentTransaction"("tenantId");

-- CreateIndex
CREATE INDEX "PaymentLink_tenantId_idx" ON "PaymentLink"("tenantId");

-- CreateIndex
CREATE INDEX "WhatsAppAccount_tenantId_idx" ON "WhatsAppAccount"("tenantId");

-- CreateIndex
CREATE INDEX "AiInteractionLog_tenantId_idx" ON "AiInteractionLog"("tenantId");

-- CreateIndex
CREATE INDEX "CrmDeal_tenantId_idx" ON "CrmDeal"("tenantId");

-- CreateIndex
CREATE INDEX "CrmGoal_tenantId_idx" ON "CrmGoal"("tenantId");

-- CreateIndex
CREATE INDEX "CrmCampaign_tenantId_idx" ON "CrmCampaign"("tenantId");

-- CreateIndex
CREATE INDEX "TelephonyCallLog_tenantId_idx" ON "TelephonyCallLog"("tenantId");

-- CreateIndex
CREATE INDEX "HrDocument_tenantId_idx" ON "HrDocument"("tenantId");

-- CreateIndex
CREATE INDEX "HrCommunication_tenantId_idx" ON "HrCommunication"("tenantId");

-- CreateIndex
CREATE INDEX "HrSurvey_tenantId_idx" ON "HrSurvey"("tenantId");

-- CreateIndex
CREATE INDEX "StatutoryReport_tenantId_idx" ON "StatutoryReport"("tenantId");

-- CreateIndex
CREATE INDEX "HrLetterTemplate_tenantId_idx" ON "HrLetterTemplate"("tenantId");

-- CreateIndex
CREATE INDEX "HrLetterHistory_tenantId_idx" ON "HrLetterHistory"("tenantId");

-- CreateIndex
CREATE INDEX "HrFormSubmission_tenantId_idx" ON "HrFormSubmission"("tenantId");

-- CreateIndex
CREATE INDEX "RecruitmentRequisition_tenantId_idx" ON "RecruitmentRequisition"("tenantId");

-- CreateIndex
CREATE INDEX "SourcingChannel_tenantId_idx" ON "SourcingChannel"("tenantId");

-- CreateIndex
CREATE INDEX "SourcingCampaign_tenantId_idx" ON "SourcingCampaign"("tenantId");

-- CreateIndex
CREATE INDEX "RecruitmentCandidate_tenantId_idx" ON "RecruitmentCandidate"("tenantId");

-- CreateIndex
CREATE INDEX "CandidateCommunication_tenantId_idx" ON "CandidateCommunication"("tenantId");

-- CreateIndex
CREATE INDEX "CommunicationTemplate_tenantId_idx" ON "CommunicationTemplate"("tenantId");

-- CreateIndex
CREATE INDEX "BackgroundScreening_tenantId_idx" ON "BackgroundScreening"("tenantId");

-- CreateIndex
CREATE INDEX "OfferLetter_tenantId_idx" ON "OfferLetter"("tenantId");

