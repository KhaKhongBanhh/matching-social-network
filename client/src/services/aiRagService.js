import { api } from './api.js'
import { createAiRagClient, normalizeRagInsight } from './aiRagClient.js'

export { createAiRagClient, normalizeRagInsight }
export const aiRag = createAiRagClient({ request: api.request })
