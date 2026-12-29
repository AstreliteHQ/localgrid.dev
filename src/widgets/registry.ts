import type { WidgetDefinition } from './types'
import { uuidGeneratorDefinition } from './uuid-generator/definition'
import { base64Definition } from './base64/definition'
import { urlEncoderDefinition } from './url-encoder/definition'
import { timestampConverterDefinition } from './timestamp-converter/definition'
import { worldClockDefinition } from './world-clock/definition'
import { jsonFormatterDefinition } from './json-formatter/definition'
import { xmlFormatterDefinition } from './xml-formatter/definition'
import { colorConverterDefinition } from './color-converter/definition'
import { hashGeneratorDefinition } from './hash-generator/definition'
import { jwtDecoderDefinition } from './jwt-decoder/definition'
import { regexTesterDefinition } from './regex-tester/definition'
import { textCaseConverterDefinition } from './text-case-converter/definition'
import { cronDefinition } from './cron/definition'
import { textDiffDefinition } from './text-diff/definition'
import { numberBaseConverterDefinition } from './number-base-converter/definition'
import { expressionEvaluatorDefinition } from './expression-evaluator/definition'
import { percentageCalculatorDefinition } from './percentage-calculator/definition'
import { unitConverterDefinition } from './unit-converter/definition'
import { statisticsCalculatorDefinition } from './statistics-calculator/definition'
import { notesDefinition } from './notes/definition'
import { subnetCalculatorDefinition } from './subnet-calculator/definition'
import { passwordGeneratorDefinition } from './password-generator/definition'
import { emojiPickerDefinition } from './emoji-picker/definition'
import { certificateViewerDefinition } from './certificate-viewer/definition'
import { jwkViewerDefinition } from './jwk-viewer/definition'
import { wcagCheckerDefinition } from './wcag-checker/definition'
import { timerDefinition } from './timer/definition'
import { contentTypeDetectorDefinition } from './content-type-detector/definition'
import { yamlJsonConverterDefinition } from './yaml-json-converter/definition'
import { invisibleCharCleanerDefinition } from './invisible-char-cleaner/definition'
import { tokenCounterDefinition } from './token-counter/definition'
import { logViewerDefinition } from './log-viewer/definition'
import { lzStringDefinition } from './lz-string/definition'
import { unixPermissionsDefinition } from './unix-permissions/definition'
import { timelineBuilderDefinition } from './timeline-builder/definition'
import { duplicateRemoverDefinition } from './duplicate-remover/definition'
import { qrCodeDefinition } from './qr-code/definition'
import { qrFileTransferDefinition } from './qr-file-transfer/definition'
import { complexityEstimatorDefinition } from './complexity-estimator/definition'
import { curlBuilderDefinition } from './curl-builder/definition'
import { timezoneCalculatorDefinition } from './timezone-calculator/definition'
import { imageConverterDefinition } from './image-converter/definition'
import { jinjaTemplateRendererDefinition } from './jinja-template-renderer/definition'
import { chartGeneratorDefinition } from './chart-generator/definition'
import { mergePdfsDefinition } from './merge-pdfs/definition'
import { splitPdfDefinition } from './split-pdf/definition'
import { watermarkDefinition } from './watermark/definition'
import { pngOptimizerDefinition } from './png-optimizer/definition'
import { imageMetadataDefinition } from './image-metadata/definition'
import { codeSnippetDefinition } from './code-snippet/definition'
import { jsonSchemaValidatorDefinition } from './json-schema-validator/definition'
import { semverDefinition } from './semver/definition'
import { csvViewerDefinition } from './csv-viewer/definition'
import { clipboardInspectorDefinition } from './clipboard-inspector/definition'
import { kubeconfigViewerDefinition } from './kubeconfig-viewer/definition'
import { matrixCalculatorDefinition } from './matrix-calculator/definition'
import { jsonYamlDiffDefinition } from './json-yaml-diff/definition'
import { k8sResourceCalculatorDefinition } from './k8s-resource-calculator/definition'
import { todoListDefinition } from './todo-list/definition'
import { scratchpadDefinition } from './scratchpad/definition'
import { tomlFormatterDefinition } from './toml-formatter/definition'
import { oklchColorDefinition } from './oklch-color/definition'
import { iconPickerDefinition } from './icon-picker/definition'

/** Single source of truth for every widget localgrid knows about. The
 * dashboard grid, tool browser, and command palette all read from this. */
const ALL_WIDGETS: WidgetDefinition[] = [
  uuidGeneratorDefinition,
  base64Definition,
  urlEncoderDefinition,
  timestampConverterDefinition,
  worldClockDefinition,
  jsonFormatterDefinition,
  xmlFormatterDefinition,
  colorConverterDefinition,
  hashGeneratorDefinition,
  jwtDecoderDefinition,
  regexTesterDefinition,
  textCaseConverterDefinition,
  cronDefinition,
  textDiffDefinition,
  numberBaseConverterDefinition,
  expressionEvaluatorDefinition,
  percentageCalculatorDefinition,
  unitConverterDefinition,
  statisticsCalculatorDefinition,
  notesDefinition,
  subnetCalculatorDefinition,
  passwordGeneratorDefinition,
  emojiPickerDefinition,
  certificateViewerDefinition,
  jwkViewerDefinition,
  wcagCheckerDefinition,
  timerDefinition,
  contentTypeDetectorDefinition,
  yamlJsonConverterDefinition,
  invisibleCharCleanerDefinition,
  tokenCounterDefinition,
  logViewerDefinition,
  lzStringDefinition,
  unixPermissionsDefinition,
  timelineBuilderDefinition,
  duplicateRemoverDefinition,
  qrCodeDefinition,
  qrFileTransferDefinition,
  complexityEstimatorDefinition,
  curlBuilderDefinition,
  timezoneCalculatorDefinition,
  imageConverterDefinition,
  jinjaTemplateRendererDefinition,
  chartGeneratorDefinition,
  mergePdfsDefinition,
  splitPdfDefinition,
  watermarkDefinition,
  pngOptimizerDefinition,
  imageMetadataDefinition,
  codeSnippetDefinition,
  jsonSchemaValidatorDefinition,
  semverDefinition,
  csvViewerDefinition,
  clipboardInspectorDefinition,
  kubeconfigViewerDefinition,
  matrixCalculatorDefinition,
  k8sResourceCalculatorDefinition,
  jsonYamlDiffDefinition,
  todoListDefinition,
  scratchpadDefinition,
  tomlFormatterDefinition,
  oklchColorDefinition,
  iconPickerDefinition,
]

export const WIDGET_REGISTRY: Record<string, WidgetDefinition> = Object.fromEntries(
  ALL_WIDGETS.map((widget) => [widget.id, widget]),
)

export const WIDGET_LIST: WidgetDefinition[] = Object.values(WIDGET_REGISTRY)

export function getWidgetDefinition(widgetId: string): WidgetDefinition | undefined {
  return WIDGET_REGISTRY[widgetId]
}
