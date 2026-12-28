export interface Models {
  seedModel: string
  seedFallbackModel: string
  claude: string
  gemini: string
  openai: string
}
export interface Page {
  url: string
  title: string
  fields: [string, string][]
}
export interface SourceContext {
  seed: string
  gl: string
  hl: string
  url?: string
  limit: number
  models: Omit<Models, 'seedModel' | 'seedFallbackModel'>
}
export type SourceResult =
  | { input: string; values: string[]; limited?: boolean; incomplete?: boolean }
  | { input: string; error: string }
export interface Provider {
  defaults: Models
  page(url: string): Promise<Page>
  generate(
    model: string,
    instructions: string,
    input: string,
    options: { stage?: string; timeoutMs: number },
  ): Promise<string>
  collect(
    id: string,
    context: SourceContext,
    inputs: string[],
    stats: { failed: number },
  ): AsyncIterable<SourceResult>
}
