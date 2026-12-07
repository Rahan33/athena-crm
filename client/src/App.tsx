import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Login = lazy(() => import('./pages/Login'));
const ClientPortal = lazy(() => import('./pages/ClientPortal'));
const Register = lazy(() => import('./pages/Register'));
const Chat = lazy(() => import('./pages/Chat'));
const Mail = lazy(() => import('./pages/Mail'));
const Calendar = lazy(() => import('./pages/Calendar'));
const POS = lazy(() => import('./pages/POS'));
const Writer = lazy(() => import('./pages/Writer'));
const AIWhatsApp = lazy(() => import('./pages/AIWhatsApp'));
const ECommerce = lazy(() => import('./pages/eCommerce'));
const ONDC = lazy(() => import('./pages/ONDC'));
const Payments = lazy(() => import('./pages/Payments'));
const Sites = lazy(() => import('./pages/Sites'));
const Domains = lazy(() => import('./pages/Domains'));
const Social = lazy(() => import('./pages/Social'));
const PageSense = lazy(() => import('./pages/PageSense'));
const Backstage = lazy(() => import('./pages/Backstage'));
const Publish = lazy(() => import('./pages/Publish'));
const Community = lazy(() => import('./pages/Community'));
const Journeys = lazy(() => import('./pages/Journeys'));
const Thrive = lazy(() => import('./pages/Thrive'));
const DAP = lazy(() => import('./pages/DAP'));
const Lens = lazy(() => import('./pages/Lens'));
const Sheet = lazy(() => import('./pages/Sheet'));
const Show = lazy(() => import('./pages/Show'));
const Sign = lazy(() => import('./pages/Sign'));
const Notebook = lazy(() => import('./pages/Notebook'));
const PDFEditor = lazy(() => import('./pages/PDFEditor'));
const Vani = lazy(() => import('./pages/Vani'));
const Creator = lazy(() => import('./pages/Creator'));
const Flow = lazy(() => import('./pages/Flow'));
const RPA = lazy(() => import('./pages/RPA'));
const Catalyst = lazy(() => import('./pages/Catalyst'));
const QEngine = lazy(() => import('./pages/QEngine'));
const IoT = lazy(() => import('./pages/IoT'));
const DataPrep = lazy(() => import('./pages/DataPrep'));
const Vault = lazy(() => import('./pages/Vault'));
const MDM = lazy(() => import('./pages/MDM'));
const Monitoring = lazy(() => import('./pages/Monitoring'));
const Patch = lazy(() => import('./pages/Patch'));
const SIEM = lazy(() => import('./pages/SIEM'));
const Classes = lazy(() => import('./pages/Classes'));
const Practice = lazy(() => import('./pages/Practice'));

const Meetings = lazy(() => import('./pages/Meetings'));
const Files = lazy(() => import('./pages/Files'));
const Approvals = lazy(() => import('./pages/Approvals'));

// CRM Pages
const CRMDashboard = lazy(() => import('./pages/crm/Dashboard'));
const Leads = lazy(() => import('./pages/crm/Leads'));
const Customers = lazy(() => import('./pages/crm/Customers'));
const Communications = lazy(() => import('./pages/crm/Communications'));
const TicketManager = lazy(() => import('./pages/crm/TicketManager'));
const DealsQuotes = lazy(() => import('./pages/crm/DealsQuotes'));
const GoalsCampaigns = lazy(() => import('./pages/crm/GoalsCampaigns'));
const CloudTelephony = lazy(() => import('./pages/crm/CloudTelephony'));

// HEM Pages
const HEMDashboard = lazy(() => import('./pages/hem/Dashboard'));
const Attendance = lazy(() => import('./pages/hem/Attendance'));
const Payroll = lazy(() => import('./pages/hem/Payroll'));
const Performance = lazy(() => import('./pages/hem/Performance'));
const Onboarding = lazy(() => import('./pages/hem/Onboarding'));
const AlertsReminders = lazy(() => import('./pages/hem/AlertsReminders'));
const Policies = lazy(() => import('./pages/hem/Policies'));
const LeaveManagement = lazy(() => import('./pages/hem/LeaveManagement'));
const ShiftManagement = lazy(() => import('./pages/hem/ShiftManagement'));
const OvertimeManagement = lazy(() => import('./pages/hem/OvertimeManagement'));
const ExitManagement = lazy(() => import('./pages/hem/ExitManagement'));
const MobileESS = lazy(() => import('./pages/mobile/MobileESS'));

// OS Pages
const AIAssistant = lazy(() => import('./pages/os/AIAssistant'));

// ERP Core Pages
const Invoicing = lazy(() => import('./pages/erp/Invoicing'));
const Finance = lazy(() => import('./pages/erp/Finance'));
const PurchaseEntry = lazy(() => import('./pages/erp/PurchaseEntry'));
const Inventory = lazy(() => import('./pages/erp/Inventory'));
const Projects = lazy(() => import('./pages/erp/Projects'));
const Assets = lazy(() => import('./pages/erp/Assets'));
const Expenses = lazy(() => import('./pages/erp/Expenses'));
const Admin = lazy(() => import('./pages/erp/Admin'));
const Banking = lazy(() => import('./pages/erp/Banking'));

// Recruitment Management Suite Pages
const RecruitmentDashboard = lazy(() => import('./pages/recruitment/Dashboard'));
const JobRequisitions = lazy(() => import('./pages/recruitment/JobRequisitions'));
const CandidateSourcing = lazy(() => import('./pages/recruitment/CandidateSourcing'));
const ResumeManagement = lazy(() => import('./pages/recruitment/ResumeManagement'));
const BackgroundScreening = lazy(() => import('./pages/recruitment/BackgroundScreening'));
const HiringWorkflow = lazy(() => import('./pages/recruitment/HiringWorkflow'));

// HR Module Pages
const HROverview = lazy(() => import('./pages/hr/Dashboard'));
const EmployeeInfo = lazy(() => import('./pages/hr/EmployeeInfo'));
const EmployeeEngagement = lazy(() => import('./pages/hr/EmployeeEngagement'));
const HRReports = lazy(() => import('./pages/hr/HRReports'));
const LetterMailMerge = lazy(() => import('./pages/hr/LetterMailMerge'));

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode, adminOnly?: boolean }) {
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  
  if (!token || !userStr) {
    return <Navigate to="/login" />;
  }
  
  const user = JSON.parse(userStr);
  const role = user.role || 'Employee';

  if (role === 'Customer' || role === 'Customer/External' || role === 'CompanyAdmin' || role === 'CompanyMember') {
    return <Navigate to="/client-portal" replace />;
  }

  // Admin-only screens (the server enforces the real permission check)
  if (adminOnly && !['Super Admin', 'Admin', 'Module Admin'].includes(role)) {
    return <Navigate to="/" />;
  }

  return <>{children}</>;
}

function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center text-sm font-medium text-gray-500">
      Loading module...
    </div>
  );
}

function App() {
  return (
    <Router>
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/client-register" element={<Navigate to="/register?mode=company" replace />} />
        <Route path="/client-portal" element={<ClientPortal />} />
        <Route path="/register" element={<Register />} />
        <Route path="/call/:roomId" element={<Meetings />} />
        
        {/* Protected Routes */}
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="directory" element={<Navigate to="/hr/employee-info?tab=directory" replace />} />
          <Route path="chat" element={<Chat />} />
          <Route path="mail" element={<Mail />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="pos" element={<POS />} />
          <Route path="writer" element={<Writer />} />
          <Route path="ai-whatsapp" element={<AIWhatsApp />} />
          <Route path="ecommerce" element={<ECommerce />} />
          <Route path="ondc" element={<ONDC />} />
          <Route path="payments" element={<Payments />} />
          <Route path="sites" element={<Sites />} />
          <Route path="landingpage" element={<Navigate to="/sites?tab=landing-pages" replace />} />
          <Route path="domains" element={<Domains />} />
          <Route path="social" element={<Social />} />
          <Route path="survey" element={<Navigate to="/hr/engagement?tab=surveys" replace />} />
          <Route path="pagesense" element={<PageSense />} />
          <Route path="backstage" element={<Backstage />} />
          <Route path="publish" element={<Publish />} />
          <Route path="community" element={<Community />} />
          <Route path="journeys" element={<Journeys />} />
          <Route path="thrive" element={<Thrive />} />
          <Route path="dap" element={<DAP />} />
          <Route path="lens" element={<Lens />} />
          <Route path="sheet" element={<Sheet />} />
          <Route path="show" element={<Show />} />
          <Route path="sign" element={<Sign />} />
          <Route path="notebook" element={<Notebook />} />
          <Route path="pdfeditor" element={<PDFEditor />} />
          <Route path="vani" element={<Vani />} />
          <Route path="bookings" element={<Navigate to="/calendar?tab=bookings" replace />} />
          <Route path="creator" element={<Creator />} />
          <Route path="flow" element={<Flow />} />
          <Route path="rpa" element={<RPA />} />
          <Route path="catalyst" element={<Catalyst />} />
          <Route path="qengine" element={<QEngine />} />
          <Route path="iot" element={<IoT />} />
          <Route path="dataprep" element={<DataPrep />} />
          <Route path="agents" element={<Navigate to="/os/ai?tab=agents" replace />} />
          <Route path="vault" element={<Vault />} />
          <Route path="mdm" element={<MDM />} />
          <Route path="monitoring" element={<Monitoring />} />
          <Route path="patch" element={<Patch />} />
          <Route path="siem" element={<SIEM />} />
          <Route path="servicedesk" element={<Navigate to="/crm/tickets" replace />} />
          <Route path="contracts" element={<Navigate to="/sign?tab=contracts" replace />} />
          <Route path="classes" element={<Classes />} />
          <Route path="practice" element={<Practice />} />
          <Route path="bugtracker" element={<Navigate to="/erp/projects?tab=kanban" replace />} />
          
          <Route path="meetings" element={<Meetings />} />
          <Route path="files" element={<Files />} />
          <Route path="approvals" element={<ProtectedRoute><Approvals /></ProtectedRoute>} />
          
          {/* CRM Routes */}
          <Route path="crm" element={<CRMDashboard />} />
          <Route path="crm/leads" element={<Leads />} />
          <Route path="crm/customers" element={<Customers />} />
          <Route path="crm/tickets" element={<TicketManager />} />
          <Route path="crm/deals" element={<DealsQuotes />} />
          <Route path="crm/campaigns" element={<GoalsCampaigns />} />
          <Route path="crm/telephony" element={<CloudTelephony />} />
          <Route path="crm/sales" element={<Navigate to="/erp/invoicing?tab=salesOrders" replace />} />
          <Route path="crm/communications" element={<Communications />} />

          {/* HEM Routes */}
          <Route path="hem" element={<HEMDashboard />} />
          <Route path="hem/employees" element={<Navigate to="/hr/employee-info" replace />} />
          <Route path="hem/onboarding" element={<Onboarding />} />
          <Route path="hem/alerts" element={<AlertsReminders />} />
          <Route path="hem/policies" element={<Policies />} />
          <Route path="hem/attendance" element={<Attendance />} />
          <Route path="hem/leave" element={<LeaveManagement />} />
          <Route path="hem/shifts" element={<ShiftManagement />} />
          <Route path="hem/overtime" element={<OvertimeManagement />} />
          <Route path="hem/facial-attendance" element={<Navigate to="/hem/attendance?tab=facial" replace />} />
          <Route path="hem/payroll" element={<Payroll />} />
          <Route path="hem/performance" element={<Performance />} />
          <Route path="hem/exit" element={<ExitManagement />} />
          <Route path="hem/mobile-ess" element={<Navigate to="/mobile-ess" replace />} />
          <Route path="mobile-ess" element={<MobileESS />} />

          {/* Business OS Routes */}
          <Route path="os" element={<Navigate to="/?tab=business_os" replace />} />
          <Route path="os/tasks" element={<Navigate to="/erp/projects?tab=tasks" replace />} />
          <Route path="os/recruitment" element={<Navigate to="/recruitment" replace />} />
          <Route path="os/service" element={<Navigate to="/crm/tickets" replace />} />
          <Route path="os/finance" element={<Navigate to="/erp/finance" replace />} />
          <Route path="os/ai" element={<AIAssistant />} />

          {/* ERP Core Routes */}
          <Route path="erp/invoicing" element={<Invoicing />} />
          <Route path="erp/finance" element={<Finance />} />
          <Route path="erp/purchases" element={<PurchaseEntry />} />
          <Route path="erp/inventory" element={<Inventory />} />
          <Route path="erp/banking" element={<Banking />} />
          <Route path="erp/projects" element={<Projects />} />
          <Route path="erp/assets" element={<Assets />} />
          <Route path="erp/expenses" element={<Expenses />} />
          <Route path="erp/admin" element={<Admin />} />

          {/* Role Dashboards */}
          <Route path="dashboards/hr" element={<Navigate to="/?tab=role_dashboards&role=hr" replace />} />
          <Route path="dashboards/manager" element={<Navigate to="/?tab=role_dashboards&role=manager" replace />} />
          <Route path="dashboards/employee" element={<Navigate to="/?tab=role_dashboards&role=employee" replace />} />

          {/* Recruitment Management Suite Routes */}
          <Route path="recruitment" element={<RecruitmentDashboard />} />
          <Route path="recruitment/requisitions" element={<JobRequisitions />} />
          <Route path="recruitment/sourcing" element={<CandidateSourcing />} />
          <Route path="recruitment/resumes" element={<ResumeManagement />} />
          <Route path="recruitment/communications" element={<Navigate to="/crm/communications?tab=candidates" replace />} />
          <Route path="recruitment/screening" element={<BackgroundScreening />} />
          <Route path="recruitment/offers" element={<Navigate to="/hr/letters-mail-merge?tab=offers" replace />} />
          <Route path="recruitment/workflow" element={<HiringWorkflow />} />
          <Route path="recruitment/analytics" element={<Navigate to="/recruitment?tab=analytics" replace />} />

          {/* HR Core Module Routes */}
          <Route path="hr" element={<HROverview />} />
          <Route path="hr/employee-info" element={<EmployeeInfo />} />
          <Route path="hr/documents" element={<Navigate to="/files?tab=vault" replace />} />
          <Route path="hr/communication" element={<Navigate to="/crm/communications?tab=employees" replace />} />
          <Route path="hr/engagement" element={<EmployeeEngagement />} />
          <Route path="hr/reports" element={<HRReports />} />
          <Route path="hr/labour-law-reports" element={<Navigate to="/hr/reports?tab=statutory" replace />} />
          <Route path="hr/letters-mail-merge" element={<LetterMailMerge />} />
          <Route path="hr/policies-forms" element={<Navigate to="/hem/policies?tab=forms" replace />} />
        </Route>
      </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
