import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Badge as AmplifyBadge, Divider } from '@aws-amplify/ui-react'
import {
  Activity,
  BellRing,
  BriefcaseMedical,
  Check,
  ChevronDown,
  FolderOpen,
  History,
  LayoutGrid,
  LogIn,
  Menu,
  RotateCcw,
  Type,
  UserPlus,
  X,
} from 'lucide-react'
import { DEMO_PATIENT, UI_COPY } from '../data/fixtures'
import { INITIAL_FAMILY_PROFILES } from '../domain/profiles'
import { ProfileContext } from './profileStore'
import { AddFamilyMemberModal } from './AddFamilyMemberModal'
import { useSession, type SessionMode } from './SessionContext'
import { ConfirmDialog, ToastViewport } from '../ui/primitives'
import { UploadModal } from '../features/records/UploadModal'
import { Atmosphere } from '../ui/Atmosphere'
import { PackBuilderModal } from '../features/sharing/PackBuilderModal'
import { RecipientPreviewModal } from '../features/sharing/RecipientPreviewModal'

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: LayoutGrid, end: true },
  { to: '/records', label: 'Records', icon: FolderOpen, end: false },
  { to: '/tracking', label: 'Readings', icon: Activity, end: false },
  { to: '/timeline', label: 'Timeline', icon: History, end: false },
  { to: '/visit-pack', label: 'Visit Pack', icon: BriefcaseMedical, end: false },
  { to: '/reminders', label: 'Reminders', icon: BellRing, end: false },
] as const

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const profileCtx = useContext(ProfileContext)
  const profiles = profileCtx?.profiles ?? INITIAL_FAMILY_PROFILES
  const activeProfile = profileCtx?.activeProfile ?? {
    id: 'aarav',
    name: DEMO_PATIENT.name,
    initials: DEMO_PATIENT.initials,
    relation: 'Self' as const,
    phoneNumber: '+919825012345',
    preferredLanguage: 'hi' as const,
  }
  const {
    mode,
    reset,
    toasts,
    dismissToast,
    closeUploadModal,
    closeReadingModal,
    closePackModal,
    closeRecipientPreview,
  } = useSession()

  const [menuState, setMenuState] = useState({ path: location.pathname, profile: false, mobile: false })
  const [largeText, setLargeText] = useState(false)
  const [pendingResetMode, setPendingResetMode] = useState<SessionMode | null>(null)
  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  const prevPathRef = useRef(location.pathname)

  const profileOpen = menuState.path === location.pathname && menuState.profile
  const mobileNavOpen = menuState.path === location.pathname && menuState.mobile

  const setProfileOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setMenuState((prev) => {
      const current = prev.path === location.pathname && prev.profile
      return {
        path: location.pathname,
        mobile: false,
        profile: typeof next === 'function' ? next(current) : next,
      }
    })
  }

  const setMobileNavOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setMenuState((prev) => {
      const current = prev.path === location.pathname && prev.mobile
      return {
        path: location.pathname,
        profile: false,
        mobile: typeof next === 'function' ? next(current) : next,
      }
    })
  }

  // Senior-friendly text size toggle (in-memory only, resets on refresh)
  useEffect(() => {
    document.documentElement.dataset.textSize = largeText ? 'large' : 'normal'
  }, [largeText])

  // Close transient dialogs when the route changes
  useEffect(() => {
    if (prevPathRef.current === location.pathname) return
    prevPathRef.current = location.pathname
    document.documentElement.scrollTop = 0
    closeUploadModal()
    closeReadingModal()
    closePackModal()
    closeRecipientPreview()
  }, [
    location.pathname,
    closeUploadModal,
    closeReadingModal,
    closePackModal,
    closeRecipientPreview,
  ])

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (!profileRef.current?.contains(e.target as Node)) {
        setMenuState((prev) => ({ ...prev, profile: false }))
      }
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuState((prev) => ({ ...prev, profile: false, mobile: false }))
      }
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [])

  return (
    <div className="vault-shell flex min-h-screen flex-col text-[#132238]">
      <Atmosphere home={location.pathname === '/'} />
      {/* Header */}
      <header className="vault-nav sticky z-30">
        <div className="mx-auto flex h-[74px] w-full max-w-[1220px] items-center justify-between gap-3 px-4 sm:px-6">
          <NavLink
            to="/"
            className="flex shrink-0 items-center rounded-xl py-1 pr-2"
            style={{ gap: '10px' }}
          >
            <img
              src="/brand/vault-mark.svg"
              alt=""
              width={40}
              className="block h-auto w-10 shrink-0 rounded-lg"
            />
            <span className="text-lg font-bold tracking-tight text-[#132238]">MediVault</span>
          </NavLink>

          {/* Desktop 6-destination navigation — single crisp bottom bar, no double box */}
          <nav aria-label="Primary navigation" className="hidden h-full items-center gap-1 lg:flex">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative inline-flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-[14px] transition-colors xl:px-3.5 xl:text-[15px] ${
                    isActive
                      ? 'font-bold text-[#205eb5]'
                      : 'font-medium text-[#58697e] hover:text-[#17283e]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    <span>{label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2 -bottom-px left-2 h-[3px] rounded-t-full bg-[#205eb5]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Text size + Profile menu + mobile menu button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={largeText}
              onClick={() => setLargeText((prev) => !prev)}
              title="Toggle larger text for easier reading"
              className={`hidden min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 text-xs font-bold sm:inline-flex ${
                largeText
                  ? 'border-[#205EB5] bg-[#EAF3FF] text-[#1355A8]'
                  : 'border-[#DAE3EE] bg-white text-[#43566C] hover:bg-[#F3F6FA]'
              }`}
            >
              <Type className="h-3.5 w-3.5" aria-hidden="true" />
              {largeText ? 'A−' : 'A+'}
            </button>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((prev) => !prev)}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[#DAE3EE] bg-white py-1 pr-3 pl-1.5 text-sm font-semibold text-[#132238] hover:bg-[#F3F6FA]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF3FF] text-xs font-bold text-[#1355A8]">
                  {activeProfile.initials}
                </span>
                <span className="hidden whitespace-nowrap sm:inline lg:hidden xl:inline">{activeProfile.name}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#43566C]" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  aria-label="Profile and settings"
                  className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-[#DAE3EE] bg-white p-2 shadow-xl"
                >
                  <div className="px-3 py-2">
                    <p className="text-[11px] font-bold tracking-wide text-[#58697E] uppercase">
                      Family profiles
                    </p>
                    <p className="text-xs text-[#58697E]">
                      Switch between family members · {mode === 'sample' ? 'Active' : 'Empty'}
                    </p>
                  </div>

                  <div className="flex flex-col gap-0.5 py-1">
                    {profiles.map((member) => {
                      const selected = member.id === activeProfile.id
                      return (
                        <button
                          key={member.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          onClick={() => {
                            profileCtx?.switchProfile(member.id)
                            closeReadingModal()
                            closeRecipientPreview()
                            setProfileOpen(false)
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                            selected ? 'bg-[#EAF3FF] text-[#1355A8]' : 'text-[#132238] hover:bg-[#F5F8FA]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                selected ? 'bg-[#205EB5] text-white' : 'bg-[#EEF2F6] text-[#132238]'
                              }`}
                            >
                              {member.initials}
                            </span>
                            <span>
                              <span className="block font-bold leading-tight">{member.name}</span>
                              <span className="block text-[11px] text-[#58697E]">
                                {member.relation}
                                {member.age ? ` · ${member.age} yrs` : ''}
                              </span>
                            </span>
                          </span>
                          {selected ? (
                            <Check className="h-4 w-4 shrink-0 text-[#205EB5]" aria-hidden="true" />
                          ) : (
                            <AmplifyBadge size="small" variation="info">
                              {member.relation}
                            </AmplifyBadge>
                          )}
                        </button>
                      )
                    })}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false)
                        closeReadingModal()
                        setAddMemberOpen(true)
                      }}
                      className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#205EB5] hover:bg-[#EAF3FF]"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Add family member
                    </button>
                  </div>

                  <Divider className="my-1.5" />

                  <div className="flex flex-col gap-0.5 py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setLargeText((prev) => !prev)}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-[#132238] hover:bg-[#EAF3FF] sm:hidden"
                    >
                      <Type className="h-4 w-4 text-[#205EB5]" aria-hidden="true" />
                      {largeText ? 'Normal text size' : 'Larger text size'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false)
                        setPendingResetMode('sample')
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-[#132238] hover:bg-[#EAF3FF]"
                    >
                      <RotateCcw className="h-4 w-4 text-[#205EB5]" aria-hidden="true" />
                      Restore records
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false)
                        setPendingResetMode('empty')
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-[#132238] hover:bg-[#EAF3FF]"
                    >
                      <RotateCcw className="h-4 w-4 text-[#43566C]" aria-hidden="true" />
                      Start empty
                    </button>
                    <NavLink
                      to="/auth"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#132238] hover:bg-[#EAF3FF]"
                    >
                      <LogIn className="h-4 w-4 text-[#205EB5]" aria-hidden="true" />
                      Sign in / Switch account
                    </NavLink>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[#DAE3EE] text-[#132238] hover:bg-[#EAF3FF] lg:hidden"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Tablet & mobile navigation drawer */}
        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#DAE3EE] bg-white px-4 py-2 lg:hidden"
          >
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-12 items-center gap-3 rounded-xl px-4 py-2.5 text-[15px] font-medium ${
                        isActive
                          ? 'bg-[#EAF3FF] font-semibold text-[#205EB5]'
                          : 'text-[#43566C] hover:bg-[#F3F6FA]'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main className="vault-main mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 sm:px-6 sm:py-7">
        {children}
      </main>

      <footer className="border-t border-[#DAE3EE] bg-white px-4 py-3 text-center text-xs text-[#43566C]">
        MediVault · Personal health records organised simply
      </footer>

      <UploadModal />
      
      <PackBuilderModal />
      <RecipientPreviewModal />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />

      {addMemberOpen && (
        <AddFamilyMemberModal open={addMemberOpen} onClose={() => setAddMemberOpen(false)} />
      )}

      <ConfirmDialog
        open={Boolean(pendingResetMode)}
        title={pendingResetMode === 'empty' ? 'Start with an empty vault?' : 'Restore default records?'}
        message={UI_COPY.resetConfirm}
        confirmLabel={pendingResetMode === 'empty' ? 'Start empty' : 'Restore records'}
        tone="danger"
        onConfirm={() => {
          if (pendingResetMode) reset(pendingResetMode)
          setPendingResetMode(null)
        }}
        onCancel={() => setPendingResetMode(null)}
      />
    </div>
  )
}
