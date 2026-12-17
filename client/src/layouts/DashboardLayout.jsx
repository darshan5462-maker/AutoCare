import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Car,
  CalendarClock,
  ClipboardList,
  Package,
  FileText,
  CreditCard,
  BellRing,
  BarChart3,
  Database,
  ShieldCheck,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  UserCircle,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Wrench,
  History,
  CalendarPlus,
  Plus,
  Headphones,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';
import { formatDateTime } from '../utils/format';

const STAFF_NAV = [
  { label: 'Dashboard', to: '/staff/dashboard', icon: LayoutDashboard },
  { label: 'Job Cards', to: '/staff/job-cards', icon: ClipboardList },
  { label: 'Appointments', to: '/staff/appointments', icon: CalendarClock },
  { label: 'Vehicles', to: '/staff/vehicles', icon: Car },
  { label: 'Customers', to: '/staff/customers', icon: Users },
  { label: 'Spare Parts', to: '/staff/inventory', icon: Package },
  { label: 'Invoices', to: '/staff/invoices', icon: FileText },
  { label: 'Payments', to: '/staff/payments', icon: CreditCard },
  { label: 'Maintenance', to: '/staff/maintenance', icon: BellRing },
  { label: 'Reports', to: '/staff/reports', icon: BarChart3 },
  { label: 'NoSQL Demo', to: '/staff/nosql-demo', icon: Database },
  { label: 'Audit Logs', to: '/staff/audit-logs', icon: ShieldCheck },
];

const CUSTOMER_NAV = [
  { label: 'My Vehicles', to: '/customer/dashboard', icon: Car },
  { label: 'Vehicle Garage', to: '/customer/vehicles', icon: LayoutDashboard },
  { label: 'Book Service', to: '/customer/book-service', icon: CalendarPlus },
  { label: 'Appointments', to: '/customer/appointments', icon: CalendarClock },
  { label: 'Live Tracking', to: '/customer/services', icon: Wrench },
  { label: 'Service History', to: '/customer/history', icon: History },
  { label: 'Invoices', to: '/customer/invoices', icon: FileText },
  { label: 'Maintenance', to: '/customer/maintenance', icon: BellRing },
  { label: 'Profile', to: '/customer/profile', icon: UserCircle },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isStaff = user?.role === 'staff';

  // Slim icon rail by default for Staff (matching Reference Image 1 & 3), expanded sidebar for Customer (matching Reference Image 2)
  const [staffExpanded, setStaffExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);

  const navItems = isStaff ? STAFF_NAV : CUSTOMER_NAV;

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.data || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore transient errors
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/search', { params: { q } });
        setSearchResults(data.data);
        setSearchOpen(true);
      } catch {
        setSearchResults(null);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleMarkRead = async (notif) => {
    try {
      if (!notif.isRead) {
        await api.patch(`/notifications/${notif._id}/read`);
        fetchNotifications();
      }
      setNotifOpen(false);
      if (notif.link) navigate(notif.link);
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      fetchNotifications();
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const profileRoute = isStaff ? '/staff/profile' : '/customer/profile';
  const currentNav = navItems.find((n) => location.pathname.startsWith(n.to));

  // Staff Rail (Matches Image 1 vibrant violet slim icon rail + Image 3 dark mode)
  const StaffSidebarContent = ({ isMobile = false }) => {
    const showLabels = staffExpanded || isMobile;
    return (
      <div className="relative flex h-full flex-col bg-gradient-to-b from-[#6D28D9] via-[#5B21B6] to-[#4C1D95] dark:from-[#13192B] dark:via-[#111727] dark:to-[#0D1220] text-indigo-100 border-r border-indigo-900/20 dark:border-[#1E2942]">
        {/* Edge collapse/expand button */}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setStaffExpanded((e) => !e)}
            className="hidden lg:flex absolute -right-3 top-6 z-20 h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-md hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title={staffExpanded ? 'Collapse rail' : 'Expand sidebar labels'}
          >
            {staffExpanded ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        )}

        {/* Brand + Compact Workshop Badge */}
        <div className="flex flex-col items-center px-2.5 pt-4 pb-3 border-b border-white/10">
          <Link
            to="/staff/dashboard"
            className={`flex items-center gap-2.5 w-full ${showLabels ? 'px-1.5' : 'justify-center'}`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#5B21B6] shadow-md">
              <Wrench className="h-5 w-5" />
            </div>
            {showLabels && (
              <div className="truncate">
                <p className="text-base font-extrabold tracking-tight text-white">AutoCare</p>
                <p className="text-[10px] uppercase tracking-wider text-indigo-200/80">Workshop</p>
              </div>
            )}
          </Link>

          {!showLabels ? (
            <div className="mt-3 w-full rounded-xl bg-black/25 py-2 text-center">
              <p className="text-xs font-bold text-white">PRO</p>
              <p className="text-[9px] text-indigo-200/80">Suite</p>
            </div>
          ) : null}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-indigo-200 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* All 12 items compactly sized so Dashboard -> Audit Logs never clips */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => isMobile && setMobileOpen(false)}
                title={!showLabels ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center rounded-xl transition-all ${
                    showLabels ? 'gap-3 px-3 py-2 text-xs font-medium' : 'justify-center py-2.5'
                  } ${
                    isActive
                      ? 'bg-white text-[#5B21B6] shadow-md dark:bg-[#6D28D9] dark:text-white'
                      : 'text-indigo-100/80 hover:bg-white/12 hover:text-white'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {showLabels && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Settings Link */}
        <div className="border-t border-white/10 p-2.5">
          <NavLink
            to="/staff/profile"
            title={!showLabels ? 'Profile & Settings' : undefined}
            className={({ isActive }) =>
              `flex items-center rounded-xl transition-all ${
                showLabels ? 'gap-3 px-3 py-2 text-xs font-medium' : 'justify-center py-2.5'
              } ${
                isActive
                  ? 'bg-white text-[#5B21B6]'
                  : 'text-indigo-100/80 hover:bg-white/12 hover:text-white'
              }`
            }
          >
            <Settings className="h-[18px] w-[18px] shrink-0" />
            {showLabels && <span className="truncate">Settings</span>}
          </NavLink>
        </div>
      </div>
    );
  };

  // Customer Sidebar (Matches Image 2 clean white + warm orange active pill)
  const CustomerSidebarContent = ({ isMobile = false }) => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80 text-slate-700 dark:bg-[#13192B] dark:border-[#1E2942] dark:text-slate-300">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100 dark:border-[#1E2942]">
        <Link to="/customer/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EA580C] text-white shadow-sm">
            <Wrench className="h-4 w-4" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              AutoCare
            </p>
            <p className="text-[10px] text-slate-400">Owner Portal</p>
          </div>
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-orange-50 text-[#EA580C] font-semibold dark:bg-orange-950/40 dark:text-orange-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100 dark:border-[#1E2942]">
        <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
          <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Need help?</p>
            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
              Call us at <span className="font-semibold text-[#EA580C]">+91 20 2748 9012</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const hasSearchHits =
    searchResults &&
    (searchResults.customers?.length ||
      searchResults.vehicles?.length ||
      searchResults.appointments?.length ||
      searchResults.serviceRecords?.length ||
      searchResults.spareParts?.length);

  return (
    <div className="flex h-screen overflow-hidden bg-[#F6F7FB] dark:bg-[#0B0F19]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:block shrink-0 transition-all duration-200 ${
          isStaff ? (staffExpanded ? 'w-56' : 'w-[76px]') : 'w-60'
        }`}
      >
        {isStaff ? <StaffSidebarContent /> : <CustomerSidebarContent />}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw]">
            {isStaff ? <StaffSidebarContent isMobile /> : <CustomerSidebarContent isMobile />}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="no-print flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/70 bg-white px-4 sm:px-6 dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Title + Workshop Subtitle (Image 1 Header Style) */}
            <div className="hidden md:flex items-center gap-4 min-w-0">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                {currentNav?.label || 'AutoCare'}
              </h1>
              {isStaff && (
                <div className="hidden xl:block border-l border-slate-200 pl-4 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    AutoCare Service Centre
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Plot 42, MIDC Automotive Hub, Pune - 411018
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Compact Search */}
            <div ref={searchRef} className="relative w-44 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults && setSearchOpen(true)}
                placeholder="Search reg no, job card..."
                className="w-full rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-[#273352] dark:bg-[#0B0F19] dark:text-slate-100"
              />
              {searchOpen && searchQuery.trim().length >= 2 && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 max-h-96 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-[#273352] dark:bg-[#13192B]">
                  {!hasSearchHits ? (
                    <p className="px-3 py-4 text-center text-xs text-slate-500">
                      No matching records for &ldquo;{searchQuery}&rdquo;
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.vehicles?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Vehicles</p>
                          {searchResults.vehicles.map((v) => (
                            <button
                              key={v._id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                                navigate(isStaff ? '/staff/vehicles' : '/customer/vehicles');
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="font-medium text-slate-900 dark:text-white">
                                {v.registrationNumber} — {v.make} {v.model}
                              </span>
                              <span className="text-slate-400">{v.currentOdometer} km</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.serviceRecords?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Job Cards</p>
                          {searchResults.serviceRecords.map((sr) => (
                            <button
                              key={sr._id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                                navigate(isStaff ? `/staff/job-cards/${sr._id}` : '/customer/services');
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="font-medium text-slate-900 dark:text-white">
                                {sr.jobCardNumber} ({sr.vehicleId?.registrationNumber})
                              </span>
                              <span className="text-indigo-600 dark:text-indigo-400">{sr.serviceStatus}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.customers?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Customers</p>
                          {searchResults.customers.map((c) => (
                            <button
                              key={c._id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                                navigate(`/staff/customers/${c._id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="font-medium text-slate-900 dark:text-white">{c.name}</span>
                              <span className="text-slate-400">{c.phone}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.spareParts?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Spare Parts</p>
                          {searchResults.spareParts.map((sp) => (
                            <button
                              key={sp._id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                                navigate('/staff/inventory');
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="font-medium text-slate-900 dark:text-white">
                                {sp.partCode} — {sp.partName}
                              </span>
                              <span className="text-slate-400">Qty: {sp.availableQuantity}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {isStaff && (
              <Link
                to="/staff/job-cards"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5B21B6] transition whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" /> New Job Card
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EA580C] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-[#273352] dark:bg-[#13192B]">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E2942]">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">
                        You are all caught up.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => handleMarkRead(n)}
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                            !n.isRead ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                              {n.title}
                            </p>
                            {!n.isRead && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                            {n.message}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white ${
                    isStaff ? 'bg-[#6D28D9]' : 'bg-[#EA580C]'
                  }`}
                >
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="hidden md:block leading-tight">
                  <p className="max-w-[120px] truncate text-xs font-bold text-slate-900 dark:text-white">
                    {user?.name}
                  </p>
                  <p className="text-[10px] capitalize text-slate-400">
                    {user?.designation || user?.role}
                  </p>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#273352] dark:bg-[#13192B]">
                  <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {user?.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate(profileRoute);
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <UserCircle className="h-4 w-4" /> Profile &amp; Security
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
