import { createAsyncThunk } from '@reduxjs/toolkit'
import api, { normalizeError } from '../../services/api'

/**
 * POST /parse-code — parse code string into lineage JSON.
 * Used by ChatTab and CsvUploadModal.
 */
export const parseCode = createAsyncThunk(
  'parser/parseCode',
  async ({ code, format, dialect }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/parse-code', { code, format, dialect })
      return data
    } catch (err) {
      return rejectWithValue(normalizeError(err))
    }
  },
)

/**
 * POST /upload-airflow — upload a single Airflow DAG file (FormData).
 * Used by WorkspaceFileTree and CsvUploadModal.
 */
export const uploadAirflow = createAsyncThunk(
  'parser/uploadAirflow',
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/upload-airflow', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      return data
    } catch (err) {
      return rejectWithValue(normalizeError(err))
    }
  },
)

/**
 * POST /upload-workspace — upload multiple SQL files as a workspace (FormData).
 * Used by WorkspaceFileTree.
 * @param {{ formData: FormData, dialect: string }} payload
 */
export const uploadWorkspace = createAsyncThunk(
  'parser/uploadWorkspace',
  async ({ formData, dialect }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/upload-workspace?dialect=${dialect}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      })
      return data
    } catch (err) {
      return rejectWithValue(normalizeError(err))
    }
  },
)

/**
 * POST /upload-airflow or /upload-sql — upload a single file for CsvUploadModal.
 * Handles both airflow and SQL dialect uploads.
 * @param {{ formData: FormData, endpoint: string }} payload
 */
export const uploadFile = createAsyncThunk(
  'parser/uploadFile',
  async ({ formData, endpoint }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      return data
    } catch (err) {
      return rejectWithValue(normalizeError(err))
    }
  },
)
