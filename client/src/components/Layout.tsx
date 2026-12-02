import { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Search, Users, LayoutDashboard, MessageSquare, Video, FolderGit2, Zap, LogOut, 
  Briefcase, UserSquare2, Receipt, PhoneCall, Clock, DollarSign, Target, 
  UserCog, Bot, CheckSquare, LifeBuoy, Package, ShieldCheck, Laptop, Menu, X, MapPin, Cloud, Lock, BookOpen, AlertTriangle, List, Edit, ShoppingBag, CreditCard, Globe, Layout as LayoutIcon, Share2, ClipboardList, SplitSquareHorizontal, Workflow, ScanFace, MonitorPlay, PenTool, Book, Code, TestTube, Cpu, Database, Key, Activity, AlertOctagon, GraduationCap, Bug, Calendar,
  FileSpreadsheet, Compass, FileCheck, Mail, GitBranch, BarChart3, Award,
  UserCheck, BellRing, FileCheck2, FolderLock, Megaphone, HeartHandshake, Scale, Building2,
  Fingerprint, CalendarCheck, CalendarDays, Timer, Camera, Smartphone,
  FileText, ShoppingCart, BadgeDollarSign, PhoneForwarded, MessageCircle
, Truck } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import SideHUD from './SideHUD';

function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isHudOpen, setIsHudOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-close mobile sidebar when route changes
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  // Expand HUD on large screens by default
  useEffect(() => {
    if (window.innerWidth >= 1280) {
      setIsHudOpen(true);
    }
  }, []);

  const userStr = localStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;
  const isAdmin = user?.role === 'Admin';

  const navItems = [
    { name: 'Unified Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Mail', href: '/mail', icon: Mail },
    { name: 'Calendar & Bookings', href: '/calendar', icon: Calendar },
    { name: 'Chat & Collaboration', href: '/chat', icon: MessageSquare },
    { name: 'Video Meetings', href: '/meetings', icon: Video },
    { name: 'Files & Document Vault', href: '/files', icon: FolderGit2 },
  ];

  const crmNavItems = [
    { name: 'CRM Overview', href: '/crm', icon: Briefcase },
    { name: 'AI WhatsApp (Live)', href: '/ai-whatsapp', icon: MessageCircle },
    { name: 'Leads Pipeline', href: '/crm/leads', icon: Users },
    { name: 'Customers & Accounts', href: '/crm/customers', icon: UserSquare2 },
    { name: 'Tickets & IT ServiceDesk', href: '/crm/tickets', icon: LifeBuoy },
    { name: 'Deals & Quotes', href: '/crm/deals', icon: BadgeDollarSign },
    { name: 'Goals & Campaigns', href: '/crm/campaigns', icon: Target },
    { name: 'Cloud Telephony', href: '/crm/telephony', icon: PhoneForwarded },
    { name: 'Sales & Invoicing', href: '/erp/invoicing?tab=salesOrders', icon: Receipt },
    { name: 'Unified Communications', href: '/crm/communications', icon: PhoneCall },
  ];

  const erpNavItems = [
    { name: 'Purchase Entry & GRN', href: '/erp/purchases', icon: ShoppingCart },
    { name: 'Inventory & BOM', href: '/erp/inventory', icon: Package },
    { name: 'Projects, Tasks & Bugs', href: '/erp/projects', icon: FolderGit2 },
    { name: 'Asset Lifecycle', href: '/erp/assets', icon: Laptop },
    { name: 'Expenses & Claims', href: '/erp/expenses', icon: Receipt },
    { name: 'Admin Console & Isolation', href: '/erp/admin', icon: ShieldCheck },
  ];

  const financeNavItems = [
    { name: 'Invoicing & WhatsApp Bills', href: '/erp/invoicing', icon: FileText },
    { name: 'Financial Ledger & BRS', href: '/erp/finance', icon: DollarSign },
    { name: 'Banking & BRS', href: '/erp/banking', icon: FileCheck },
    { name: 'Payroll & Statutory Hub', href: '/hem/payroll', icon: Receipt },
  ];

    const marketingNavItems = [
    { name: 'Sites & Landing Pages', href: '/sites', icon: Globe },
    { name: 'Domains (DNS)', href: '/domains', icon: ShieldCheck },
    { name: 'Social', href: '/social', icon: Share2 },
    { name: 'PageSense', href: '/pagesense', icon: SplitSquareHorizontal },
    { name: 'Backstage', href: '/backstage', icon: CalendarDays },
    { name: 'Publish', href: '/publish', icon: MapPin },
    { name: 'Community', href: '/community', icon: Users },
    { name: 'Journeys', href: '/journeys', icon: Workflow },
  ];
  
    const commerceNavItems = [
    { name: 'Point of Sale (POS)', href: '/pos', icon: ShoppingBag },
    { name: 'eCommerce Admin', href: '/ecommerce', icon: ShoppingBag },
    { name: 'ONDC Integrations', href: '/ondc', icon: Globe },
    { name: 'Payments', href: '/payments', icon: CreditCard },
  ];

        const successNavItems = [
    { name: 'Loyalty (Thrive)', href: '/thrive', icon: HeartHandshake },
    { name: 'In-App Guides (DAP)', href: '/dap', icon: Compass },
    { name: 'AR Support (Lens)', href: '/lens', icon: ScanFace },
  ];

  const specializedNavItems = [
    { name: 'Sign & Contracts', href: '/sign', icon: Scale },
    { name: 'LMS (Classes)', href: '/classes', icon: GraduationCap },
    { name: 'Accounting Practice', href: '/practice', icon: Briefcase },
  ];

  const itNavItems = [
    { name: 'Password Vault', href: '/vault', icon: Lock },
    { name: 'Identity & Directory', href: '/hr/employee-info?tab=directory', icon: Fingerprint },
    { name: 'Device Manager (MDM)', href: '/mdm', icon: Smartphone },
    { name: 'Server Monitoring', href: '/monitoring', icon: Activity },
    { name: 'Patch Manager', href: '/patch', icon: ShieldCheck },
    { name: 'Threat Detect (SIEM)', href: '/siem', icon: AlertOctagon },
  ];

  const developerNavItems = [
    { name: 'App Creator', href: '/creator', icon: Code },
    { name: 'API Flow', href: '/flow', icon: Workflow },
    { name: 'RPA Bots', href: '/rpa', icon: Bot },
    { name: 'Catalyst Cloud', href: '/catalyst', icon: Cloud },
    { name: 'QEngine (QA)', href: '/qengine', icon: TestTube },
    { name: 'IoT Devices', href: '/iot', icon: Cpu },
    { name: 'DataPrep (ETL)', href: '/dataprep', icon: Database },
    { name: 'AI Assistant & Agents', href: '/os/ai', icon: Bot },
  ];

  const officeNavItems = [
    { name: 'Writer', href: '/writer', icon: FileText },
    { name: 'Sheet', href: '/sheet', icon: FileSpreadsheet },
    { name: 'Show', href: '/show', icon: MonitorPlay },
    { name: 'Sign & Contracts', href: '/sign', icon: PenTool },
    { name: 'Notebook', href: '/notebook', icon: Book },
    { name: 'PDFEditor', href: '/pdfeditor', icon: FileCheck },
    { name: 'Vani', href: '/vani', icon: Edit },
    { name: 'Bookings & Schedule', href: '/calendar?tab=bookings', icon: Calendar },
  ];

  const hrNavItems = [
    { name: 'HR Overview', href: '/hr', icon: LayoutDashboard },
    { name: 'Employee Info & Rosters', href: '/hr/employee-info', icon: Users },
    { name: 'Attendance & Facial Kiosk', href: '/hem/attendance', icon: Fingerprint },
    { name: 'Leave Management', href: '/hem/leave', icon: CalendarCheck },
    { name: 'Shift Management', href: '/hem/shifts', icon: CalendarDays },
    { name: 'Overtime (OT)', href: '/hem/overtime', icon: Timer },
    { name: 'Digital Onboarding', href: '/hem/onboarding', icon: UserCheck },
    { name: 'Recruitment ATS', href: '/recruitment', icon: Briefcase },
    { name: 'Engagement & Surveys', href: '/hr/engagement', icon: HeartHandshake },
    { name: 'Letters & Offers', href: '/hr/letters-mail-merge', icon: Mail },
    { name: 'Performance & Goals', href: '/hem/performance', icon: Target },
    { name: 'Policies & HR Forms', href: '/hem/policies', icon: FileCheck },
    { name: 'HR & Labour Law Reports', href: '/hr/reports', icon: Scale },
    { name: 'Exit Management', href: '/hem/exit', icon: LogOut },
  ];

  const dashboardNavItems = [
    { name: 'Employee Portal', href: '/?tab=role_dashboards&role=employee', icon: UserSquare2 },
    { name: 'Manager View', href: '/?tab=role_dashboards&role=manager', icon: Target },
    { name: 'HR View', href: '/?tab=role_dashboards&role=hr', icon: Users },
    { name: 'Mobile ESS App', href: '/mobile-ess', icon: Smartphone },
  ];

  if (isAdmin) {
    navItems.push({ name: 'Central Approvals', href: '/approvals', icon: ShieldCheck });
  }

  const allModules = [
    ...navItems.map(i => ({ ...i, category: 'General' })),
    ...crmNavItems.map(i => ({ ...i, category: 'Front Office (CRM & Sales)' })),
    ...erpNavItems.map(i => ({ ...i, category: 'Operations (Supply Chain)' })),
    ...financeNavItems.map(i => ({ ...i, category: 'Back Office & Finance' })),
    ...hrNavItems.map(i => ({ ...i, category: 'People Layer (HRM)' })),
    ...dashboardNavItems.map(i => ({ ...i, category: 'Dashboards' }))
  ];

  const deepFeatures = [
      { name: 'Unified Payments', href: '/payments', icon: CreditCard, category: 'Retail Tools' },
    { name: 'ONDC Integrations', href: '/ondc', icon: Globe, category: 'Retail Tools' },
    { name: 'Upload Product Online', href: '/ecommerce', icon: ShoppingBag, category: 'Retail Tools' },
    { name: 'Web Orders & Shipping', href: '/ecommerce', icon: Truck, category: 'Retail Tools' },
    { name: 'Omnichannel Storefront', href: '/ecommerce', icon: Globe, category: 'Retail Tools' },
    { name: 'POS Checkout System', href: '/pos', icon: ShoppingCart, category: 'Retail Tools' },
    { name: 'Scan POS Barcodes', href: '/pos', icon: Target, category: 'Retail Tools' },
    { name: 'Print POS Receipt', href: '/pos', icon: FileText, category: 'Retail Tools' },
    { name: 'Compose New Email', href: '/mail', icon: Mail, category: 'Communications' },
    { name: 'AI Email Auto-Drafts', href: '/mail', icon: Mail, category: 'Communications' },
    { name: 'Start Video Meeting', href: '/meetings', icon: Video, category: 'Communications' },
    { name: 'Meeting AI Transcripts', href: '/meetings', icon: FileCheck, category: 'Communications' },
    { name: 'Live WebSockets Testing', href: '/ai-whatsapp', icon: Zap, category: 'Developer' },
    { name: 'Storage Rules & Bin Locations', href: '/erp/inventory', icon: Package, category: 'Inventory Tasks' },
    { name: 'Stock Adjustments', href: '/erp/inventory', icon: Package, category: 'Inventory Tasks' },
    { name: 'Bill of Materials (BOM)', href: '/erp/inventory', icon: GitBranch, category: 'Inventory Tasks' },
    { name: 'Purchase Orders (PO)', href: '/erp/purchases', icon: ShoppingCart, category: 'Procurement' },
    { name: 'Goods Receipt Note (GRN)', href: '/erp/purchases', icon: FileCheck, category: 'Procurement' },
    { name: 'Vendor Bills & Payments', href: '/erp/purchases', icon: Receipt, category: 'Procurement' },
    { name: 'Journal Entries', href: '/erp/finance', icon: DollarSign, category: 'Finance Tasks' },
    { name: 'Chart of Accounts', href: '/erp/finance', icon: DollarSign, category: 'Finance Tasks' },
    { name: 'Trial Balance & P&L', href: '/erp/finance', icon: BarChart3, category: 'Finance Tasks' },
    { name: 'Ind-AS Schedule III', href: '/erp/finance', icon: FileSpreadsheet, category: 'Finance Tasks' },
    { name: 'WhatsApp Bills & Links', href: '/erp/invoicing', icon: PhoneCall, category: 'Invoicing' },
    { name: 'Proforma Invoices', href: '/erp/invoicing', icon: FileText, category: 'Invoicing' },
    { name: 'Employee Leave Requests', href: '/hem/leave', icon: CalendarCheck, category: 'HR Tasks' },
    { name: 'Leave Approvals', href: '/approvals', icon: CheckSquare, category: 'HR Tasks' },
    { name: 'Facial AI Registration', href: '/hem/attendance?tab=facial', icon: Camera, category: 'HR Tasks' },
    { name: 'Performance KPIs & Reviews', href: '/hem/performance', icon: Target, category: 'HR Tasks' },
    { name: 'PF & ESI Reports', href: '/hr/reports?tab=statutory', icon: Scale, category: 'HR Compliance' },
    { name: 'Field Service Routing', href: '/crm/tickets', icon: Compass, category: 'Service' },
    { name: 'Customer Support Tickets', href: '/crm/tickets', icon: LifeBuoy, category: 'Service' },
    { name: 'Quotations & Proposals', href: '/crm/deals', icon: BadgeDollarSign, category: 'Sales Tasks' },
    { name: 'Deal Kanban Pipeline', href: '/crm/deals', icon: LayoutDashboard, category: 'Sales Tasks' },
    { name: 'Email Campaigns', href: '/crm/campaigns', icon: Mail, category: 'Marketing' },
    { name: 'WebRTC Call Logs', href: '/crm/telephony', icon: PhoneForwarded, category: 'Communications' },
    { name: 'Expense Claims', href: '/erp/expenses', icon: Receipt, category: 'Operations' },
    { name: 'Asset Depreciation', href: '/erp/assets', icon: Laptop, category: 'Operations' },
    { name: 'Payslips & Salary', href: '/hem/payroll', icon: DollarSign, category: 'Payroll' },
    { name: 'Shift Rosters', href: '/hem/shifts', icon: CalendarDays, category: 'HR Tasks' },
    { name: 'Batches & Expiry Tracker', href: '/erp/inventory?tab=batches', icon: Package, category: 'Inventory Tasks' },
    { name: 'Low Stock Alerts & Reorder Levels', href: '/erp/inventory', icon: BellRing, category: 'Inventory Tasks' },
    { name: 'Barcode Generation', href: '/erp/inventory', icon: Package, category: 'Inventory Tasks' },
    { name: 'Warehouse Transfers', href: '/erp/inventory', icon: GitBranch, category: 'Inventory Tasks' },
    { name: 'SKU & Variant Management', href: '/erp/inventory', icon: Package, category: 'Inventory Tasks' },
    { name: 'Inventory Valuations (FIFO/LIFO)', href: '/erp/inventory', icon: BarChart3, category: 'Inventory Tasks' },
    { name: 'Supplier Ratings & Vendor Portals', href: '/erp/purchases', icon: UserSquare2, category: 'Procurement' },
    { name: 'Purchase Requisitions (PR) & RFQs', href: '/erp/purchases', icon: ShoppingCart, category: 'Procurement' },
    { name: 'Debit Notes & Purchase Returns', href: '/erp/purchases', icon: Receipt, category: 'Procurement' },
    { name: 'Cash Flow Statement', href: '/erp/finance', icon: DollarSign, category: 'Finance Tasks' },
    { name: 'Bank Reconciliation (BRS)', href: '/erp/banking', icon: FileCheck, category: 'Finance Tasks' },
    { name: 'GST & Tax Filing', href: '/erp/finance', icon: Scale, category: 'Finance Tasks' },
    { name: 'Budgeting & Cost Centers', href: '/erp/finance', icon: Target, category: 'Finance Tasks' },
    { name: 'Income Tax Declarations & TDS', href: '/hem/payroll', icon: Scale, category: 'Payroll' },
    { name: 'Salary Slips & Arrears', href: '/hem/payroll', icon: FileText, category: 'Payroll' },
    { name: 'Sales Orders (SO)', href: '/erp/invoicing?tab=salesOrders', icon: Receipt, category: 'Sales Tasks' },
    { name: 'Delivery Challans', href: '/erp/invoicing?tab=deliveryChallans', icon: Package, category: 'Sales Tasks' },
    { name: 'Lead Scoring & Funnel', href: '/crm/leads', icon: Users, category: 'Sales Tasks' },
    { name: 'SLA Monitoring & Escalations', href: '/crm/tickets', icon: Timer, category: 'Service' },
    { name: 'IT Asset Management', href: '/erp/assets', icon: Laptop, category: 'Operations' },
    { name: 'Warranty Tracking', href: '/erp/assets', icon: ShieldCheck, category: 'Operations' },
    { name: 'Gantt Charts & Milestones', href: '/erp/projects', icon: CalendarDays, category: 'Project Management' },
    { name: 'Timesheets & Resource Allocation', href: '/erp/projects', icon: Clock, category: 'Project Management' },
    { name: 'Diversity Metrics & Turnover', href: '/hr', icon: Users, category: 'HR Analytics' },
    { name: 'Credit Limits & Collections', href: '/erp/finance', icon: BadgeDollarSign, category: 'Finance Tasks' },
    { name: 'Multi-Godown Stock Matrix', href: '/erp/inventory?tab=godownMatrix', icon: Package, category: 'Inventory Hub' },
    { name: 'Inter-Godown Transfer Journal', href: '/erp/inventory?tab=transfers', icon: GitBranch, category: 'Inventory Hub' },
    { name: 'Manufacturing (BOM & Job Work)', href: '/erp/inventory?tab=manufacturing', icon: FileCheck, category: 'Inventory Hub' },
    { name: 'Physical Stock Verification & Audit', href: '/erp/inventory?tab=physicalStock', icon: ShieldCheck, category: 'Inventory Hub' },
    { name: 'Stock Movement Ledger & Valuation', href: '/erp/inventory?tab=stockLedger', icon: BarChart3, category: 'Inventory Hub' },
    { name: 'Stock Groups & Units of Measure', href: '/erp/inventory?tab=groupsUnits', icon: Package, category: 'Inventory Hub' },
    { name: '[Projects] Hub', href: '/erp/projects', icon: LayoutDashboard, category: 'Project Management' },
    { name: 'Role Dashboards (Employee, Manager, HR)', href: '/?tab=role_dashboards', icon: Users, category: 'HR Suite' },
    { name: 'Business OS Executive Pulse', href: '/?tab=business_os', icon: Target, category: 'Executive Dashboard' },
    { name: 'Multiple Companies Management', href: '/erp/admin', icon: Building2, category: 'System Settings' },
    { name: 'Multi-Currency Master', href: '/erp/finance', icon: DollarSign, category: 'Finance Tasks' },
    { name: 'Multi-Location Branches', href: '/erp/admin', icon: MapPin, category: 'System Settings' },
    { name: 'Accounting Period Locks', href: '/erp/finance', icon: Lock, category: 'Finance Tasks' },
    { name: 'Document Numbering Series', href: '/erp/invoicing', icon: FileText, category: 'Invoicing' },
    { name: 'Remote Work & Live Collaboration', href: '/chat', icon: MessageSquare, category: 'Communications' },
    { name: 'Cloud Backup & Disaster Recovery', href: '/erp/admin', icon: Cloud, category: 'System Settings' },
    { name: 'TallyPrime Edit Log (Audit Trail)', href: '/erp/finance?tab=exceptions', icon: FileCheck, category: 'Compliance' },
    { name: 'Profit & Loss Statement (P&L)', href: '/erp/finance?tab=pnl', icon: BarChart3, category: 'Finance Reports' },
    { name: 'Balance Sheet', href: '/erp/finance?tab=balanceSheet', icon: FileSpreadsheet, category: 'Finance Reports' },
    { name: 'Trial Balance', href: '/erp/finance?tab=trialBalance', icon: Scale, category: 'Finance Reports' },
    { name: 'Cash Flow', href: '/erp/finance?tab=cashFlow', icon: DollarSign, category: 'Finance Reports' },
    { name: 'Double-Entry Vouchers', href: '/erp/finance?tab=vouchers', icon: Receipt, category: 'Finance Tasks' },
    { name: 'GST IMS Inbox', href: '/erp/finance?tab=ims', icon: ShieldCheck, category: 'Finance Compliance' },
    { name: 'Cost Centres', href: '/erp/finance?tab=costCentres', icon: Building2, category: 'Finance Tasks' },
    { name: 'Financial Ratios', href: '/erp/finance?tab=ratios', icon: BarChart3, category: 'Finance Reports' },
    { name: 'Day Book Register', href: '/erp/finance?tab=dayBook', icon: BookOpen, category: 'Finance Reports' },
    { name: 'GSTR-1 Outward Supplies', href: '/erp/finance?tab=gstr1', icon: FileCheck, category: 'Finance Compliance' },
    { name: 'GSTR-3B Monthly Return', href: '/erp/finance?tab=gstr3b', icon: FileCheck, category: 'Finance Compliance' },
    { name: 'Client Outstanding & Overdue', href: '/erp/finance?tab=outstanding', icon: AlertTriangle, category: 'Finance Tasks' },
    { name: 'General Ledger & Transactions', href: '/erp/finance?tab=ledger', icon: List, category: 'Finance Reports' },
    { name: 'Manage Journal Entries', href: '/erp/finance?tab=manage', icon: Edit, category: 'Finance Tasks' },
    // --- Retail & Commerce ---
    { name: 'Point of Sale (POS)', href: '/pos', icon: ShoppingBag, category: 'Retail & Commerce' },
    { name: 'eCommerce Storefront', href: '/ecommerce', icon: ShoppingBag, category: 'Retail & Commerce' },
    { name: 'ONDC Network Integration', href: '/ondc', icon: ShoppingBag, category: 'Retail & Commerce' },
    { name: 'Payments & Checkout', href: '/payments', icon: CreditCard, category: 'Retail & Commerce' },

    // --- Marketing & Websites ---
    { name: 'Website Builder (Sites)', href: '/sites', icon: Globe, category: 'Marketing' },
    { name: 'Landing Page Builder', href: '/sites?tab=landing-pages', icon: LayoutIcon, category: 'Marketing' },
    { name: 'Domain Registration', href: '/domains', icon: Globe, category: 'Marketing' },
    { name: 'Social Media Management', href: '/social', icon: Share2, category: 'Marketing' },
    { name: 'External Surveys', href: '/hr/engagement?tab=surveys', icon: ClipboardList, category: 'Marketing' },
    { name: 'A/B Testing (PageSense)', href: '/pagesense', icon: SplitSquareHorizontal, category: 'Marketing' },
    { name: 'Webinars & Events (Backstage)', href: '/backstage', icon: Video, category: 'Marketing' },
    { name: 'Business Listings (Publish)', href: '/publish', icon: MapPin, category: 'Marketing' },
    { name: 'Community & Link-in-bio', href: '/community', icon: Users, category: 'Marketing' },
    { name: 'Journey Automation (CommandCenter)', href: '/journeys', icon: Workflow, category: 'Marketing' },

    // --- Customer Success & Service ---
    { name: 'Customer Loyalty (Thrive)', href: '/thrive', icon: HeartHandshake, category: 'Service' },
    { name: 'In-Product Guidance (DAP)', href: '/dap', icon: Compass, category: 'Service' },
    { name: 'Remote AR Support (Lens)', href: '/lens', icon: ScanFace, category: 'Service' },
    
    // --- Office & Productivity ---
    { name: 'Secure Email Hosting (Mail)', href: '/mail', icon: Mail, category: 'Workspace' },
    { name: 'Word Processor (Writer)', href: '/writer', icon: FileText, category: 'Workspace' },
    { name: 'Spreadsheets (Sheet)', href: '/sheet', icon: FileSpreadsheet, category: 'Workspace' },
    { name: 'Presentations (Show)', href: '/show', icon: MonitorPlay, category: 'Workspace' },
    { name: 'Digital Signatures (Sign)', href: '/sign', icon: PenTool, category: 'Workspace' },
    { name: 'Note-taking (Notebook)', href: '/notebook', icon: Book, category: 'Workspace' },
    { name: 'Online PDF Editor', href: '/pdfeditor', icon: FileText, category: 'Workspace' },
    { name: 'Visual Whiteboard (Vani)', href: '/vani', icon: PenTool, category: 'Workspace' },
    { name: 'Public Booking Links', href: '/calendar?tab=bookings', icon: Calendar, category: 'Workspace' },

    // --- Developer & IT Management ---
    { name: 'Low-Code App Builder (Creator)', href: '/creator', icon: Code, category: 'Developers' },
    { name: 'API Integrations (Flow)', href: '/flow', icon: Workflow, category: 'Developers' },
    { name: 'Robotic Process Automation (RPA)', href: '/rpa', icon: Bot, category: 'Developers' },
    { name: 'Cloud Hosting (Catalyst)', href: '/catalyst', icon: Cloud, category: 'Developers' },
    { name: 'Test Automation (QEngine)', href: '/qengine', icon: TestTube, category: 'Developers' },
    { name: 'IoT Devices Platform', href: '/iot', icon: Cpu, category: 'Developers' },
    { name: 'DataPrep (ETL)', href: '/dataprep', icon: Database, category: 'Developers' },
    { name: 'AI Agents & MCP', href: '/os/ai?tab=agents', icon: Bot, category: 'Developers' },

    { name: 'AI WhatsApp & Call Agent', href: '/ai-whatsapp', icon: MessageCircle, category: 'AI Services' },
    // --- IT Infrastructure & Security ---
    { name: 'Password Manager (Vault)', href: '/vault', icon: Key, category: 'IT Security' },
    { name: 'Identity & SSO (Directory)', href: '/hr/employee-info?tab=directory', icon: Fingerprint, category: 'IT Security' },
    { name: 'Device Management (MDM)', href: '/mdm', icon: Smartphone, category: 'IT Security' },
    { name: 'Server Monitoring (Site24x7)', href: '/monitoring', icon: Activity, category: 'IT Security' },
    { name: 'Patch Management', href: '/patch', icon: ShieldCheck, category: 'IT Security' },
    { name: 'Threat Detection (SIEM)', href: '/siem', icon: AlertOctagon, category: 'IT Security' },
    { name: 'Helpdesk Ticketing (ServiceDesk)', href: '/crm/tickets', icon: LifeBuoy, category: 'IT Security' },

    // --- Legal & Specialized ---
    { name: 'Contract Lifecycle Management', href: '/sign?tab=contracts', icon: Scale, category: 'Legal' },
    { name: 'Academic LMS (Classes)', href: '/classes', icon: GraduationCap, category: 'Education' },
    { name: 'Practice Management (Accounting)', href: '/practice', icon: Briefcase, category: 'Finance' },
    { name: 'Bug & Sprint Tracking', href: '/erp/projects?tab=kanban', icon: Bug, category: 'Project Management' }
  ];
  const combinedSearchIndex = [...allModules, ...deepFeatures];

  const searchResults = searchQuery.trim() === '' 
    ? [] 
    : combinedSearchIndex.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()) || m.category.toLowerCase().includes(searchQuery.toLowerCase()));

  const renderNavLinks = () => (
    <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
      {navItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-blue-50 text-blue-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-blue-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

      {/* TIER 1: FRONT OFFICE (CRM, SALES & SERVICE) */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-purple-700 uppercase tracking-wider">Front Office (CRM & Sales)</p>
          {location.pathname.startsWith('/crm') && (
            <span className="text-[9px] bg-purple-100 text-purple-800 font-extrabold px-1.5 py-0.5 rounded tracking-wider">ACTIVE</span>
          )}
        </div>
      </div>
      {crmNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-purple-50 text-purple-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-purple-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

      {/* TIER 2: OPERATIONS (SUPPLY CHAIN & ASSETS) */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider">Operations (Supply Chain)</p>
          {location.pathname.startsWith('/erp') && !['/erp/finance', '/erp/invoicing'].includes(location.pathname) && (
            <span className="text-[9px] bg-indigo-100 text-indigo-800 font-extrabold px-1.5 py-0.5 rounded tracking-wider">ACTIVE</span>
          )}
        </div>
      </div>
      {erpNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-indigo-50 text-indigo-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-indigo-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

      {/* TIER 3: BACK OFFICE & FINANCE */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Back Office & Finance</p>
          {(location.pathname === '/erp/invoicing' || location.pathname === '/erp/finance' || location.pathname === '/hem/payroll') && (
            <span className="text-[9px] bg-emerald-100 text-emerald-800 font-extrabold px-1.5 py-0.5 rounded tracking-wider">ACTIVE</span>
          )}
        </div>
      </div>
      {financeNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-emerald-50 text-emerald-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-emerald-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

      {/* TIER 4: PEOPLE LAYER (HRM & WORKFORCE) */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">People Layer (HRM)</p>
          {(location.pathname.startsWith('/hr') || location.pathname.startsWith('/hem') || location.pathname.startsWith('/recruitment')) && location.pathname !== '/hem/payroll' && (
            <span className="text-[9px] bg-blue-100 text-blue-800 font-extrabold px-1.5 py-0.5 rounded tracking-wider">ACTIVE</span>
          )}
        </div>
      </div>
      {hrNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-blue-50 text-blue-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-blue-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

            {/* TIER 5: MARKETING & WEB */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-rose-700 uppercase tracking-wider">Marketing & Web Presence</p>
        </div>
      </div>
      {marketingNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-rose-50 text-rose-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-rose-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

      {/* TIER 6: OFFICE & PRODUCTIVITY */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Office & Productivity</p>
        </div>
      </div>
      {officeNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-amber-50 text-amber-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-amber-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}


            {/* TIER 7: RETAIL & COMMERCE */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-teal-700 uppercase tracking-wider">Retail & Commerce</p>
        </div>
      </div>
      {commerceNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-teal-50 text-teal-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-teal-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}


            {/* TIER 8: DEVELOPER & AUTOMATION */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Dev & Automation</p>
        </div>
      </div>
      {developerNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-slate-800 text-white font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-slate-300" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}


            {/* TIER 9: IT & SECURITY */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-cyan-700 uppercase tracking-wider">IT Infrastructure</p>
        </div>
      </div>
      {itNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-cyan-50 text-cyan-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-cyan-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}


            {/* TIER 10: CUSTOMER SUCCESS */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-pink-700 uppercase tracking-wider">Customer Success</p>
        </div>
      </div>
      {successNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-pink-50 text-pink-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-pink-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}

      {/* TIER 11: SPECIALIZED VERTICALS */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Specialized Verticals</p>
        </div>
      </div>
      {specializedNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-emerald-50 text-emerald-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-emerald-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}


      {/* ROLE PORTALS */}
      <div className="pt-4 pb-1">
        <div className="flex items-center justify-between px-3">
          <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Role Portals</p>
          {location.pathname.startsWith('/dashboards') && (
            <span className="text-[9px] bg-amber-100 text-amber-800 font-extrabold px-1.5 py-0.5 rounded tracking-wider">ACTIVE</span>
          )}
        </div>
      </div>
      {dashboardNavItems.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className={cn(
            "flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
            location.pathname === item.href 
              ? "bg-amber-50 text-amber-700 font-semibold shadow-xs" 
              : "text-gray-700 hover:bg-gray-100"
          )}
        >
          <item.icon className={cn("mr-3 h-5 w-5", location.pathname === item.href ? "text-amber-600" : "text-gray-400")} />
          {item.name}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans relative overflow-hidden">
      {/* Mobile Sidebar Overlay Backdrop */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)} 
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Sidebar (Desktop Persistent & Mobile Drawer) */}
      <aside className={cn(
        "bg-white border-r border-gray-200 flex flex-col z-50 shadow-sm transition-transform duration-300 ease-in-out",
        "fixed inset-y-0 left-0 w-64 md:static md:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200">
          <span className="text-lg font-extrabold text-blue-600 flex items-center gap-2 tracking-tight">
            <span>Antigravity ERP</span>
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-blue-100 text-blue-800 font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider">
              BUSINESS OS
            </span>
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="p-1 rounded-md text-gray-400 hover:text-gray-600 md:hidden cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {renderNavLinks()}

        <div className="p-4 border-t border-gray-200 flex items-center justify-between">
          <div className="flex items-center">
            <div className="h-9 w-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-sm uppercase">
              {user?.name ? user.name.substring(0, 2) : 'U'}
            </div>
            <div className="ml-3 truncate max-w-[120px]">
              <p className="text-sm font-semibold text-gray-800 truncate" title={user?.name || 'User'}>
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] text-gray-500 truncate" title={user?.role || 'Employee'}>
                {user?.role || 'Employee'}
              </p>
            </div>
          </div>
          <button 
            onClick={() => {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              window.location.href = '/login';
            }}
            className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={cn(
        "flex-1 flex flex-col overflow-hidden transition-all duration-300 min-w-0",
        isHudOpen ? "xl:mr-80" : "mr-0"
      )}>
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 sm:px-6 shadow-xs z-10">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 text-gray-600 hover:text-gray-900 rounded-lg md:hidden cursor-pointer"
              title="Open Navigation"
            >
              <Menu className="w-6 h-6" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-gray-800 truncate">
              {navItems.find((i: any) => i.href === location.pathname)?.name || 
               crmNavItems.find((i: any) => i.href === location.pathname)?.name ||
               erpNavItems.find((i: any) => i.href === location.pathname)?.name ||
               financeNavItems.find((i: any) => i.href === location.pathname)?.name ||
               hrNavItems.find((i: any) => i.href === location.pathname)?.name ||
               dashboardNavItems.find((i: any) => i.href === location.pathname)?.name ||
               commerceNavItems.find((i: any) => i.href === location.pathname)?.name ||
               marketingNavItems.find((i: any) => i.href === location.pathname)?.name ||
               officeNavItems.find((i: any) => i.href === location.pathname)?.name ||
               developerNavItems.find((i: any) => i.href === location.pathname)?.name ||
               itNavItems.find((i: any) => i.href === location.pathname)?.name ||
               successNavItems.find((i: any) => i.href === location.pathname)?.name ||
               specializedNavItems.find((i: any) => i.href === location.pathname)?.name ||
               'Antigravity ERP'}
            </h1>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Global Search */}
            <div className="relative" ref={searchContainerRef}>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search..."
                  className="w-32 sm:w-64 pl-8 sm:pl-9 pr-2 sm:pr-4 py-1.5 bg-gray-100 border-transparent focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-xs sm:text-sm transition-all shadow-inner"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSearchDropdown(true);
                  }}
                  onFocus={() => setShowSearchDropdown(true)} onKeyDown={(e) => { if (e.key === 'Enter' && searchResults.length > 0) { navigate(searchResults[0].href); setShowSearchDropdown(false); setSearchQuery(''); } }}
                />
                <Search className="absolute left-2.5 top-2 w-4 h-4 text-gray-400" />
              </div>
              
              {showSearchDropdown && searchQuery && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="max-h-96 overflow-y-auto">
                    {searchResults.length > 0 ? (
                      searchResults.map((result, idx) => (
                        <div 
                          key={idx}
                          onClick={() => {
                            navigate(result.href);
                            setShowSearchDropdown(false);
                            setSearchQuery('');
                          }}
                          className="flex items-center px-4 py-3 hover:bg-blue-50 border-b border-gray-50 last:border-0 cursor-pointer transition-colors"
                        >
                          <div className="p-2 bg-blue-100 text-blue-600 rounded-lg mr-3">
                            <result.icon className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{result.name}</p>
                            <p className="text-xs text-gray-500">{result.category}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-4 text-center text-sm text-gray-500">
                        No modules found matching "{searchQuery}"
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setIsHudOpen(!isHudOpen)}
              className="flex items-center space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-blue-400 rounded-lg text-xs font-semibold shadow-sm transition-all border border-slate-700/80 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              <span className="hidden sm:inline">{isHudOpen ? 'Side HUD Active' : 'Toggle Side HUD'}</span>
              <span className="sm:hidden">HUD</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gray-50/50">
          <Outlet />
        </div>
      </main>

      {/* Dedicated Side HUD Component */}
      <SideHUD isOpen={isHudOpen} onToggle={() => setIsHudOpen(!isHudOpen)} />
    </div>
  );
}


