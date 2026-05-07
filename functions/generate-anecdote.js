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
        const { studentName, area, subject, context, behavior, evaluation, tone, strength, suggestion } = payload;

        const insforge = createClient({
            baseUrl: Deno.env.get('INSFORGE_BASE_URL'),
            anonKey: Deno.env.get('ANON_KEY'),
        });

        // Map evaluation level to a descriptive phrase
        const evalPhraseMap = {
            'Strength': 'demonstrated exceptional strength',
            'Progressing': 'showed commendable progress',
            'Needs Support': 'is working towards improvement with support',
        };
        const evalPhrase = evalPhraseMap[evaluation] || 'demonstrated noteworthy qualities';

        // Use behavior chip or fallback to legacy strength field
        const behaviorText = behavior || strength || 'engaged constructively with the activity';
        const contextText = context || 'the classroom setting';
        const domainText = subject || area || 'this domain';
        const toneText = tone || 'Formal';

        const isDiscipline = area === 'Personal Social Qualities / Discipline';
        const option2Label = isDiscipline ? 'Direct/Factual' : 'Encouraging';

        const prompt = `Act as an expert CBSE School Coordinator. Your task is to generate three distinct observation options for a student named "${studentName || 'the student'}" based on the following data:

Area/Domain: "${area || 'General'}" / "${domainText}"
Context: "${contextText}"
Behavior: "${behaviorText}"
Level: "${evaluation || 'Progressing'}" (Strength/Progressing/Needs Support)

Output Requirements:
Return exactly three options in a structured JSON format (Option_1, Option_2, Option_3). Use professional, constructive, and CBSE-aligned vocabulary.

Option 1 (Concise - 2 lines):
Style: Focus on the direct action and the result.
Structure: [Student] displayed [Behavior] during [Context], showing steady growth in [Domain].

Option 2 (${option2Label} - 2 lines):
Style: ${isDiscipline ? 'PURELY FACTUAL and record-oriented. Avoid flowery or encouraging language. Focus on the incident as a documented observation for school records.' : "Focus on the student's attitude and social impact."}
Structure: ${isDiscipline ? 'This is to record that [Student] [Behavior] in [Context]. This observation has been noted for follow-up intervention and parent consultation.' : 'It was wonderful to see [Student] [Behavior] in [Context]. This positive attitude greatly benefits the classroom environment.'}

Option 3 (Detailed - 3 to 4 lines):
Style: The "Holistic" version.
Structure: During [Context], [Student] demonstrated [evaluation] by [Behavior]. This shows a strong grasp of [Domain] and positively impacts their overall development. We look forward to seeing [Student] continue applying these skills in future activities.

Constraint: Do not use "fluff" words. Keep it grounded in school reality. No placeholder text like "[Student]" or "undefined". Return ONLY raw JSON.`;

        const completion = await insforge.ai.chat.completions.create({
            model: 'openai/gpt-4o-mini',
            messages: [
                { role: 'system', content: 'You are an expert CBSE Coordinator writing holistic CCE narrative observations. You output ONLY JSON matching the requested keys.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.65,
            maxTokens: 500,
        });

        const content = completion.choices[0].message.content.trim();
        // Handle cases where AI might wrap JSON in markdown blocks
        const jsonStr = content.startsWith('```json') ? content.replace(/```json|```/g, '').trim() : content;
        const result = JSON.parse(jsonStr);

        return new Response(JSON.stringify(result), {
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
