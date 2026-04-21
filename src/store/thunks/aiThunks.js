import { createAsyncThunk } from '@reduxjs/toolkit'
import api, { normalizeError } from '../../services/api'

/**
 * POST /ai/apply-fix — send broken code + error to AI, get fixed code back.
 * Used by ChatTab and CsvUploadModal.
 */
export const applyFix = createAsyncThunk(
  'ai/applyFix',
  async ({ code, error, filename, model, format }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/ai/apply-fix', {
        code,
        error,
        filename,
        model,
        format,
      })
      return data
    } catch (err) {
      return rejectWithValue(normalizeError(err))
    }
  },
)
