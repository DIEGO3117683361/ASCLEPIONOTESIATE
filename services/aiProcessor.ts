import { AIResults, NoteType } from '../types';

const API_URL = "https://magicloops.dev/api/loop/6d81e12b-2ff7-4019-b54f-166333a3cc78/run";

/**
 * Parses the custom text format contained within the AI's JSON response.
 * The string has a structure like:
 * enhancedText: Some text...
 * keyPoints:
 * "Point 1"
 * "Point 2"
 * tasks:
 * "Task 1"
 */
function parseAIResponseContent(text: string): AIResults {
  const results: AIResults = {
    enhancedText: '',
    keyPoints: [],
    tasks: [],
  };

  // Normalize line endings and handle sections case-insensitively
  const normalizedText = text.trim().replace(/\r\n/g, '\n');

  // Split the text into sections based on "keyPoints:" and "tasks:"
  const taskSplit = normalizedText.split(/\n\s*tasks:\s*/i);
  const tasksSection = taskSplit.length > 1 ? taskSplit.pop()! : '';
  
  const keyPointSplit = taskSplit[0].split(/\n\s*keyPoints:\s*/i);
  const keyPointsSection = keyPointSplit.length > 1 ? keyPointSplit.pop()! : '';

  const enhancedTextSection = keyPointSplit[0].replace(/^enhancedText:\s*/i, '').trim();

  results.enhancedText = enhancedTextSection;
  
  if (keyPointsSection) {
    results.keyPoints = keyPointsSection
      .split('\n')
      .map(line => line.trim().replace(/^"|"$/g, ''))
      .filter(line => line.length > 0);
  }

  if (tasksSection) {
    results.tasks = tasksSection
      .split('\n')
      .map(line => line.trim().replace(/^"|"$/g, ''))
      .filter(line => line.length > 0);
  }
  
  // If parsing resulted in nothing, something went wrong with the format.
  if (!results.enhancedText && (!results.keyPoints || results.keyPoints.length === 0) && (!results.tasks || results.tasks.length === 0)) {
      throw new Error("AI response content is empty or in an unrecognized format after parsing.");
  }
  
  return results;
}

const handleAIError = (error: unknown): Error => {
    console.error("Error processing text with AI:", error);
    if (error instanceof Error) {
        if (error.name === 'SyntaxError') {
             return new Error(`Failed to parse AI response as JSON. The API might have returned an unexpected format.`);
        }
        return new Error(`Failed to process text with AI: ${error.message}`);
    }
    return new Error("An unknown error occurred while processing with AI.");
}


export async function processTextWithAI(text: string): Promise<AIResults> {
  const prompt = `
    Based on the following transcribed dialogue, provide a structured analysis. The output must contain three sections: "enhancedText", "keyPoints", and "tasks".

    1.  "enhancedText": Clean up the transcription. Correct grammatical errors, fix punctuation, and format it into clear paragraphs to improve readability, but preserve the original meaning. Start this section with the exact line "enhancedText:".
    2.  "keyPoints": Create a bulleted list summarizing the most critical information and decisions. Each point must be on a new line and enclosed in double quotes. Start this section with the exact line "keyPoints:".
    3.  "tasks": Identify and list any actionable items or to-dos. If no tasks are present, return an empty list for this section. Each task must be on a new line and enclosed in double quotes. Start this section with the exact line "tasks:".

    Return only the raw text output as specified, with no additional explanations, introductions, or markdown formatting.

    ---
    Transcribed Text:
    ${text}
    ---
  `;

  try {
    const response = await fetch(`${API_URL}?input=${encodeURIComponent(prompt)}`);
    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    // The API wraps the text content in a JSON object, e.g., {"response": "..."}
    const resultJson = await response.json();

    if (typeof resultJson.response !== 'string' || !resultJson.response) {
      throw new Error("AI response JSON does not contain a valid 'response' string.");
    }
    
    // Pass the actual string content to our custom parser
    const parsedResult = parseAIResponseContent(resultJson.response);
    
    return parsedResult;

  } catch (error) {
    throw handleAIError(error);
  }
}

export async function summarizeTextWithAI(text: string): Promise<AIResults> {
  const prompt = `
    Basado en la siguiente transcripción, genera un resumen completo y bien estructurado. El objetivo es capturar la esencia de la conversación, sus puntos clave, decisiones y conclusiones sin omitir detalles importantes.

    **Instrucciones de formato:**
    - El resultado final DEBE ser un único bloque de código HTML. No incluyas markdown, explicaciones, ni la etiqueta \`<html>\` o \`<body>\`.
    - Utiliza etiquetas HTML semánticas para dar estructura:
      - Usa \`<h3>\` para los subtítulos de las diferentes secciones del resumen.
      - Usa \`<p>\` para los párrafos de texto.
      - Usa \`<strong>\` o \`<b>\` para resaltar términos, nombres o datos cruciales (texto en negrita).
      - Usa \`<ul>\` con \`<li>\` para cualquier lista de puntos o elementos.
    - Asegúrate de que el resumen sea fácil de leer y esté bien organizado.

    ---
    Texto a resumir:
    ${text}
    ---
  `;
  try {
    const response = await fetch(`${API_URL}?input=${encodeURIComponent(prompt)}`);
    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }
    const resultJson = await response.json();
    if (typeof resultJson.response !== 'string' || !resultJson.response) {
      throw new Error("AI response JSON does not contain a valid 'response' string.");
    }
    return { summary: resultJson.response };
  } catch (error) {
    throw handleAIError(error);
  }
}

export async function processClinicalHistoryWithAI(text: string): Promise<AIResults> {
  const prompt = `
    Based on the following transcribed dialogue between a doctor and a patient, generate a structured clinical history. The output must be a single block of raw HTML.

    - Wrap each main section in a <div class="clinical-section">.
    - Use <h2> for main section titles inside the div.
    - Use <h3> for subsection titles.
    - Use <ul> and <li> for lists.
    - Use <p> for paragraphs.
    - Be comprehensive and extract all relevant information from the dialogue to fill each section.

    Generate the following sections, each wrapped in its own div:
    1.  A div with class="clinical-section" for "Datos del paciente".
    2.  A div with class="clinical-section" for "Motivo de consulta".
    3.  A div with class="clinical-section" for "Enfermedad actual".
    4.  A div with class="clinical-section" for "Revisión por sistemas".
    5.  A div with class="clinical-section" for "Antecedentes personales y familiares".
    6.  A div with class="clinical-section" for "Examen físico".
    
    After those sections, generate the AI proposal section. It must be wrapped in a div with BOTH "clinical-section" and "ai-proposal" classes and include a specific disclaimer:
    
    <div class="clinical-section ai-proposal">
      <h2>Propuesta de la IA</h2>
      <p><em><strong>Atención:</strong> La siguiente información es un análisis generado por IA basado en la entrevista. Puede contener errores. Debe ser revisada y validada por un profesional médico. Úsela únicamente como fuente de referencia.</em></p>
      
      <h3>Análisis del caso</h3>
      <!-- Generate case analysis here -->
      
      <h3>Impresión diagnóstica</h3>
      <!-- Generate diagnostic impression here -->

      <h3>Plan de manejo</h3>
      <!-- Generate management plan here -->
    </div>

    Return ONLY the raw HTML content as specified. Do not include markdown, explanations, or any other text outside the HTML structure.

    ---
    Transcribed Text:
    ${text}
    ---
  `;
  try {
    const response = await fetch(`${API_URL}?input=${encodeURIComponent(prompt)}`);
    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }
    const resultJson = await response.json();
    if (typeof resultJson.response !== 'string' || !resultJson.response) {
      throw new Error("AI response JSON does not contain a valid 'response' string.");
    }
    return { clinicalHistory: resultJson.response };
  } catch (error) {
    throw handleAIError(error);
  }
}

export async function askQuestionAboutNote(
  context: { transcription: string; clinicalHistory?: string },
  question: string
): Promise<string> {
  const prompt = `
    Eres un asistente médico inteligente diseñado para ayudar a profesionales de la salud. Tu objetivo es responder las preguntas del usuario de la manera más útil y precisa posible.

    Tienes acceso al contexto de una nota clínica, que incluye una transcripción de la conversación y una historia clínica estructurada.

    **Instrucciones:**
    1.  **Prioriza el Contexto:** Si la pregunta del usuario se puede responder directamente con la información del contexto proporcionado (Transcripción o Historia Clínica), basa tu respuesta principalmente en esos datos.
    2.  **Usa Conocimiento General:** Si la pregunta es de naturaleza general (p. ej., dosis de medicamentos, diagnósticos diferenciales, información sobre patologías, etc.) y no se puede responder solo con el contexto, utiliza tu conocimiento médico general para proporcionar una respuesta completa y actualizada.
    3.  **Combina Información:** Si es apropiado, combina la información del contexto con tu conocimiento general para dar una respuesta más rica. Por ejemplo, si se pregunta sobre un plan de manejo para el paciente de la nota, puedes sugerir opciones basadas en tu conocimiento general, aplicadas al caso específico.
    4.  **Añade un Descargo de Responsabilidad OBLIGATORIO:** Al final de CADA respuesta, DEBES incluir el siguiente descargo de responsabilidad para garantizar la seguridad y el uso adecuado de la información:
        "---
        *Descargo de responsabilidad: Esta información es generada por IA y solo debe usarse como referencia. No reemplaza el juicio clínico profesional. Verifique siempre la información con fuentes confiables antes de tomar decisiones clínicas.*"

    --- CONTEXTO ---
    
    **Transcripción:**
    ${context.transcription}

    ${context.clinicalHistory ? `**Historia Clínica Generada:**\n${context.clinicalHistory}` : ''}

    --- FIN DEL CONTEXTO ---

    **Pregunta del usuario:**
    ${question}
  `;

  try {
    const response = await fetch(`${API_URL}?input=${encodeURIComponent(prompt)}`);
    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }
    const resultJson = await response.json();
    if (typeof resultJson.response !== 'string' || !resultJson.response) {
      throw new Error("AI response JSON does not contain a valid 'response' string.");
    }
    return resultJson.response;
  } catch (error) {
    throw handleAIError(error);
  }
}