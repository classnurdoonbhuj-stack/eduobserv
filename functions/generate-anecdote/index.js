import { createClient } from 'npm:@insforge/sdk';

export default async function (request) {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders });
    }

    try {
        const payload = await request.json();
        const { studentName, area, subject, strength, context, suggestion, tone } = payload;

        const insforge = createClient({
            baseUrl: Deno.env.get('INSFORGE_BASE_URL'),
            anonKey: Deno.env.get('ANON_KEY'),
        });

        // Construct dynamic fields, omitting undefined/empty ones
        // Construct the base narrative constraint from user selections
        let baseNarrative = `Generate a narrative for ${studentName || 'a student'}`;
        
        if (context) {
            baseNarrative += ` at ${context}`;
        }
        if (strength) {
            baseNarrative += `. They showed ${strength}`;
        }
        if (suggestion) {
            baseNarrative += `. My suggestion is ${suggestion}`;
        } else if (context || strength) {
             baseNarrative += `.`;
        }

        const details = new Array();
        if (area) details.push(`Domain: ${area}`);
        if (subject) details.push(`Subject: ${subject}`);
        if (tone) details.push(`Tone: ${tone}`);

        const prompt = `${baseNarrative}\n\nAdditional Details:\n${details.join('\n')}\n\nCRITICAL REQUIREMENTS:\n- Focus exclusively on positive and significant achievements.\n- Do NOT include any negative behavioral assessments, even by implication.\n- Write in the third person as a cohesive paragraph (under 150 words).\n- Ensure the tone is ${tone || 'professional and encouraging'}.\n- Do not output literal placeholders like "[Occasion]", "Undefined", or missing bindings.\n- If a piece of information is missing, do NOT mention it. Just omit it and write naturally based on what is provided.\n- Focus on the 'how' and 'process' rather than just the 'what'.`;

        const completion = await insforge.ai.chat.completions.create({
            model: 'openai/gpt-4o-mini',
            messages: [
                { role: 'system', content: 'You are an expert early childhood educator writing CBSE CCE compliant narrative observations.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.7,
        });

        const result = completion.choices[0].message.content;

        return new Response(JSON.stringify({ narrative: result }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        });

    } catch (error) {
        console.error('Error generating anecdote:', error);
        const message = error instanceof Error ? error.message : String(error);
        return new Response(JSON.stringify({ error: message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 400,
        });
    }
}
