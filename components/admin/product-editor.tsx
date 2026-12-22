'use client'

import { useMutation, useQuery } from 'convex/react'
import { ArrowLeft, CircleAlert, ExternalLink, ImageOff, PackageSearch, Plus, Trash2 } from 'lucide-react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/catalyst/badge'
import { Button } from '@/components/catalyst/button'
import { Input } from '@/components/catalyst/input'
import { Select } from '@/components/catalyst/select'
import { Switch, SwitchField } from '@/components/catalyst/switch'
import { Label, Description } from '@/components/catalyst/fieldset'
import { Textarea } from '@/components/catalyst/textarea'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { ProductImage } from '@/components/browse/product-image'
import { EmptyState } from '@/components/ui/empty-state'
import { Price } from '@/components/ui/price'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { CATEGORIES, CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import { KNOWN_RETAILERS, TIERS, computeBestPrice, isCategory, type Category, type Tier } from '@/lib/catalog/types'
import { pluralize } from '@/lib/ui/format'
import { FieldShell, LinesInput, SpecInput, fieldId } from './field-controls'
import {
  blankDraft,
  draftFromProduct,
  issueMap,
  newPriceKey,
  productFromDraft,
  sameDraft,
  slugify,
  todayIso,
  validateDraft,
  type Issues,
  type ProductDraft,
} from './product-draft'
import { draftFromSpecs, specSections, type SpecDraftValue } from './spec-fields'
import { useRevalidateProducts } from './use-revalidate'

const TIER_LABEL: Record<Tier, string> = { budget: 'Budget', mid: 'Mid-range', premium: 'Premium', flagship: 'Flagship' }
const PAGE = 'mx-auto w-full max-w-7xl px-4 pt-6 pb-32 sm:px-6 sm:pt-10 lg:px-8 lg:pb-24'

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

/** /admin/products/<id>: load the stored row, then edit it. */
export function EditProduct({ id }: { id: string }) {
  const product = useQuery(api.admin.getProduct, { id: id as Id<'products'> })
  if (product === undefined) return <EditorSkeleton />
  if (product === null) {
    return (
      <div className={PAGE}>
        <EmptyState
          icon={PackageSearch}
          title="This product doesn't exist"
          description="It may have been deleted. Go back to the catalog and pick another."
          action={
            <Button outline href="/admin">
              Back to catalog
            </Button>
          }
        />
      </div>
    )
  }
  return (
    <ProductForm
      key={product._id}
      id={product._id}
      initial={draftFromProduct(product)}
      hasUploadedImage={product.hasUploadedImage}
      previewImageUrl={product.previewImageUrl}
    />
  )
}

/** /admin/products/new(?category=tv): a blank product, hidden until it is ready. */
export function NewProduct({ category }: { category: string | null }) {
  const start: Category = category && isCategory(category) ? category : 'tv'
  const initial = useMemo(() => blankDraft(start), [start])
  return <ProductForm id={null} initial={initial} hasUploadedImage={false} />
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

function ProductForm({
  id,
  initial,
  hasUploadedImage,
  previewImageUrl,
}: {
  id: Id<'products'> | null
  initial: ProductDraft
  hasUploadedImage: boolean
  previewImageUrl?: string | null
}) {
  const router = useRouter()
  const save = useMutation(api.admin.saveProduct)
  const revalidate = useRevalidateProducts()
  const [baseline, setBaseline] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [issues, setIssues] = useState<Issues>({})
  const [showIssues, setShowIssues] = useState(false)
  const [saving, setSaving] = useState(false)
  // New products derive the slug from brand + model until the slug is typed by hand.
  const [slugTouched, setSlugTouched] = useState(id !== null)
  const summaryRef = useRef<HTMLDivElement>(null)

  const dirty = !sameDraft(draft, baseline)
  const isNew = id === null
  const meta = CATEGORY_BY_KEY[draft.category]

  // Re-check live once the first save attempt showed issues, so fixed fields clear as you type.
  useEffect(() => {
    if (showIssues) setIssues(validateDraft(draft))
  }, [draft, showIssues])

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const update = useCallback(<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
  }, [])

  // Auto slug for new products.
  useEffect(() => {
    if (slugTouched) return
    const s = slugify(draft.brand, draft.model)
    setDraft((d) => (d.slug === s ? d : { ...d, slug: s }))
  }, [draft.brand, draft.model, slugTouched])

  const setSpec = useCallback((key: string, value: SpecDraftValue) => {
    setDraft((d) => ({ ...d, specs: { ...d.specs, [key]: value } }))
  }, [])

  function changeCategory(next: Category) {
    setDraft((d) => ({ ...d, category: next, specs: draftFromSpecs(next, null) }))
  }

  const focusFirstIssue = (map: Issues) => {
    const first = Object.keys(map)[0]
    if (first === undefined) return
    requestAnimationFrame(() => {
      const el = document.getElementById(fieldId(first)) ?? summaryRef.current
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
        el.focus({ preventScroll: true })
      }
    })
  }

  async function onSave() {
    if (saving) return
    const local = validateDraft(draft)
    setShowIssues(true)
    setIssues(local)
    if (Object.keys(local).length > 0) {
      focusFirstIssue(local)
      return
    }
    setSaving(true)
    try {
      const result = await save({
        id: id ?? undefined,
        product: productFromDraft(draft),
        hidden: draft.hidden,
      })
      if (!result.ok) {
        const map = issueMap(result.issues)
        setIssues(map)
        focusFirstIssue(map)
        return
      }
      revalidate(result.slug, result.previousSlug)
      setBaseline(draft)
      setShowIssues(false)
      setIssues({})
      if (isNew) {
        showBuildToast({ message: `Created ${draft.name}` })
        router.replace(`/admin/products/${result.id}`)
      } else {
        showBuildToast({
          message: result.previousSlug ? `Saved. The page moved to /product/${result.slug}` : `Saved ${draft.name}`,
        })
      }
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'That didn’t save. Check your connection and try again.'), tone: 'err' })
    } finally {
      setSaving(false)
    }
  }

  // Cmd/Ctrl+S saves.
  const saveRef = useRef(onSave)
  saveRef.current = onSave
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void saveRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const issueCount = Object.keys(issues).length
  const err = (path: string) => (showIssues || issues[path] ? issues[path] : undefined)
  const slugChanged = !isNew && draft.slug !== baseline.slug

  return (
    <div className={PAGE}>
      <NextLink
        href="/admin"
        className="inline-flex items-center gap-1.5 rounded-md text-sm/6 text-fg-muted hover:text-fg"
      >
        <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Catalog
      </NextLink>

      <header className="mt-4 flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl/8 font-semibold tracking-[-0.025em] text-pretty text-fg sm:text-3xl/9">
            {isNew ? `New ${lowerFirst(meta.label)}` : baseline.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm/6 text-fg-muted">
            <span>{meta.label}</span>
            {!isNew && <span className="font-mono text-xs text-fg-subtle">{baseline.slug}</span>}
            {baseline.hidden && !isNew && <Badge>Hidden</Badge>}
          </p>
        </div>
        {!isNew && !baseline.hidden && (
          <Button outline href={`/product/${baseline.slug}`} target="_blank" rel="noreferrer">
            <ExternalLink data-slot="icon" />
            View on site
          </Button>
        )}
      </header>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void onSave()
        }}
        className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]"
      >
        <div className="min-w-0 space-y-8">
          {showIssues && issueCount > 0 && (
            <div ref={summaryRef} role="alert" className="flex gap-3 rounded-lg bg-err-soft px-4 py-3 text-sm/6 text-fg">
              <CircleAlert aria-hidden="true" className="mt-1 size-4 shrink-0 text-err" strokeWidth={1.9} />
              <div>
                <p className="font-medium">Fix {pluralize(issueCount, 'field')} before saving</p>
                <ul className="mt-1 space-y-0.5 text-fg-muted">
                  {Object.entries(issues)
                    .slice(0, 6)
                    .map(([path, message]) => (
                      <li key={path}>
                        <a href={`#${fieldId(path)}`} className="underline decoration-fg/30 underline-offset-2 hover:decoration-err">
                          {labelForPath(path, draft.category)}
                        </a>
                        : {message}
                      </li>
                    ))}
                  {issueCount > 6 && <li>and {issueCount - 6} more</li>}
                </ul>
              </div>
            </div>
          )}

          <Panel title="Product">
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
              <FieldShell path="category" label="Category" error={err('category')}>
                {({ id: fid, invalid }) =>
                  isNew ? (
                    <Select id={fid} invalid={invalid} value={draft.category} onChange={(e) => changeCategory(e.target.value as Category)}>
                      {CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <p id={fid} className="py-1.5 text-sm/6 text-fg">
                      {meta.label} <span className="text-fg-subtle">· can&apos;t change</span>
                    </p>
                  )
                }
              </FieldShell>
              <FieldShell path="tier" label="Tier" error={err('tier')}>
                {({ id: fid }) => (
                  <Select id={fid} value={draft.tier} onChange={(e) => update('tier', e.target.value as Tier)}>
                    {TIERS.map((t) => (
                      <option key={t} value={t}>
                        {TIER_LABEL[t]}
                      </option>
                    ))}
                  </Select>
                )}
              </FieldShell>
              <TextField path="brand" label="Brand" required value={draft.brand} error={err('brand')} onChange={(v) => update('brand', v)} />
              <TextField
                path="model"
                label="Model number"
                required
                mono
                value={draft.model}
                error={err('model')}
                onChange={(v) => update('model', v)}
              />
              <TextField
                path="name"
                label="Display name"
                hint="Brand, line and size, as shoppers say it."
                required
                className="sm:col-span-2"
                value={draft.name}
                error={err('name')}
                onChange={(v) => update('name', v)}
              />
              <TextField
                path="slug"
                label="Slug"
                hint={slugChanged ? `Links to /product/${baseline.slug} stop working.` : isNew && !slugTouched ? 'Made from brand and model until you edit it.' : undefined}
                required
                mono
                value={draft.slug}
                error={err('slug')}
                onChange={(v) => {
                  setSlugTouched(true)
                  update('slug', v)
                }}
              />
              <TextField
                path="family"
                label="Family"
                hint="Shared by sizes of one model line."
                mono
                placeholder="None"
                value={draft.family}
                error={err('family')}
                onChange={(v) => update('family', v)}
              />
              <TextField
                path="releaseYear"
                label="Release year"
                inputMode="numeric"
                mono
                placeholder="Unknown"
                value={draft.releaseYear}
                error={err('releaseYear')}
                onChange={(v) => update('releaseYear', v)}
              />
              <TextField
                path="msrp"
                label="MSRP"
                unit="USD"
                inputMode="decimal"
                mono
                placeholder="Unknown"
                value={draft.msrp}
                error={err('msrp')}
                onChange={(v) => update('msrp', v)}
              />
              <TextField
                path="productUrl"
                label="Manufacturer page"
                type="url"
                className="sm:col-span-2"
                placeholder="https://"
                value={draft.productUrl}
                error={err('productUrl')}
                onChange={(v) => update('productUrl', v)}
              />
            </div>
          </Panel>

          <Panel title="Description">
            <div className="space-y-5">
              <FieldShell path="summary" label="Summary" hint="One or two sentences for the product page and search results." required error={err('summary')}>
                {({ id: fid, describedBy, invalid }) => (
                  <>
                    <Textarea
                      id={fid}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      rows={3}
                      value={draft.summary}
                      onChange={(e) => update('summary', e.target.value)}
                    />
                    <p className="mt-1 text-right text-xs text-fg-subtle tabular-nums">{draft.summary.trim().length} characters</p>
                  </>
                )}
              </FieldShell>
              <FieldShell path="highlights" label="Highlights" hint="Up to 8 short lines." error={err('highlights')}>
                {({ id: fid }) => (
                  <LinesInput
                    id={fid}
                    value={draft.highlights}
                    max={8}
                    errors={(i) => err(`highlights.${i}`)}
                    onChange={(v) => update('highlights', v)}
                  />
                )}
              </FieldShell>
            </div>
          </Panel>

          <PricesPanel draft={draft} err={err} update={update} />

          {specSections(draft.category).map((section) => (
            <Panel key={`${draft.category}-${section.title}`} title={section.title}>
              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                {section.fields.map((f) => (
                  <SpecInput
                    key={f.key}
                    field={f}
                    value={draft.specs[f.key] ?? null}
                    error={err(`specs.${f.key}`)}
                    onChange={(v) => setSpec(f.key, v)}
                  />
                ))}
              </div>
            </Panel>
          ))}
        </div>

        {/* Side column: image, visibility, save */}
        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Panel title="Image">
            <ImagePreview src={draft.imageUrl === initial.imageUrl ? previewImageUrl ?? (draft.imageUrl.trim() || null) : draft.imageUrl.trim() || null} category={draft.category} name={draft.name} />
            <div className="mt-4">
              <TextField
                path="imageUrl"
                label="Image URL"
                type="url"
                placeholder="https://"
                hint={hasUploadedImage && draft.imageUrl === baseline.imageUrl ? 'The site shows an uploaded copy. A new URL replaces it.' : undefined}
                value={draft.imageUrl}
                error={err('imageUrl')}
                onChange={(v) => update('imageUrl', v)}
              />
            </div>
          </Panel>

          <Panel title="Visibility">
            <SwitchField>
              <Label>Hidden</Label>
              <Description>Off the site, search and pickers. Builds that hold it keep it.</Description>
              <Switch checked={draft.hidden} onChange={(v) => update('hidden', v)} />
            </SwitchField>
          </Panel>

          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/92 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="mx-auto flex max-w-7xl items-center gap-3 lg:flex-col lg:items-stretch">
              <p className="min-w-0 flex-1 truncate text-sm/5 text-fg-muted lg:order-2 lg:text-center">
                {saving ? 'Saving…' : dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : 'All changes saved'}
              </p>
              {dirty && !isNew && (
                <Button
                  plain
                  className="lg:order-3"
                  onClick={() => {
                    setDraft(baseline)
                    setShowIssues(false)
                    setIssues({})
                  }}
                >
                  Discard
                </Button>
              )}
              <Button type="submit" disabled={saving || (!dirty && !isNew)} className="shrink-0 lg:order-1 lg:w-full">
                {isNew ? 'Create product' : 'Save changes'}
              </Button>
            </div>
          </div>
        </aside>
      </form>
      <BuildToastPortal />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

/** "Projector" -> "projector", but "TV" and "AV receiver" keep their capitals. */
function lowerFirst(label: string): string {
  return /^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-panel p-4 shadow-card ring-1 ring-border sm:p-6">
      <h2 className="border-b border-border pb-3 text-base/6 font-semibold tracking-tight text-fg">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function TextField({
  path,
  label,
  value,
  onChange,
  error,
  hint,
  unit,
  required,
  mono,
  placeholder,
  type,
  inputMode,
  className,
}: {
  path: string
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  hint?: string
  unit?: string
  required?: boolean
  mono?: boolean
  placeholder?: string
  type?: 'text' | 'url'
  inputMode?: 'numeric' | 'decimal'
  className?: string
}) {
  return (
    <FieldShell path={path} label={label} unit={unit} hint={hint} error={error} required={required} className={className}>
      {({ id, describedBy, invalid }) => (
        <Input
          id={id}
          type={type ?? 'text'}
          inputMode={inputMode}
          aria-describedby={describedBy}
          invalid={invalid}
          autoComplete="off"
          spellCheck={type === 'url' || mono ? false : undefined}
          placeholder={placeholder}
          className={mono ? 'font-mono' : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </FieldShell>
  )
}

function PricesPanel({
  draft,
  err,
  update,
}: {
  draft: ProductDraft
  err: (path: string) => string | undefined
  update: <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => void
}) {
  const listId = 'known-retailers'
  const parsed = draft.prices.map((p) => Number(p.price.replace(/[$,]/g, ''))).filter((n) => Number.isFinite(n) && n > 0)
  const msrp = Number(draft.msrp.replace(/[$,]/g, ''))
  const best = computeBestPrice({
    prices: parsed.map((price) => ({ price })),
    msrp: draft.msrp.trim() !== '' && Number.isFinite(msrp) ? msrp : null,
  })
  const bestRow = draft.prices.find((p) => Number(p.price.replace(/[$,]/g, '')) === best)

  const setRow = (key: number, patch: Partial<{ retailer: string; price: string; url: string }>) =>
    update(
      'prices',
      draft.prices.map((p) => (p.key === key ? { ...p, ...patch } : p))
    )

  return (
    <Panel title="Prices">
      <datalist id={listId}>
        {KNOWN_RETAILERS.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <FieldShell path="priceCheckedAt" label="Prices checked" required error={err('priceCheckedAt')}>
          {({ id, invalid }) => (
            <div className="flex items-center gap-2">
              <Input id={id} type="date" invalid={invalid} value={draft.priceCheckedAt} onChange={(e) => update('priceCheckedAt', e.target.value)} />
              <Button outline onClick={() => update('priceCheckedAt', todayIso())} disabled={draft.priceCheckedAt === todayIso()} className="shrink-0">
                Today
              </Button>
            </div>
          )}
        </FieldShell>
        <div className="text-right">
          <p className="text-xs/5 text-fg-subtle">Best price</p>
          <p className="text-lg/7 font-semibold text-fg">
            <Price value={best} />
            {best !== null && (
              <span className="ml-1.5 text-sm font-normal text-fg-muted">{parsed.length > 0 ? (bestRow?.retailer.trim() || 'retailer') : 'MSRP'}</span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-5" id={fieldId('prices')}>
        {draft.prices.length === 0 ? (
          <p className="border-y border-border py-4 text-sm/6 text-fg-muted">
            No retailer prices. The site shows the MSRP{draft.msrp.trim() ? '' : ', and there is none yet'}.
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {draft.prices.map((p, i) => (
              <li key={p.key} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] gap-x-2 gap-y-2 py-3 sm:grid-cols-[10rem_7rem_minmax(0,1fr)_auto]">
                <div>
                  <Input
                    id={fieldId(`prices.${i}.retailer`)}
                    aria-label={`Retailer ${i + 1}`}
                    list={listId}
                    placeholder="Retailer"
                    invalid={!!err(`prices.${i}.retailer`)}
                    value={p.retailer}
                    onChange={(e) => setRow(p.key, { retailer: e.target.value })}
                  />
                </div>
                <div>
                  <Input
                    id={fieldId(`prices.${i}.price`)}
                    aria-label={`Price ${i + 1} in USD`}
                    inputMode="decimal"
                    placeholder="USD"
                    className="font-mono"
                    invalid={!!err(`prices.${i}.price`)}
                    value={p.price}
                    onChange={(e) => setRow(p.key, { price: e.target.value })}
                  />
                </div>
                <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-1 sm:col-start-3">
                  <Input
                    id={fieldId(`prices.${i}.url`)}
                    aria-label={`Link ${i + 1}`}
                    type="url"
                    placeholder="https://"
                    invalid={!!err(`prices.${i}.url`)}
                    value={p.url}
                    onChange={(e) => setRow(p.key, { url: e.target.value })}
                  />
                </div>
                <div className="col-start-3 row-start-1 sm:col-start-4">
                  <Tooltip content="Remove price" align="end">
                    <button
                      type="button"
                      aria-label={`Remove price ${i + 1}`}
                      onClick={() => update('prices', draft.prices.filter((x) => x.key !== p.key))}
                      className="inline-flex size-11 items-center justify-center rounded-lg border border-border-strong bg-panel text-fg-subtle shadow-card hover:bg-raised hover:text-err sm:size-9"
                    >
                      <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </button>
                  </Tooltip>
                </div>
                {(err(`prices.${i}.retailer`) || err(`prices.${i}.price`) || err(`prices.${i}.url`)) && (
                  <p className="col-span-full text-sm/5 text-err">
                    {[err(`prices.${i}.retailer`) && `Retailer: ${err(`prices.${i}.retailer`)}`, err(`prices.${i}.price`) && `Price: ${err(`prices.${i}.price`)}`, err(`prices.${i}.url`) && `Link: ${err(`prices.${i}.url`)}`]
                      .filter(Boolean)
                      .join(' ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => update('prices', [...draft.prices, { key: newPriceKey(), retailer: '', price: '', url: '' }])}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md py-1 text-sm/6 font-medium text-accent-ink hover:text-fg"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          Add price
        </button>
      </div>
    </Panel>
  )
}

function ImagePreview({ src, category, name }: { src: string | null; category: Category; name: string }) {
  const valid = src !== null && /^https?:\/\/\S+$/i.test(src)
  return (
    <div className="relative">
      {valid ? (
        <ProductImage key={src} src={src} alt={name || 'Product image'} category={category} size="fill" className="aspect-[4/3]" priority />
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-lg bg-raised text-fg-subtle ring-1 ring-border ring-inset">
          <ImageOff aria-hidden="true" className="size-6" strokeWidth={1.75} />
          <span className="text-xs/5">{src === null ? 'No image' : 'Enter a full https:// link'}</span>
        </div>
      )}
    </div>
  )
}

/** "specs.sizeIn" -> "Screen size", "prices.0.url" -> "Price 1 link". */
function labelForPath(path: string, category: Category): string {
  const parts = path.split('.')
  if (parts[0] === 'specs' && parts[1]) {
    for (const s of specSections(category)) {
      const f = s.fields.find((x) => x.key === parts[1])
      if (f) return f.label
    }
  }
  if (parts[0] === 'prices' && parts[1] !== undefined) {
    const n = Number(parts[1]) + 1
    const what = parts[2] === 'url' ? 'link' : parts[2] === 'price' ? 'amount' : parts[2] ?? ''
    return `Price ${n} ${what}`.trim()
  }
  if (parts[0] === 'highlights' && parts[1] !== undefined) return `Highlight ${Number(parts[1]) + 1}`
  const LABELS: Record<string, string> = {
    slug: 'Slug',
    brand: 'Brand',
    model: 'Model number',
    name: 'Display name',
    family: 'Family',
    releaseYear: 'Release year',
    msrp: 'MSRP',
    productUrl: 'Manufacturer page',
    imageUrl: 'Image URL',
    summary: 'Summary',
    priceCheckedAt: 'Prices checked',
    category: 'Category',
    tier: 'Tier',
    '': 'Product',
  }
  return LABELS[path] ?? path
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export function EditorSkeleton() {
  return (
    <div className={PAGE} role="status" aria-label="Loading the product">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-5 h-8 w-2/3 max-w-md" />
      <Skeleton className="mt-2 h-4 w-40" />
      <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-8">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-xl bg-panel p-6 shadow-card ring-1 ring-border">
              <Skeleton className="h-5 w-24" />
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                {Array.from({ length: 6 }, (_, n) => (
                  <div key={n} className="space-y-2">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-9 w-full rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-xl bg-panel p-6 shadow-card ring-1 ring-border">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="mt-5 aspect-[4/3] w-full rounded-lg" />
        </div>
      </div>
    </div>
  )
}
