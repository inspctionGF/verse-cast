import { ExternalLink, Heart, LifeBuoy, ListChecks, Sparkles, Users } from 'lucide-react'
import {
  VERSECAST_APP_NAME,
  VERSECAST_COPYRIGHT,
  VERSECAST_CREDITS,
  VERSECAST_KEY_FEATURES,
  VERSECAST_LICENSE_LABEL,
  VERSECAST_OVERVIEW,
  VERSECAST_SUPPORT,
} from '@verse-cast/shared'

interface AboutSectionProps {
  appVersion?: string | null
}

export function AboutSection({ appVersion }: AboutSectionProps) {
  return (
    <div className="vc-prefs-section">
      <h2 className="vc-prefs-section-title">À propos</h2>
      <p className="vc-prefs-section-desc">
        Présentation, fonctionnalités, crédits et assistance pour {VERSECAST_APP_NAME}.
      </p>

      <section className="vc-prefs-about-block">
        <h3 className="vc-prefs-about-heading">
          <Sparkles className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
          Aperçu
        </h3>
        <p className="vc-prefs-about-text">{VERSECAST_OVERVIEW}</p>
        {appVersion ? (
          <p className="vc-prefs-about-version">
            Version {appVersion}
          </p>
        ) : null}
      </section>

      <section className="vc-prefs-about-block">
        <h3 className="vc-prefs-about-heading">
          <ListChecks className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
          Fonctionnalités clés
        </h3>
        <ul className="vc-prefs-about-features">
          {VERSECAST_KEY_FEATURES.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      <section className="vc-prefs-about-block">
        <h3 className="vc-prefs-about-heading">
          <Users className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
          Crédits
        </h3>
        <ul className="vc-prefs-about-credits">
          {VERSECAST_CREDITS.map((entry) => (
            <li key={entry.role} className="vc-prefs-about-credit">
              <p className="vc-prefs-about-credit-role">{entry.role}</p>
              <p className="vc-prefs-about-credit-name">{entry.name}</p>
              <p className="vc-prefs-about-credit-detail">{entry.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="vc-prefs-about-block">
        <h3 className="vc-prefs-about-heading">
          <LifeBuoy className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
          Support
        </h3>
        <p className="vc-prefs-about-text">{VERSECAST_SUPPORT.intro}</p>
        <ul className="vc-prefs-about-support">
          {VERSECAST_SUPPORT.channels.map((channel) => (
            <li key={channel.label} className="vc-prefs-about-support-row">
              <span className="vc-prefs-about-support-label">{channel.label}</span>
              {channel.href ? (
                <a
                  href={channel.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vc-prefs-about-support-link"
                >
                  {channel.value}
                  <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={2} />
                </a>
              ) : (
                <span className="vc-prefs-about-support-value">{channel.value}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <p className="vc-prefs-note vc-prefs-about-footer">
        <Heart className="inline h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />{' '}
        {VERSECAST_COPYRIGHT} · Licence {VERSECAST_LICENSE_LABEL} (au choix).
      </p>
    </div>
  )
}
