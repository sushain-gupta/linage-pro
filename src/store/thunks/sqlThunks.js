import { createAsyncThunk } from '@reduxjs/toolkit'
import api, { normalizeError } from '../../services/api'

/**
 * POST /db/preview — fetch live data preview for a table.
 * Used by PlaygroundPage.
 */
export const previewData = createAsyncThunk(
  'sql/previewData',
  async ({ dialect, table_ref, limit }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/db/preview', { dialect, table_ref, limit })
      return data
    } catch (err) {
      return rejectWithValue(normalizeError(err))
    }
  },
)
