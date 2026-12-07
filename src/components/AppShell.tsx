import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Sparkles,
  UserCircle,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types/briefready';
import { BrandMark } from './AuthViews';

export type NavRoute =
  | 'overview'
  | 'new_project'
  | 'projects'
  | 'intelligence'
  | 'briefs'
  | 'settings'
  | 'help'
  | 'profile';

interface AppShellProps {
  user: UserProfile;
  activeRoute: NavRoute;
  activeProjectName?: string;
  activeProjectIsDemo?: boolean;
  onNavigate: (route: NavRoute) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const PRIMARY_NAV: Array<{ id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'new_project', label: 'New Project', icon: PlusCircle },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'intelligence', label: 'Requirement Intelligence', icon: Sparkles },
  { id: 'briefs', label: 'Project Briefs', icon: FileCheck2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<NavRoute, string> = {
  overview: 'Overview',
  new_project: 'New Project',
  projects: 'My Projects',
  intelligence: 'Requirement Intelligence',
  briefs: 'Project Briefs',
  settings: 'Account Settings',
  help: 'Help & Support',
  profile: 'User Profile',
};

export function AppShell({
  user,
  activeRoute,
  activeProjectName,
  activeProjectIsDemo,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelectRoute = (route: NavRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer = false) => (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E7E5F0]">
      <div>
        {/* Brand Section: Logo + Product Name Only */}
        <div
          className={`flex items-center justify-between h-16 px-4 border-b border-[#E7E5F0] ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectRoute('overview')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA] rounded-lg"
          >
            <BrandMark size={28} />
            {(!collapsed || isMobileDrawer) && (
              <span className="font-display text-lg text-[#242333] whitespace-nowrap">BriefReady</span>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-[#5A5870] hover:text-[#242333] hover:bg-[#FAFAFA]"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-[#5A5870] hover:text-[#242333] hover:bg-[#F5F1FF] transition-colors"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Primary Workflow Navigation */}
        <nav aria-label="Primary navigation" className="p-3 space-y-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRoute(item.id)}
                title={collapsed && !isMobileDrawer ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-[#F5F1FF] text-[#242333] shadow-[inset_0_0_0_1px_#DDD6FE]'
                    : 'text-[#5A5870] hover:bg-[#FAFAFA] hover:text-[#242333]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#7C5DFA]' : 'text-[#5A5870]'}`}
                />
                {(!collapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section */}
      <div className="p-3 border-t border-[#E7E5F0] space-y-1">
        <button
          type="button"
          onClick={() => handleSelectRoute('help')}
          title={collapsed && !isMobileDrawer ? 'Help & Support' : undefined}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          } ${
            activeRoute === 'help'
              ? 'bg-[#F5F1FF] text-[#242333]'
              : 'text-[#5A5870] hover:bg-[#FAFAFA] hover:text-[#242333]'
          }`}
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>Help &amp; Support</span>}
        </button>

        <button
          type="button"
          onClick={() => handleSelectRoute('profile')}
          title={collapsed && !isMobileDrawer ? 'User Profile' : undefined}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          } ${
            activeRoute === 'profile'
              ? 'bg-[#F5F1FF] text-[#242333]'
              : 'text-[#5A5870] hover:bg-[#FAFAFA] hover:text-[#242333]'
          }`}
        >
          <UserCircle className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span className="truncate">{user.name}</span>}
        </button>

        <button
          type="button"
          onClick={() => handleSelectRoute('settings')}
          title={collapsed && !isMobileDrawer ? 'Account Settings' : undefined}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          } ${
            activeRoute === 'settings'
              ? 'bg-[#F5F1FF] text-[#242333]'
              : 'text-[#5A5870] hover:bg-[#FAFAFA] hover:text-[#242333]'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>Account Settings</span>}
        </button>

        <button
          type="button"
          onClick={onLogout}
          title={collapsed && !isMobileDrawer ? 'Logout' : undefined}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#5A5870] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors whitespace-nowrap ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-[#242333] flex">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#242333]/35"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 border-b border-[#E7E5F0] bg-white px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#5A5870] hover:text-[#242333] hover:bg-[#FAFAFA]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#5A5870] whitespace-nowrap">BriefReady</span>
              <span className="text-[#C4C0D8]" aria-hidden="true">/</span>
              <span className="font-medium text-[#242333] whitespace-nowrap">
                {ROUTE_TITLES[activeRoute]}
              </span>
              {activeProjectName && (activeRoute === 'intelligence' || activeRoute === 'briefs') && (
                <>
                  <span className="text-[#C4C0D8] hidden sm:inline" aria-hidden="true">/</span>
                  <span className="hidden sm:inline text-[#5A5870] truncate max-w-[260px]">
                    {activeProjectName}
                  </span>
                  {activeProjectIsDemo && (
                    <span className="hidden sm:inline text-xs font-medium text-[#7C5DFA]">
                      · DEMO DATA
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeRoute !== 'new_project' && (
              <button
                type="button"
                onClick={() => onNavigate('new_project')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
