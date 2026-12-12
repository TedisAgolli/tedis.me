import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowUpRight, Github, Linkedin, Twitter } from 'lucide-react'
import { LcdScreen, ModulePanel } from '../components/Hardware'
import { SITE } from '../data/site'
import { useGithubRepos } from '../lib/queries'
import { playClick } from '../lib/sound'

export const Route = createFileRoute('/')({
  component: HomePage,
})

const SOCIALS = [
  {
    name: 'GitHub',
    handle: '@TedisAgolli',
    href: SITE.links.github,
    icon: Github,
  },
  {
    name: 'LinkedIn',
    handle: 'in/tedisagolli',
    href: SITE.links.linkedin,
    icon: Linkedin,
  },
  {
    name: 'Twitter',
    handle: '@TedisAgolli',
    href: SITE.links.twitter,
    icon: Twitter,
  },
] as const

function HomePage() {
  const reposQuery = useGithubRepos()
  const repoCount = reposQuery.data ? Object.keys(reposQuery.data).length : null

  return (
    <div className="space-y-4">
      <ModulePanel>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {SITE.name}
        </h1>
        <p className="mt-1 text-sm text-[var(--hw-muted)]">{SITE.role}</p>

        {repoCount !== null ? (
          <LcdScreen className="mt-4">
            GITHUB · {repoCount} PUBLIC REPOS
          </LcdScreen>
        ) : null}
      </ModulePanel>

      <ModulePanel unit="EXPERIMENTS">
        <Link
          to="/light-table"
          onClick={() => playClick('press')}
          className="hw-key group flex w-full flex-col items-stretch gap-3.5 p-4 text-left no-underline sm:flex-row sm:items-center"
        >
          {/* Miniature backlit luminous white light-table preview with real multiply translucency */}
          <div
            aria-hidden="true"
            className="relative h-24 w-full shrink-0 overflow-hidden rounded-lg border border-black/10 bg-white shadow-[inset_0_0_16px_rgba(0,0,0,0.03)] sm:h-20 sm:w-32"
          >
            {/* Pale cyan sheet */}
            <div className="absolute left-3 top-2 h-8 w-16 -rotate-2 rounded-[1px] bg-[#bfeef9] opacity-90 mix-blend-multiply transition-transform duration-300 group-hover:translate-x-0.5" />
            {/* Radiant magenta disc */}
            <div className="absolute left-4 top-6 h-11 w-11 rounded-full bg-[#f236d9] opacity-95 mix-blend-multiply transition-transform duration-300 group-hover:translate-x-1.5" />
            {/* Sunlit lemon-yellow disc */}
            <div className="absolute left-11 top-5 h-10 w-10 rounded-full bg-[#faf23c] opacity-95 mix-blend-multiply transition-transform duration-300 group-hover:-translate-x-1" />
            {/* Matte dark plastic mirror square */}
            <div className="absolute right-3 top-9 h-7 w-7 rotate-6 rounded-[1px] bg-[#5a493c] opacity-90 mix-blend-multiply transition-transform duration-300 group-hover:-rotate-2" />
            {/* Cobalt triangle accent */}
            <div
              className="absolute bottom-2 left-10 h-5 w-6 bg-[#3ed8f7] opacity-90 mix-blend-multiply transition-transform duration-300 group-hover:-translate-y-0.5"
              style={{ clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)' }}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-[var(--hw-text)]">
                Light Table
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--hw-muted)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
            <p className="mt-1 font-sans text-xs font-normal leading-relaxed tracking-normal text-[var(--hw-muted)]">
              A bright white backlit table with translucent acrylic shapes,
              optical glass, markers, and tactile physics inspired by SFMOMA.
            </p>
          </div>
        </Link>
      </ModulePanel>

      <ModulePanel unit="SOCIALS">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SOCIALS.map((social) => {
            const Icon = social.icon
            return (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playClick('press')}
                className="hw-key flex-col items-start justify-between gap-2.5 p-4 text-left no-underline"
              >
                <div className="flex w-full items-center justify-between">
                  <Icon className="h-4 w-4 text-[var(--hw-accent)]" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--hw-muted)]" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--hw-text)]">
                    {social.name}
                  </div>
                  <div className="mt-0.5 text-[11px] font-normal text-[var(--hw-muted)]">
                    {social.handle}
                  </div>
                </div>
              </a>
            )
          })}
        </div>
      </ModulePanel>
    </div>
  )
}
