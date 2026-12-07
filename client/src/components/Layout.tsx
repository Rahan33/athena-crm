import { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search, Users, LayoutDashboard, MessageSquare, Video, FolderGit2, Zap, LogOut,
  Briefcase, UserSquare2, Receipt, PhoneCall, Clock, DollarSign, Target,
  Bot, CheckSquare, LifeBuoy, Package, ShieldCheck, Laptop, Menu, X, MapPin, Cloud, Lock, BookOpen,
  AlertTriangle, List, Edit, ShoppingBag, CreditCard, Globe, Layout as LayoutIcon, Share2, ClipboardList,
  SplitSquareHorizontal, Workflow, ScanFace, MonitorPlay, PenTool, Book, Code, TestTube, Cpu, Database,
  Key, Activity, AlertOctagon, GraduationCap, Calendar, FileSpreadsheet, Compass, FileCheck, Mail,
  GitBranch, BarChart3, UserCheck, BellRing, FolderLock, HeartHandshake, Scale, Building2,
  Fingerprint, CalendarCheck, CalendarDays, Timer, Camera, Smartphone,
  FileText, ShoppingCart, BadgeDollarSign, PhoneForwarded, MessageCircle, Truck, Bell, ChevronDown
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import SideHUD from './SideHUD';

function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

type DomainModule =
  | 'CRM'
  | 'HR'
  | 'ERP'
  | 'Finance'
  | 'POS'
  | 'eCommerce'
  | 'Office'
  | 'AI'
  | 'IT'
  | 'Admin';

interface NavLinkItem {
  name: string;
  href: string;
  icon: any;
}

interface DomainGroup {
  number: string;
  title: string;
  module: DomainModule;
  badgeColor: string;
  activeBg: string;
  activeIcon: string;
  items: NavLinkItem[];
}

const DOMAIN_GROUPS: DomainGroup[] = [
  {
    number: '1',
    title: 'CRM & Sales',
    module: 'CRM',
    badgeColor: 'text-purple-700',
    activeBg: 'bg-purple-50 text-purple-700',
    activeIcon: 'text-purple-600',
    items: [
      { name: 'CRM Overview', href: '/crm', icon: Briefcase },
      { name: 'Leads Pipeline', href: '/crm/leads', icon: Users },
      { name: 'Customers & Accounts', href: '/crm/customers', icon: UserSquare2 },
      { name: 'Deals & Quotes', href: '/crm/deals', icon: BadgeDollarSign },
      { name: 'Goals & Campaigns', href: '/crm/campaigns', icon: Target },
      { name: 'Support Tickets', href: '/crm/tickets', icon: LifeBuoy },
      { name: 'Telephony & Comms', href: '/crm/telephony', icon: PhoneForwarded },
      { name: 'Unified Comms Log', href: '/crm/communications', icon: PhoneCall },
      { name: 'Customer Loyalty (Thrive)', href: '/thrive', icon: HeartHandshake },
      { name: 'In-App Guides (DAP)', href: '/dap', icon: Compass },
      { name: 'AR Support (Lens)', href: '/lens', icon: ScanFace }
    ]
  },
  {
    number: '2',
    title: 'HR & People',
    module: 'HR',
    badgeColor: 'text-teal-700',
    activeBg: 'bg-teal-50 text-teal-700',
    activeIcon: 'text-teal-600',
    items: [
      { name: 'HR Overview', href: '/hr', icon: LayoutDashboard },
      { name: 'Employees & Rosters', href: '/hr/employee-info', icon: Users },
      { name: 'Attendance (Kiosk)', href: '/hem/attendance', icon: Fingerprint },
      { name: 'Shift Management', href: '/hem/shifts', icon: CalendarDays },
      { name: 'Leave Management', href: '/hem/leave', icon: CalendarCheck },
      { name: 'Overtime (OT)', href: '/hem/overtime', icon: Timer },
      { name: 'Recruitment ATS', href: '/recruitment', icon: Briefcase },
      { name: 'Digital Onboarding', href: '/hem/onboarding', icon: UserCheck },
      { name: 'Offers & Letters', href: '/hr/letters-mail-merge', icon: Mail },
      { name: 'Performance & Reviews', href: '/hem/performance', icon: Target },
      { name: 'Engagement & Surveys', href: '/hr/engagement', icon: HeartHandshake },
      { name: 'Policies & HR Forms', href: '/hem/policies', icon: FileCheck },
      { name: 'Learning (LMS)', href: '/classes', icon: GraduationCap },
      { name: 'Exit Management', href: '/hem/exit', icon: LogOut },
      { name: 'HR & Labour Law Reports', href: '/hr/reports', icon: Scale },
      { name: 'Role & ESS Portals', href: '/?tab=role_dashboards', icon: Smartphone }
    ]
  },
  {
    number: '3',
    title: 'ERP & Operations',
    module: 'ERP',
    badgeColor: 'text-indigo-700',
    activeBg: 'bg-indigo-50 text-indigo-700',
    activeIcon: 'text-indigo-600',
    items: [
      { name: 'Purchase & GRN', href: '/erp/purchases', icon: ShoppingCart },
      { name: 'Inventory & BOM', href: '/erp/inventory', icon: Package },
      { name: 'Projects, Tasks & Bugs', href: '/erp/projects', icon: FolderGit2 },
      { name: 'Asset Lifecycle', href: '/erp/assets', icon: Laptop },
      { name: 'Expenses & Claims', href: '/erp/expenses', icon: Receipt }
    ]
  },
  {
    number: '4',
    title: 'Finance & Accounting',
    module: 'Finance',
    badgeColor: 'text-emerald-700',
    activeBg: 'bg-emerald-50 text-emerald-700',
    activeIcon: 'text-emerald-600',
    items: [
      { name: 'Sales & Invoicing', href: '/erp/invoicing', icon: FileText },
      { name: 'Ledger & Reports', href: '/erp/finance', icon: DollarSign },
      { name: 'Banking & BRS', href: '/erp/banking', icon: FileCheck },
      { name: 'Payments', href: '/payments', icon: CreditCard },
      { name: 'Payroll & Statutory Hub', href: '/hem/payroll', icon: Receipt },
      { name: 'Accounting Practice', href: '/practice', icon: Briefcase }
    ]
  },
  {
    number: '5',
    title: 'POS & Retail',
    module: 'POS',
    badgeColor: 'text-orange-700',
    activeBg: 'bg-orange-50 text-orange-700',
    activeIcon: 'text-orange-600',
    items: [
      { name: 'POS Terminal & Shifts', href: '/pos', icon: ShoppingBag }
    ]
  },
  {
    number: '6',
    title: 'eCommerce & Marketing',
    module: 'eCommerce',
    badgeColor: 'text-pink-700',
    activeBg: 'bg-pink-50 text-pink-700',
    activeIcon: 'text-pink-600',
    items: [
      { name: 'eCommerce Storefront', href: '/ecommerce', icon: ShoppingBag },
      { name: 'ONDC Integrations', href: '/ondc', icon: Globe },
      { name: 'Sites & Landing Pages', href: '/sites', icon: Globe },
      { name: 'Domains (DNS)', href: '/domains', icon: ShieldCheck },
      { name: 'Social', href: '/social', icon: Share2 },
      { name: 'PageSense & CRO', href: '/pagesense', icon: SplitSquareHorizontal },
      { name: 'Publish & Listings', href: '/publish', icon: MapPin },
      { name: 'Community', href: '/community', icon: Users },
      { name: 'Journeys', href: '/journeys', icon: Workflow },
      { name: 'Backstage Events', href: '/backstage', icon: CalendarDays }
    ]
  },
  {
    number: '7',
    title: 'Office & Collaboration',
    module: 'Office',
    badgeColor: 'text-sky-700',
    activeBg: 'bg-sky-50 text-sky-700',
    activeIcon: 'text-sky-600',
    items: [
      { name: 'Mail', href: '/mail', icon: Mail },
      { name: 'Calendar & Bookings', href: '/calendar', icon: Calendar },
      { name: 'Chat & Collaboration', href: '/chat', icon: MessageSquare },
      { name: 'Video Meetings', href: '/meetings', icon: Video },
      { name: 'Writer', href: '/writer', icon: FileText },
      { name: 'Sheet', href: '/sheet', icon: FileSpreadsheet },
      { name: 'Show', href: '/show', icon: MonitorPlay },
      { name: 'Notebook', href: '/notebook', icon: Book },
      { name: 'PDFEditor', href: '/pdfeditor', icon: FileCheck },
      { name: 'Vani Whiteboard', href: '/vani', icon: Edit },
      { name: 'Files & Document Vault', href: '/files', icon: FolderLock },
      { name: 'Sign & Contracts', href: '/sign', icon: PenTool }
    ]
  },
  {
    number: '8',
    title: 'AI & Automation',
    module: 'AI',
    badgeColor: 'text-violet-700',
    activeBg: 'bg-violet-50 text-violet-700',
    activeIcon: 'text-violet-600',
    items: [
      { name: 'AI Assistant & Agents', href: '/os/ai', icon: Bot },
      { name: 'AI WhatsApp Engine', href: '/ai-whatsapp', icon: MessageCircle },
      { name: 'Workflows (API Flow)', href: '/flow', icon: Workflow },
      { name: 'RPA Bots', href: '/rpa', icon: Bot },
      { name: 'DataPrep (ETL)', href: '/dataprep', icon: Database }
    ]
  },
  {
    number: '9',
    title: 'IT & Security',
    module: 'IT',
    badgeColor: 'text-slate-700',
    activeBg: 'bg-slate-100 text-slate-900',
    activeIcon: 'text-slate-700',
    items: [
      { name: 'Password Vault', href: '/vault', icon: Lock },
      { name: 'Identity & Directory', href: '/hr/employee-info?tab=directory', icon: Fingerprint },
      { name: 'Devices (MDM)', href: '/mdm', icon: Smartphone },
      { name: 'Patch Manager', href: '/patch', icon: ShieldCheck },
      { name: 'Server Monitoring', href: '/monitoring', icon: Activity },
      { name: 'Threat Detect (SIEM)', href: '/siem', icon: AlertOctagon },
      { name: 'IoT Devices', href: '/iot', icon: Cpu },
      { name: 'Internal IT ServiceDesk', href: '/crm/tickets?category=IT', icon: LifeBuoy }
    ]
  },
  {
    number: '10',
    title: 'Admin & Developer',
    module: 'Admin',
    badgeColor: 'text-amber-700',
    activeBg: 'bg-amber-50 text-amber-800',
    activeIcon: 'text-amber-600',
    items: [
      { name: 'Admin Console & Roles', href: '/erp/admin', icon: ShieldCheck },
      { name: 'Persistent Audit Logs', href: '/erp/admin?tab=editLog', icon: FileCheck },
      { name: 'App Creator', href: '/creator', icon: Code },
      { name: 'Catalyst Cloud', href: '/catalyst', icon: Cloud },
      { name: 'QEngine (QA)', href: '/qengine', icon: TestTube }
    ]
  }
];

function userCanViewModule(user: any, module: DomainModule): boolean {
  if (!user) return true;
  const role = (user.role || 'Employee').trim();
  if (role === 'Super Admin' || role === 'Admin') return true;
  if (user.permissions && user.permissions[module]) {
    const access: string[] = user.permissions[module].access || [];
    return !(access.length === 1 && access[0] === 'NONE') && access.length > 0;
  }
  const fallbackAllow: Record<string, DomainModule[]> = {
    'Module Admin': ['CRM', 'HR', 'ERP', 'Finance', 'POS', 'eCommerce', 'Office', 'AI', 'IT'],
    Manager: ['CRM', 'HR', 'ERP', 'Finance', 'POS', 'eCommerce', 'Office', 'AI'],
    Employee: ['CRM', 'HR', 'ERP', 'Finance', 'POS', 'Office', 'AI', 'IT'],
    HR: ['HR', 'Finance', 'Office', 'AI'],
    Finance: ['CRM', 'HR', 'ERP', 'Finance', 'POS', 'eCommerce', 'Office', 'AI'],
    Sales: ['CRM', 'ERP', 'Finance', 'eCommerce', 'Office', 'AI'],
    'IT Admin': ['AI', 'IT', 'Admin'],
    Customer: ['CRM', 'Finance']
  };
  return (fallbackAllow[role] || ['Office']).includes(module);
}

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isHudOpen, setIsHudOpen] = useState(false);
  const [collapsedDomains, setCollapsedDomains] = useState<Record<string, boolean>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSearchDropdown(false);
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target as Node)) {
        setShowNotifMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (window.innerWidth >= 1280) {
      setIsHudOpen(true);
    }
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setNotifications(data);
      }
    } catch {
      // ignore offline polling errors
    }
  };

  useEffect(() => {
    void loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, []);

  const userStr = localStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  const globalShellItems: NavLinkItem[] = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Approvals Inbox', href: '/approvals', icon: CheckSquare }
  ];

  const visibleGroups = DOMAIN_GROUPS.filter(g => userCanViewModule(user, g.module));

  const deepFeatures = [
    { name: 'Unified Payments', href: '/payments', icon: CreditCard, category: 'Finance' },
    { name: 'ONDC Integrations', href: '/ondc', icon: Globe, category: 'eCommerce' },
    { name: 'POS Checkout System', href: '/pos', icon: ShoppingCart, category: 'POS & Retail' },
    { name: 'Journal Entries & Chart of Accounts', href: '/erp/finance', icon: DollarSign, category: 'Finance' },
    { name: 'Trial Balance, P&L & Balance Sheet', href: '/erp/finance?tab=pnl', icon: BarChart3, category: 'Finance' },
    { name: 'WhatsApp Bills & Invoices', href: '/erp/invoicing', icon: FileText, category: 'Finance' },
    { name: 'Bank Reconciliation (BRS)', href: '/erp/banking', icon: FileCheck, category: 'Finance' },
    { name: 'Leave & OT Approvals', href: '/approvals', icon: CheckSquare, category: 'Global Shell' },
    { name: 'Facial AI Attendance Kiosk', href: '/hem/attendance?tab=facial', icon: Camera, category: 'HR & People' },
    { name: 'PF & ESI Labour Law Reports', href: '/hr/reports?tab=statutory', icon: Scale, category: 'HR & People' },
    { name: 'Quotations & Deal Pipeline', href: '/crm/deals', icon: BadgeDollarSign, category: 'CRM & Sales' },
    { name: 'WebRTC Softphone & Call Logs', href: '/crm/telephony', icon: PhoneForwarded, category: 'CRM & Sales' },
    { name: 'Roles & Permissions Matrix', href: '/erp/admin?tab=roles', icon: ShieldCheck, category: 'Admin & Developer' },
    { name: 'Tenant & Branch Isolation', href: '/erp/admin', icon: Building2, category: 'Admin & Developer' },
    { name: 'Persistent Security Audit Log', href: '/erp/admin?tab=editLog', icon: List, category: 'Admin & Developer' },
    { name: 'AI Agents & MCP Terminal', href: '/os/ai?tab=agents', icon: Bot, category: 'AI & Automation' },
    { name: 'Public Booking Links', href: '/calendar?tab=bookings', icon: Calendar, category: 'Office' },
    { name: 'Bug & Sprint Kanban', href: '/erp/projects?tab=kanban', icon: Target, category: 'ERP & Operations' }
  ];

  const allNavModules = [
    ...globalShellItems.map(i => ({ ...i, category: 'Global Shell' })),
    ...visibleGroups.flatMap(g => g.items.map(i => ({ ...i, category: `${g.number}. ${g.title}` })))
  ];

  const combinedSearchIndex = [...allNavModules, ...deepFeatures];
  const searchResults = searchQuery.trim() === ''
    ? []
    : combinedSearchIndex.filter(m =>
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.category.toLowerCase().includes(searchQuery.toLowerCase())
      );

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const markAllRead = async () => {
    await fetch('/api/notifications/read-all', { method: 'POST' }).catch(() => null);
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const toggleGroup = (key: string) => {
    setCollapsedDomains(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const currentFull = location.pathname + location.search;
  const activePageTitle =
    globalShellItems.find(i => i.href === location.pathname)?.name ||
    visibleGroups.flatMap(g => g.items).find(i => (i.href.includes('?') ? currentFull === i.href : location.pathname === i.href))?.name ||
    'Athena Business OS';

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans relative overflow-hidden">
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      {/* 10-Domain Global Shell Sidebar */}
      <aside className={cn(
        'bg-white border-r border-gray-200 flex flex-col z-50 shadow-sm transition-transform duration-300 ease-in-out',
        'fixed inset-y-0 left-0 w-64 md:static md:translate-x-0',
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="h-16 flex items-center justify-between px-5 border-b border-gray-200">
          <span className="text-lg font-extrabold text-blue-600 flex items-center gap-2 tracking-tight">
            <span>Athena OS</span>
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-blue-100 text-blue-800 font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider">
              ENTERPRISE
            </span>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="p-1 rounded-md text-gray-400 hover:text-gray-600 md:hidden cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {globalShellItems.map((item) => {
            const active = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  'flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors',
                  active ? 'bg-blue-50 text-blue-700 font-semibold shadow-xs' : 'text-gray-700 hover:bg-gray-100'
                )}
              >
                <item.icon className={cn('mr-3 h-4 w-4', active ? 'text-blue-600' : 'text-gray-400')} />
                {item.name}
              </Link>
            );
          })}

          {visibleGroups.map((group) => {
            const isCollapsed = !!collapsedDomains[group.module];
            return (
              <div key={group.module} className="pt-3">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.module)}
                  className="w-full flex items-center justify-between px-3 pb-1 text-left group cursor-pointer"
                >
                  <p className={cn('text-[11px] font-bold uppercase tracking-wider', group.badgeColor)}>
                    {group.number}. {group.title}
                  </p>
                  <ChevronDown className={cn('w-3.5 h-3.5 text-gray-400 transition-transform', isCollapsed && '-rotate-90')} />
                </button>
                {!isCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = item.href.includes('?')
                        ? currentFull === item.href
                        : location.pathname === item.href;
                      return (
                        <Link
                          key={item.name}
                          to={item.href}
                          className={cn(
                            'flex items-center px-3 py-2 rounded-md text-xs font-medium transition-colors',
                            active ? `${group.activeBg} font-semibold shadow-xs` : 'text-gray-700 hover:bg-gray-100'
                          )}
                        >
                          <item.icon className={cn('mr-2.5 h-4 w-4 shrink-0', active ? group.activeIcon : 'text-gray-400')} />
                          <span className="truncate">{item.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-200 flex items-center justify-between">
          <div className="flex items-center min-w-0">
            <div className="h-9 w-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-sm uppercase shrink-0">
              {user?.name ? user.name.substring(0, 2) : 'U'}
            </div>
            <div className="ml-3 truncate">
              <p className="text-sm font-semibold text-gray-800 truncate" title={user?.name || 'User'}>
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] font-bold text-blue-600 truncate" title={user?.role || 'Employee'}>
                {user?.role || 'Employee'} • {user?.department || 'General'}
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
        'flex-1 flex flex-col overflow-hidden transition-all duration-300 min-w-0',
        isHudOpen ? 'xl:mr-80' : 'mr-0'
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
              {activePageTitle}
            </h1>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Global Search */}
            <div className="relative" ref={searchContainerRef}>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search modules..."
                  className="w-32 sm:w-64 pl-8 sm:pl-9 pr-2 sm:pr-4 py-1.5 bg-gray-100 border-transparent focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-lg text-xs sm:text-sm transition-all shadow-inner"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSearchDropdown(true);
                  }}
                  onFocus={() => setShowSearchDropdown(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchResults.length > 0) {
                      navigate(searchResults[0].href);
                      setShowSearchDropdown(false);
                      setSearchQuery('');
                    }
                  }}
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

            {/* Global Notifications Bell */}
            <div className="relative" ref={notifContainerRef}>
              <button
                onClick={() => setShowNotifMenu(s => !s)}
                className="relative p-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-600 transition-colors cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-rose-600 text-white text-[10px] font-bold rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifMenu && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-800">Notifications</span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-[11px] font-semibold text-blue-600 hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-gray-400 text-center">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            setShowNotifMenu(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={`p-3 cursor-pointer hover:bg-blue-50/50 ${!n.isRead ? 'bg-blue-50/30' : ''}`}
                        >
                          <p className="text-xs font-bold text-gray-800">{n.title}</p>
                          <p className="text-[11px] text-gray-600 mt-0.5">{n.message}</p>
                        </div>
                      ))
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

      <SideHUD isOpen={isHudOpen} onToggle={() => setIsHudOpen(!isHudOpen)} />
    </div>
  );
}
