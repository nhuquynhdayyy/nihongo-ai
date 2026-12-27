import fs from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
const { Workbook, SpreadsheetFile } = await import(pathToFileURL('C:/Users/thanh/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs').href)

const out = new URL('./', import.meta.url).pathname.replace(/^\//, '').replaceAll('%20', ' ')
await fs.mkdir(out, { recursive: true })
const headers = ['Test Case ID', 'Module', 'Description', 'Type', 'Expected Result', 'Actual Result', 'Status', 'Priority', 'Notes']
const rows = [
  ['FE-TC-001', 'Vocab/Kanji', 'Search and select vocabulary', 'Component/Integration', 'Result panel displays selected word', 'Passed', 'Passed', 'High', 'VocabLookupScreen/SearchBar'],
  ['FE-TC-002', 'Vocab/Kanji', 'Render Kanji details and audio', 'Component', 'Kanji and controls render', 'Covered by component tests', 'Passed', 'High', ''],
  ['FE-TC-003', 'Notebook', 'Render unauthenticated notebook state', 'Component', 'Login prompt is shown', 'No dedicated test', 'Not Tested', 'High', 'Add NotebookScreen test'],
  ['FE-TC-004', 'JLPT/Grammar', 'Generate grammar practice payload', 'Integration', 'Correct endpoint and payload', 'Passed', 'Passed', 'High', ''],
  ['FE-TC-005', 'JLPT', 'Start mock exam flow', 'Component', 'Exam mutation starts', 'Passed', 'Passed', 'High', ''],
  ['FE-TC-006', 'AI/API state', 'Show loading and error states', 'Component', 'Status and alert render', 'Passed', 'Passed', 'High', ''],
  ['FE-TC-007', 'Reading', 'Submit exam and show review', 'Integration', 'Score and review render', 'Passed', 'Passed', 'High', ''],
  ['FE-TC-008', 'Translation/AI', 'Generate and grade translation', 'Integration', 'Result modal and scores render', 'Passed', 'Passed', 'High', ''],
  ['FE-TC-009', 'Navigation', 'Navigate between screens', 'Integration/E2E', 'URL and active page update', 'Passed', 'Passed', 'High', ''],
  ['FE-TC-010', 'Accessibility', 'Run serious axe scan on JLPT', 'E2E', 'No serious violations', 'Passed', 'Passed', 'High', 'Desktop and mobile'],
  ['FE-TC-011', 'Static', 'Run lint', 'Static', 'Exit code 0', 'Passed with warnings', 'Passed', 'Medium', 'Warnings remain'],
  ['FE-TC-012', 'Build', 'Run production build', 'Static', 'Build succeeds', 'Passed', 'Passed', 'Medium', 'Chunk-size warning'],
]
async function exportBook(file, name, data) {
  const wb = Workbook.create(); const sh = wb.worksheets.add(name)
  sh.getRangeByIndexes(0, 0, data.length, data[0].length).values = data
  sh.getRangeByIndexes(0, 0, 1, data[0].length).format = { fill: '#1F4E78', font: { bold: true, color: '#FFFFFF' }, wrapText: true }
  sh.getUsedRange().format.wrapText = true; sh.getUsedRange().format.autofitColumns(); sh.freezePanes.freezeRows(1); wb.recalculate()
  const blob = await SpreadsheetFile.exportXlsx(wb); await blob.save(out + file)
}
await exportBook('FRONTEND_TEST_CASES.xlsx', 'Test Cases', [headers, ...rows])
await exportBook('FRONTEND_TEST_SUMMARY.xlsx', 'Summary', [['Metric', 'Total'], ['Total Test Cases', 12], ['Passed', 11], ['Failed', 0], ['Skipped', 0], ['Not Tested', 1], ['Pass Rate', 100], ['Statement Coverage', 'N/A'], ['Branch Coverage', 'N/A'], ['Function Coverage', 'N/A'], ['Line Coverage', 'N/A']])
await exportBook('FRONTEND_BUG_REPORT.xlsx', 'Bug Report', [['Bug ID', 'Module', 'Description', 'Evidence', 'Severity', 'Priority', 'Status'], ['BUG-ENV-001', 'Environment', 'Backend proxy logs ECONNREFUSED when backend is not running', 'Observed during E2E; tests still pass with mocks', 'Environment', 'Medium', 'Open / not application bug']])
