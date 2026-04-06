import clsx from 'clsx'
import type { PropsWithChildren, ReactNode } from 'react'

interface PanelProps extends PropsWithChildren {
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
}

export function Panel({ title, subtitle, actions, className, children }: PanelProps) {
  return (
    <section className={clsx('panel', className)}>
      <header className="panel-header">
        <div>
          <p className="panel-kicker">{title}</p>
          {subtitle ? <h2>{subtitle}</h2> : null}
        </div>
        {actions ? <div className="panel-actions">{actions}</div> : null}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}
