import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import { useSpecies } from '../../hooks/useSpecies'
import {
  DEFAULT_EDIB_GROUP, EDIB_GROUPS, buildPickerRows, buildRows, countGroups, filterRows, monthsText, sortRows, speciesName,
} from '../../lib/speciesList'
import { ObservatoryNotice } from './ObservatoryNotice'
import { ObsSelect } from './ObsSelect'
import { SpeciesPreview } from './SpeciesPreview'
import { SpeciesRow } from './SpeciesRow'
import { ScorePill } from '../ui/ScorePill'

const ALL = 'all'
const FIELD = 'rounded-xl bg-cream/[0.08] [[data-theme=light]_&]:bg-[var(--ui-filter-pill-bg)] px-3 py-2 text-[16px] md:text-sm text-cream placeholder:text-cream/40 [[data-theme=light]_&]:placeholder:text-cream/50 outline-none focus-visible:ring-2 focus-visible:ring-cream/30 transition-colors'

function Row({ row, selected, onSelect, onOpenCard, lang }) {
  const { t } = useApp()
  return (
    <SpeciesRow
      dim={row.outside || !row.inSeason}
      pickLabel={row.outside ? t.obsSpPickOutside : undefined}
      row={row}
      selected={selected}
      onPick={() => onSelect(selected ? null : row.id)}
      onOpenCard={onOpenCard}
      // The score, at the right end of the card; out of season there is none, its months say when to look for it. What lies behind the score (the conditions) is in the thermometer's card
      // One that does not fit the point has no score; pinned at the top, away from its block's heading, it says so itself
      score={row.outside
        ? selected && <span className="w-[84px] shrink-0 text-right pr-3 text-xs leading-tight text-cream">{t.obsSpNotHereShort}</span>
        : row.inSeason
        ? <ScorePill score={row.score} className="self-center mr-3" />
        : <span className="text-xs shrink-0 text-right pr-3 text-cream/80">{monthsText(row.months, lang)}</span>}
    />
  )
}

/**
 * «¿Qué seta buscas?»: the species that fit the point and the one being looked at.
 * The list is every species of the catalogue that fits altitude, forest and soil. It opens on the
 * excellent edibles; the edibility selector and a search box (scientific name, names in the app
 * language and Latin synonyms) narrow it. With text typed the search runs over the whole list (the selector is off).
 * The ones in season come first, by score; the ones out of season go after a divider, by name, with their months.
 * With text typed, the species of the catalogue that match and do not fit the point go last, under «No encaja en
 * esta zona», so that a search does not come back empty without saying why. They can be chosen too.
 * Choosing one re-asks the thermometer with that species' own temperature range.
 * It is the lower part of the zone's filters (the right column's card, the sheet or the side panel: see
 * ZoneFilters), with no card of its own. In the column the list scrolls inside; in the sheet and the panel
 * (`flow`) the whole of it scrolls. The species being looked at stays at the top of the list, whatever it is
 * narrowed to, outlined; choosing it again takes it off, like the × of its pill in the filters' head.
 * `state` is the answer of /point/species (or of the saved point's endpoint, so that the forest
 * types the author gave decide): ObservedZone asks it, because the chart needs the selected
 * species' thermal range too.
 * `summary`: the line over the list (what is in season and how good: see seasonSummary).
 */
export function SpeciesPanel({ state, selected, onSelect, className = '', summary = null, flow = false }) {
  const { t, lang } = useApp()
  const uid = useId()
  const { species: catalog } = useSpecies()
  const [group, setGroup] = useState(DEFAULT_EDIB_GROUP)
  const [query, setQuery] = useState('')
  const [viewing, setViewing] = useState(null)     // species whose card is open over the page
  const [infoOpen, setInfoOpen] = useState(false)   // pinned by a click (touch screens)
  const [infoHover, setInfoHover] = useState(false) // while the pointer or focus is on the button

  // Esc closes the explanation
  useEffect(() => {
    if (!infoOpen) return undefined
    const onKey = e => { if (e.key === 'Escape') setInfoOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [infoOpen])

  const byId = useMemo(() => new Map((catalog ?? []).map(s => [s.id, s])), [catalog])
  const rows = useMemo(() => sortRows(buildRows(state.data, byId, t, lang), lang), [state.data, byId, t, lang])
  const counts = useMemo(() => countGroups(rows), [rows])
  // With text typed the search covers everything, so a toxic or deadly species is always found
  const typing = query.trim().length > 0
  const shown = useMemo(
    () => filterRows(rows, { group: typing || group === ALL ? null : group, query }),
    [rows, group, query, typing],
  )
  // The species of the catalogue that the answer does not list do not fit the point (altitude, forest, soil).
  // With no list (loading, failed, no forest) nothing is said about any of them
  const unfit = useMemo(() => {
    if (rows.length === 0) return []
    const listed = new Set(rows.map(r => r.id))
    return buildPickerRows(catalog, lang).filter(r => !listed.has(r.id)).map(r => ({ ...r, outside: true }))
  }, [rows, catalog, lang])
  const unfitShown = useMemo(() => (typing ? filterRows(unfit, { query }) : []), [unfit, query, typing])
  // The chosen species goes first, even when the group or the text typed leaves it out, or it does not fit the point
  const pinned = selected ? rows.find(r => r.id === selected) ?? unfit.find(r => r.id === selected) ?? null : null
  const rest = pinned ? shown.filter(r => r.id !== pinned.id) : shown
  const outside = pinned ? unfitShown.filter(r => r.id !== pinned.id) : unfitShown
  // Choosing one moves it to the top: the list goes there to show it
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const listRef = useRef(null)
  const lastSelected = useRef(selected)
  useEffect(() => {
    if (lastSelected.current === selected) return
    lastSelected.current = selected
    for (const el of [rootRef.current, listRef.current]) if (el) el.scrollTop = 0
  }, [selected])
  const card = viewing && (catalog ?? []).find(s => s.id === viewing)
  // Groups with nothing to show are left out, except the one chosen
  const groups = EDIB_GROUPS.filter(g => counts[g] > 0 || g === group)
  // Whatever is picked (or taken off) clears the text typed
  const pick = id => { setQuery(''); onSelect(id) }

  return (
    <aside ref={rootRef} aria-labelledby={`${uid}-title`} data-testid="species-panel" className={`h-full min-h-0 flex flex-col gap-2 px-3 pb-3 transition-opacity ${flow ? 'overflow-y-auto overscroll-contain' : ''} ${state.stale ? 'opacity-70' : ''} ${className}`}>
      <h3 id={`${uid}-title`} className="sr-only">{t.obsSpChoose}</h3>

      {/* The search and the edibility, on one line */}
      {rows.length > 0 && (
        <div className="shrink-0 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={16} aria-hidden="true" className="absolute left-[11px] top-1/2 -translate-y-1/2 text-cream/50 pointer-events-none" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              aria-label={t.obsSpSearchLabel}
              placeholder={t.obsSpSearchShort}
              autoComplete="off"
              className={`${FIELD} w-full h-[44px] !pl-[33px] ${query ? '!pr-10' : '!pr-1'} [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-cancel-button]:appearance-none`}
            />
            {/* Own clear button: the browser's native one is blue and ignores the theme */}
            {query && (
              <button
                type="button"
                // The focus stays on the field: the button goes with the text
                onClick={() => { setQuery(''); searchRef.current?.focus() }}
                aria-label={t.obsSpSearchClear}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full hover:bg-cream/10 transition-colors"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--color-cream-rgb))" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          <label htmlFor={`${uid}-edib`} className="sr-only">{t.obsSpEdib}</label>
          <ObsSelect id={`${uid}-edib`} value={typing ? ALL : group} disabled={typing} onChange={e => setGroup(e.target.value)} className="shrink-0 w-[156px] [&_select]:!h-[44px] [&_select]:!text-[16px] md:[&_select]:!text-sm [[data-theme=light]_&_select]:!bg-[var(--ui-filter-pill-bg)]">
            <option value={ALL}>{t.obsSpAll} ({rows.length})</option>
            {groups.map(g => <option key={g} value={g}>{t[g]} ({counts[g]})</option>)}
          </ObsSelect>
        </div>
      )}

      <div className="shrink-0 flex items-center gap-1">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-cream/80">{summary}</p>
        <div
          className="relative"
          onMouseEnter={() => setInfoHover(true)}
          onMouseLeave={() => setInfoHover(false)}
        >
          <button
            type="button"
            onClick={() => setInfoOpen(o => !o)}
            onFocus={() => setInfoHover(true)}
            onBlur={() => { setInfoHover(false); setInfoOpen(false) }}
            aria-expanded={infoOpen}
            aria-describedby={`${uid}-info`}
            aria-label={t.obsSpInfoLabel}
            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-cream/80 hover:text-cream hover:bg-cream/10 transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5" />
              <path d="M12 7.5v.5" />
            </svg>
          </button>
          <p
            id={`${uid}-info`}
            role="tooltip"
            hidden={!(infoOpen || infoHover)}
            className="absolute right-0 top-full mt-1 z-30 w-72 max-w-[80vw] rounded-xl px-3 py-2.5 text-[13px] leading-relaxed text-cream bg-modal/95 backdrop-blur-sm border border-cream/20 shadow-lg"
          >
            {t.obsSpInfo}
          </p>
        </div>
      </div>

      {state.status === 'loading' && !state.data && <p className="text-sm text-cream/60 animate-pulse">{t.obsSpLoading}</p>}
      {state.status === 'error' && <ObservatoryNotice error={state.error} onRetry={state.retry} />}
      {state.status === 'ready' && rows.length === 0 && (
        <p className="text-sm text-cream/70">{state.data?.reason === 'no_forest' ? t.obsSpNoForest : t.obsSpEmpty}</p>
      )}
      {rows.length > 0 && (
        <>
          {pinned || rest.length > 0 || outside.length > 0 ? (
            <ul
              ref={listRef}
              data-testid="species-scroll"
              tabIndex={0}
              aria-label={t.obsSpListLabel}
              className={`space-y-2 pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/50 rounded-xl ${flow ? 'shrink-0' : 'flex-1 min-h-0 overflow-y-auto'}`}
            >
              {pinned && <Row key={pinned.id} row={pinned} lang={lang} selected onSelect={pick} onOpenCard={setViewing} />}
              {rest.map((row, i) => (
                <Fragment key={row.id}>
                  {/* Where the species out of season begin (each of them says its months, so the divider is for the eye only) */}
                  {!row.inSeason && (i === 0 || rest[i - 1].inSeason) && (
                    <li aria-hidden="true" data-testid="out-of-season" className="flex items-center gap-2 pt-1 text-[11px] uppercase tracking-[0.06em] text-cream/75">
                      <span className="h-px flex-1 bg-cream/25" />{t.obsSpOutOfSeason}<span className="h-px flex-1 bg-cream/25" />
                    </li>
                  )}
                  <Row row={row} lang={lang} selected={false} onSelect={pick} onOpenCard={setViewing} />
                </Fragment>
              ))}
              {outside.length > 0 && (
                <li data-testid="outside-zone" className="pt-1 space-y-1">
                  <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.06em] text-cream/75">
                    <span aria-hidden="true" className="h-px flex-1 bg-cream/25" />{t.obsSpNotHere}<span aria-hidden="true" className="h-px flex-1 bg-cream/25" />
                  </p>
                  <p className="text-[12px] leading-snug text-center text-cream/80">{t.obsSpNotHereNote}</p>
                </li>
              )}
              {outside.map(row => <Row key={row.id} row={row} lang={lang} selected={false} onSelect={pick} onOpenCard={setViewing} />)}
            </ul>
          ) : null}
          {shown.length === 0 && unfitShown.length === 0 && <p className="text-sm text-cream/70">{t.obsSpNoMatch}</p>}
        </>
      )}
      {card && <SpeciesPreview species={card} onClose={() => setViewing(null)} />}
    </aside>
  )
}
