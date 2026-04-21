import { createSlice } from '@reduxjs/toolkit'
import { applyFix } from '../thunks/aiThunks'
import { uploadFile, uploadAirflow, uploadWorkspace, parseCode } from '../thunks/parserThunks'
import { previewData } from '../thunks/sqlThunks'

/**
 * Shared API loading/error state for thunks consumed by multiple components.
 * Endpoint-specific loading that only one component cares about stays as local useState.
 */
const apiSlice = createSlice({
  name: 'api',
  initialState: {
    // apply-fix
    applyFixLoading: false,
    applyFixError: null,
    // parse-code
    parseCodeLoading: false,
    parseCodeError: null,
    // upload (file / airflow / workspace)
    uploadLoading: false,
    uploadError: null,
    // preview
    previewLoading: false,
    previewError: null,
  },
  reducers: {
    clearApiError(state) {
      state.applyFixError = null
      state.parseCodeError = null
      state.uploadError = null
      state.previewError = null
    },
  },
  extraReducers: (builder) => {
    // applyFix
    builder
      .addCase(applyFix.pending, (state) => {
        state.applyFixLoading = true
        state.applyFixError = null
      })
      .addCase(applyFix.fulfilled, (state) => {
        state.applyFixLoading = false
      })
      .addCase(applyFix.rejected, (state, action) => {
        state.applyFixLoading = false
        state.applyFixError = action.payload || { message: 'Fix failed', code: 'UNKNOWN' }
      })

    // parseCode
    builder
      .addCase(parseCode.pending, (state) => {
        state.parseCodeLoading = true
        state.parseCodeError = null
      })
      .addCase(parseCode.fulfilled, (state) => {
        state.parseCodeLoading = false
      })
      .addCase(parseCode.rejected, (state, action) => {
        state.parseCodeLoading = false
        state.parseCodeError = action.payload || { message: 'Parse failed', code: 'UNKNOWN' }
      })

    // uploadFile
    builder
      .addCase(uploadFile.pending, (state) => {
        state.uploadLoading = true
        state.uploadError = null
      })
      .addCase(uploadFile.fulfilled, (state) => {
        state.uploadLoading = false
      })
      .addCase(uploadFile.rejected, (state, action) => {
        state.uploadLoading = false
        state.uploadError = action.payload || { message: 'Upload failed', code: 'UNKNOWN' }
      })

    // uploadAirflow
    builder
      .addCase(uploadAirflow.pending, (state) => {
        state.uploadLoading = true
        state.uploadError = null
      })
      .addCase(uploadAirflow.fulfilled, (state) => {
        state.uploadLoading = false
      })
      .addCase(uploadAirflow.rejected, (state, action) => {
        state.uploadLoading = false
        state.uploadError = action.payload || { message: 'Upload failed', code: 'UNKNOWN' }
      })

    // uploadWorkspace
    builder
      .addCase(uploadWorkspace.pending, (state) => {
        state.uploadLoading = true
        state.uploadError = null
      })
      .addCase(uploadWorkspace.fulfilled, (state) => {
        state.uploadLoading = false
      })
      .addCase(uploadWorkspace.rejected, (state, action) => {
        state.uploadLoading = false
        state.uploadError = action.payload || { message: 'Upload failed', code: 'UNKNOWN' }
      })

    // previewData
    builder
      .addCase(previewData.pending, (state) => {
        state.previewLoading = true
        state.previewError = null
      })
      .addCase(previewData.fulfilled, (state) => {
        state.previewLoading = false
      })
      .addCase(previewData.rejected, (state, action) => {
        state.previewLoading = false
        state.previewError = action.payload || { message: 'Preview failed', code: 'UNKNOWN' }
      })
  },
})

export const { clearApiError } = apiSlice.actions

// Selectors
export const selectApplyFixLoading = (state) => state.api.applyFixLoading
export const selectApplyFixError = (state) => state.api.applyFixError
export const selectParseCodeLoading = (state) => state.api.parseCodeLoading
export const selectParseCodeError = (state) => state.api.parseCodeError
export const selectUploadLoading = (state) => state.api.uploadLoading
export const selectUploadError = (state) => state.api.uploadError
export const selectPreviewLoading = (state) => state.api.previewLoading
export const selectPreviewError = (state) => state.api.previewError

export default apiSlice.reducer
