import { useState, useEffect, useRef } from 'react'

/* ── Markdown renderer ─────────────────────────────────────────────────────
   Handles: ## headings, **bold**, *italic*, - bullets, tables, blank lines.
   Bold inside table cells is parsed correctly.                              */

function inlineMd(text) {
  // Split on bold (**...**) and italic (*...*)
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((t, i) => {
    if (t.startsWith('**') && t.endsWith('**')) return <strong key={i}>{t.slice(2, -2)}</strong>
    if (t.startsWith('*')  && t.endsWith('*'))  return <em key={i}>{t.slice(1, -1)}</em>
    return t
  })
}

function TableBlock({ lines }) {
  // Filter out separator rows (|---|---|)
  const dataRows = lines.filter(l => !/^\|[\s|:-]+\|$/.test(l.trim()))
  const parsed   = dataRows.map(l =>
    l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
  )
  if (parsed.length === 0) return null
  const [head, ...body] = parsed
  return (
    <div className="overflow-x-auto my-2 rounded-xl border border-stone-200 text-right" dir="rtl">
      <table className="text-xs w-full border-collapse">
        <thead>
          <tr className="bg-amber-50 border-b border-amber-100">
            {head.map((h, i) => (
              <th key={i} className="px-3 py-2 font-semibold text-stone-700 whitespace-nowrap text-right">
                {inlineMd(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri} className={ri % 2 === 0 ? 'bg-white' : 'bg-stone-50/60'}>
              {row.map((cell, ci) => (
                <td key={ci} className="px-3 py-2 text-stone-700 border-t border-stone-100 text-right align-top">
                  {inlineMd(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Markdown({ text }) {
  const lines = text.split('\n')
  const out = []; let tbl = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()

    // Collect table rows
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      tbl.push(line); continue
    }
    // Flush table
    if (tbl.length) { out.push(<TableBlock key={`t${i}`} lines={tbl} />); tbl = [] }

    // Blank line
    if (!trimmed) { out.push(<div key={i} className="h-2" />); continue }

    // ## Heading
    const h2 = trimmed.match(/^#{1,3}\s+(.+)/)
    if (h2) {
      out.push(
        <div key={i} className="font-bold text-stone-800 text-sm mt-3 mb-1 border-b border-stone-100 pb-1">
          {inlineMd(h2[1])}
        </div>
      )
      continue
    }

    // Bullet
    const bullet = trimmed.match(/^[-•*]\s+(.*)/)
    if (bullet) {
      out.push(
        <div key={i} className="flex gap-2 items-start">
          <span className="mt-0.5 shrink-0 text-amber-500 font-bold">•</span>
          <span>{inlineMd(bullet[1])}</span>
        </div>
      )
      continue
    }

    // Numbered list
    const numbered = trimmed.match(/^(\d+)\.\s+(.*)/)
    if (numbered) {
      out.push(
        <div key={i} className="flex gap-2 items-start">
          <span className="mt-0.5 shrink-0 text-stone-400 text-xs font-mono">{numbered[1]}.</span>
          <span>{inlineMd(numbered[2])}</span>
        </div>
      )
      continue
    }

    // Regular paragraph
    out.push(<div key={i}>{inlineMd(line)}</div>)
  }

  if (tbl.length) out.push(<TableBlock key="tend" lines={tbl} />)
  return <div className="space-y-0.5 text-right" dir="rtl">{out}</div>
}

/* ── Icons ─────────────────────────────────────────────────────────────── */
function StarIcon({ filled, className = 'w-3.5 h-3.5' }) {
  return filled
    ? <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
    : <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
}
function TrashIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/></svg>
}
function CopyIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
}

function relTime(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60)    return 'עכשיו'
  if (diff < 3600)  return `לפני ${Math.floor(diff / 60)} דק׳`
  if (diff < 86400) return `לפני ${Math.floor(diff / 3600)} שע׳`
  return `לפני ${Math.floor(diff / 86400)} ימים`
}

/* ── Saved tab ─────────────────────────────────────────────────────────── */
function SavedTab({ onFetchBookmarks, onDeleteBookmark, bookmarkedMsgs }) {
  const [items, setItems]       = useState(null)
  const [loading, setLoading]   = useState(false)
  const [expanded, setExpanded] = useState(null)
  const [copied, setCopied]     = useState(null)

  function localFallback() {
    return bookmarkedMsgs.map((text, i) => ({
      id: `local-${i}`, message_text: text,
      recipe_id: null, created_at: new Date().toISOString(), recipes: null,
    }))
  }

  useEffect(() => {
    if (!onFetchBookmarks) { setItems(localFallback()); return }
    setLoading(true)
    onFetchBookmarks()
      .then(data => setItems(data.length > 0 ? data : localFallback()))
      .catch(()  => setItems(localFallback()))
      .finally(() => setLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function remove(item) {
    setItems(prev => prev.filter(b => b.id !== item.id))
    const isLocal = String(item.id).startsWith('local-')
    await onDeleteBookmark?.(isLocal ? null : item.id, item.message_text)
  }

  function copy(text, id) {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopied(id); setTimeout(() => setCopied(null), 1500)
  }

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!items || items.length === 0) return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-8 text-stone-400">
      <StarIcon className="w-10 h-10 text-stone-300 mb-3" />
      <p className="text-sm font-medium text-stone-500">אין החלטות שמורות</p>
      <p className="text-xs mt-1">לחץ ⭐ ליד תשובת השף כדי לשמור</p>
    </div>
  )

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2" dir="rtl">
      {items.map(item => {
        const isExp  = expanded === item.id
        const preview = item.message_text.slice(0, 150)
        const hasMore = item.message_text.length > 150
        return (
          <div key={item.id}
            className="bg-white border border-stone-200 rounded-xl p-3 shadow-sm hover:border-amber-200 transition-colors">
            {/* Meta */}
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {item.recipes?.title && (
                  <span className="text-[10px] font-medium text-amber-600 bg-amber-50 border border-amber-100 rounded-full px-2 py-0.5 truncate max-w-[120px]">
                    📖 {item.recipes.title}
                  </span>
                )}
                {!String(item.id).startsWith('local-') && (
                  <span className="text-[10px] text-stone-400">{relTime(item.created_at)}</span>
                )}
              </div>
              <div className="flex gap-1 shrink-0">
                <button onClick={() => copy(item.message_text, item.id)}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors
                    ${copied === item.id ? 'text-green-500' : 'text-stone-400 hover:text-stone-600 hover:bg-stone-100'}`}
                  title="העתק"><CopyIcon /></button>
                <button onClick={() => remove(item)}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-stone-300 hover:text-red-400 hover:bg-red-50 transition-colors"
                  title="מחק"><TrashIcon /></button>
              </div>
            </div>
            {/* Content */}
            <div className="text-xs text-stone-700 leading-relaxed">
              <Markdown text={isExp ? item.message_text : preview} />
              {hasMore && (
                <button onClick={() => setExpanded(isExp ? null : item.id)}
                  className="mt-1 text-amber-600 hover:text-amber-700 font-medium text-[11px]">
                  {isExp ? 'הצג פחות ▲' : '... הצג עוד ▼'}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ── ChatPanel ─────────────────────────────────────────────────────────── */
export default function ChatPanel({
  messages, loading, onSend, compact = false, currentRecipe = null,
  onBookmark = null, bookmarkedMsgs = [],
  onFetchBookmarks = null, onDeleteBookmark = null,
  isPlanningMode = false,
  isIngestMode = false,
  tab: tabProp = null, onTabChange = null,
  categories = [],
  prefill = '',
  onClearPrefill = null,
}) {
  const [tabLocal, setTabLocal]             = useState('chat')
  const tab    = tabProp    ?? tabLocal
  const setTab = onTabChange ?? setTabLocal
  const [input, setInput]                   = useState('')
  const [useRecipeCtx, setUseRecipeCtx]     = useState(true)
  const [isListening, setIsListening]       = useState(false)
  const [imageBase64, setImageBase64]       = useState(null)
  const [imagePreview, setImagePreview]     = useState(null)
  const [imageMime, setImageMime]           = useState('image/jpeg')
  const [selectedCategoryId, setSelectedCategoryId]   = useState(null)
  const [selectedRecipeNumber, setSelectedRecipeNumber] = useState('')
  const recognitionRef                                  = useRef(null)
  const fileInputRef                                    = useRef(null)
  const inputRef                                        = useRef(null)
  const bottomRef                                       = useRef(null)

  useEffect(() => {
    if (!isIngestMode) { setSelectedCategoryId(null); setSelectedRecipeNumber('') }
  }, [isIngestMode])

  useEffect(() => {
    if (!prefill) return
    setInput(prefill)
    onClearPrefill?.()
    setTimeout(() => inputRef.current?.focus(), 50)
  }, [prefill]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleImageSelect(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImageMime(file.type || 'image/jpeg')
    setImagePreview(URL.createObjectURL(file))
    const reader = new FileReader()
    reader.onload = (ev) => {
      // strip the data:image/...;base64, prefix
      const b64 = ev.target.result.split(',')[1]
      setImageBase64(b64)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  function clearImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageBase64(null)
    setImagePreview(null)
  }

  function toggleVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop()
      return
    }

    const rec = new SR()
    rec.lang = 'he-IL'
    rec.interimResults = false
    rec.maxAlternatives = 1

    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript
      setInput(prev => prev ? prev + ' ' + transcript : transcript)
    }
    rec.onend  = () => { setIsListening(false); recognitionRef.current = null }
    rec.onerror = () => { setIsListening(false); recognitionRef.current = null }

    recognitionRef.current = rec
    rec.start()
    setIsListening(true)
  }

  useEffect(() => { setUseRecipeCtx(true) }, [currentRecipe?.id])
  useEffect(() => {
    if (tab === 'chat') bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading, tab])

  function handleSubmit(e) {
    e.preventDefault()
    const text = input.trim()
    if ((!text && !imageBase64) || loading) return
    setInput('')
    const img = imageBase64
    const mime = imageMime
    clearImage()
    const contextId = (currentRecipe && useRecipeCtx) ? currentRecipe.id : null
    const recipeNum = selectedRecipeNumber !== '' ? parseInt(selectedRecipeNumber) : null
    onSend(text || '(תמונה)', contextId, isPlanningMode, img, mime, isIngestMode, selectedCategoryId, recipeNum)
  }

  const savedCount = bookmarkedMsgs.length

  return (
    <div className={`flex flex-col ${compact ? 'h-[460px]' : 'h-full'}`} dir="rtl">

      {/* ── Tab bar ── */}
      <div className="flex items-center shrink-0 border-b border-stone-100 bg-white px-3" dir="rtl">
        <button onClick={() => setTab('chat')}
          className={`flex-1 py-2.5 text-xs font-medium text-right transition-colors relative
            ${tab === 'chat'
              ? 'text-amber-700 after:absolute after:bottom-0 after:right-0 after:left-0 after:h-0.5 after:bg-amber-500 after:rounded-t'
              : 'text-stone-400 hover:text-stone-600'}`}>
          צ׳אט
        </button>
        {/* Only show saved tab pill when not controlled by parent (embedded chat) */}
        {!onTabChange && (
          <button onClick={() => setTab('saved')}
            className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all
              ${tab === 'saved'
                ? 'bg-amber-100 text-amber-700'
                : savedCount > 0
                  ? 'bg-stone-100 text-amber-600 hover:bg-amber-50'
                  : 'text-stone-400 hover:text-stone-600 hover:bg-stone-100'}`}>
            <StarIcon filled={savedCount > 0} className="w-3 h-3" />
            {savedCount > 0 ? savedCount : 'שמורים'}
          </button>
        )}
      </div>

      {/* ── Saved tab ── */}
      {tab === 'saved' && (
        <SavedTab
          onFetchBookmarks={onFetchBookmarks}
          onDeleteBookmark={onDeleteBookmark}
          bookmarkedMsgs={bookmarkedMsgs}
        />
      )}

      {/* ── Chat tab ── */}
      {tab === 'chat' && (
        <>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50/50">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center text-stone-400 py-4">
                <div className="text-4xl mb-2">👨‍🍳</div>
                <p className="text-sm font-medium text-stone-500">שאל אותי על כל מתכון</p>
                <p className="text-xs mt-1">טכניקות, תחליפים, תכנון תפריט</p>
              </div>
            )}

            {messages.map((msg, i) => {
              const isAssistant = msg.role === 'assistant'
              const isBookmarked = bookmarkedMsgs.includes(msg.content)
              return (
                <div key={i} className={`flex items-end gap-1.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  {isAssistant && (
                    <div className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-sm shrink-0 mb-0.5">
                      👨‍🍳
                    </div>
                  )}
                  <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words
                    ${msg.role === 'user'
                      ? 'bg-amber-50 border border-amber-200 text-amber-900 rounded-tr-sm shadow-sm'
                      : 'bg-white border border-stone-200 text-stone-800 rounded-tl-sm shadow-sm'}`}>
                    {msg.role === 'user' ? msg.content : <Markdown text={msg.content} />}
                  </div>
                  {isAssistant && onBookmark && (
                    <button
                      onClick={() => onBookmark(msg.content)}
                      title={isBookmarked ? 'הסר סימניה' : 'שמור החלטה'}
                      className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center
                        transition-colors touch-manipulation self-end mb-0.5
                        ${isBookmarked
                          ? 'text-amber-500'
                          : 'text-stone-300 hover:text-amber-400 active:text-amber-500'}`}
                    >
                      <StarIcon filled={isBookmarked} />
                    </button>
                  )}
                </div>
              )
            })}

            {loading && (
              <div className="flex items-end gap-2">
                <div className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-sm shrink-0">
                  👨‍🍳
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1.5 items-center h-4">
                    <span className="w-2 h-2 bg-stone-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-stone-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-stone-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* ── Recipe context toggle ── */}
          {currentRecipe && (
            <div className="px-3 py-2 border-t border-stone-100 bg-white shrink-0" dir="rtl">
              <div className="flex gap-1 p-1 bg-stone-100 rounded-xl">
                <button type="button" onClick={() => setUseRecipeCtx(true)}
                  className={`flex-1 text-xs py-1.5 px-2 rounded-lg font-medium transition-all truncate text-right
                    ${useRecipeCtx ? 'bg-white text-amber-700 shadow-sm border border-amber-200/60' : 'text-stone-500 hover:text-stone-700'}`}>
                  📖 {currentRecipe.title}
                </button>
                <button type="button" onClick={() => setUseRecipeCtx(false)}
                  className={`shrink-0 text-xs py-1.5 px-3 rounded-lg font-medium transition-all
                    ${!useRecipeCtx ? 'bg-white text-stone-700 shadow-sm border border-stone-200/60' : 'text-stone-500 hover:text-stone-700'}`}>
                  כללי
                </button>
              </div>
            </div>
          )}

          {/* ── Image preview ── */}
          {imagePreview && (
            <div className="px-3 pt-2 bg-white shrink-0 flex items-start gap-2" dir="rtl">
              <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-stone-200 shadow-sm shrink-0">
                <img src={imagePreview} alt="תמונה שנבחרה" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-stone-800/70 text-white
                             flex items-center justify-center text-[10px] leading-none hover:bg-red-500 transition-colors"
                >×</button>
              </div>
              <span className="text-[11px] text-stone-400 mt-1">תמונה מצורפת</span>
            </div>
          )}

          {/* ── Category + number picker (ingest mode) ── */}
          {isIngestMode && (
            <div className="px-3 pt-2 pb-1 bg-white shrink-0 border-t border-stone-100 flex gap-2" dir="rtl">
              {categories.length > 0 && (
                <select
                  value={selectedCategoryId ?? ''}
                  onChange={e => setSelectedCategoryId(e.target.value || null)}
                  className="flex-1 border border-emerald-200 rounded-xl px-3 py-2 text-sm text-right focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 bg-white text-stone-700"
                >
                  <option value="">קטגוריה...</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.emoji} {cat.name}</option>
                  ))}
                </select>
              )}
              <input
                type="number" min="1"
                value={selectedRecipeNumber}
                onChange={e => setSelectedRecipeNumber(e.target.value)}
                placeholder="מס׳"
                className="w-20 border border-emerald-200 rounded-xl px-3 py-2 text-sm text-center focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 bg-white text-stone-700"
              />
            </div>
          )}

          {/* ── Input bar ── */}
          <form onSubmit={handleSubmit}
            className="border-t border-stone-200 p-2 sm:p-3 flex gap-1.5 sm:gap-2 bg-white shrink-0"
            style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom, 8px))' }}
          >
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageSelect}
            />
            <input value={input} onChange={e => setInput(e.target.value)}
              placeholder={
                isIngestMode
                  ? 'הדבק טקסט, צלם מתכון או הקלט קול...'
                  : isPlanningMode
                    ? 'תכנן תפריט לאירוע...'
                    : currentRecipe && useRecipeCtx
                      ? `שאל על ${currentRecipe.title}...`
                      : 'שאל את השף...'
              }
              ref={inputRef}
              disabled={loading} autoComplete="off"
              className={`flex-1 min-w-0 border rounded-xl px-4 py-2.5 text-sm transition-colors
                         focus:outline-none focus:ring-2 disabled:opacity-50 bg-white placeholder-stone-400
                         ${isIngestMode
                           ? 'border-emerald-300 focus:border-emerald-400 focus:ring-emerald-100'
                           : isPlanningMode
                             ? 'border-amber-300 focus:border-amber-400 focus:ring-amber-100'
                             : 'border-stone-200 focus:border-amber-400 focus:ring-amber-100'}`} />
            {/* Paperclip — image upload */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="צרף תמונה"
              disabled={loading}
              className={`shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                ${imageBase64
                  ? 'bg-amber-100 text-amber-600 border border-amber-300'
                  : 'bg-stone-100 text-stone-400 hover:bg-stone-200 hover:text-stone-600'}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
              </svg>
            </button>

            {(window.SpeechRecognition || window.webkitSpeechRecognition) && (
              <button
                type="button"
                onClick={toggleVoice}
                title={isListening ? 'עצור האזנה' : 'הקלד בקול'}
                disabled={loading}
                className={`shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                  ${isListening
                    ? 'bg-red-50 text-red-500 border border-red-200 animate-pulse'
                    : 'bg-stone-100 text-stone-400 hover:bg-stone-200 hover:text-stone-600'}`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="23"/>
                  <line x1="8" y1="23" x2="16" y2="23"/>
                </svg>
              </button>
            )}
            <button type="submit" disabled={(!input.trim() && !imageBase64) || loading}
              className="bg-amber-600 hover:bg-amber-700 active:bg-amber-800 disabled:opacity-40
                         text-white rounded-xl px-3 sm:px-4 py-2.5 text-sm font-medium transition-colors shrink-0 flex items-center gap-1.5">
              {loading && (
                <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
                </svg>
              )}
              שלח
            </button>
          </form>
        </>
      )}
    </div>
  )
}
