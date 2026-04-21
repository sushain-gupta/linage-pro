import { useState, useRef, useCallback } from 'react'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { API_BASE } from '../../../services/api'

export default function useStreamingResponse() {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef(null)

  const stream = useCallback(async (url, body) => {
    setText('')
    setLoading(true)
    abortRef.current = new AbortController()

    try {
      await fetchEventSource(`${API_BASE}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: abortRef.current.signal,
        openWhenHidden: true,
        async onopen(res) {
          if (!res.ok) {
            const errText = await res.text().catch(() => '')
            throw new Error(errText || `Server error: ${res.status}`)
          }
        },
        onmessage(ev) {
          if (ev.data === '[DONE]') return
          try {
            const parsed = JSON.parse(ev.data)
            if (parsed.text) {
              setText((prev) => prev + parsed.text)
            }
          } catch {
            // skip malformed chunks
          }
        },
        onerror(err) {
          throw err // stop retrying
        },
      })
    } catch (e) {
      if (e.name !== 'AbortError') {
        setText((prev) => prev || `Error: ${e.message}`)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    setLoading(false)
  }, [])

  return { text, loading, stream, cancel, setText }
}
