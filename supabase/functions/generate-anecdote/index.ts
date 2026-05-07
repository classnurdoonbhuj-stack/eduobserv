import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        const { strength, support, nextStep, tone } = await req.json()

        const prompt = `
      You are an expert educator. Generate a professional educational anecdote (observation narrative) for a student based on the following details:
      - Student's Strgenths: ${strength}
      - Support/Scaffolding Needed: ${support}
      - Next Steps/Future Goals: ${nextStep}
      - Tone: ${tone}

      Ensure the narrative is coherent, encouraging, and professionally formatted for a school report.
      Keep it between 50-150 words.
      Do not include any placeholders or meta-talk. Just the narrative.
    `;

        const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: prompt }]
                }]
            })
        })

        const data = await response.json()
        const narrative = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "Failed to generate narrative."

        return new Response(
            JSON.stringify({ narrative }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
    } catch (error) {
        return new Response(
            JSON.stringify({ error: error.message }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
    }
})
