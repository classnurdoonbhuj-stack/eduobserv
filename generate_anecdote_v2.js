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
        const { studentName, area, subject, context, behavior, evaluation, tone, suggestion } = payload;

        const insforge = createClient({
            baseUrl: Deno.env.get('INSFORGE_BASE_URL'),
            anonKey: Deno.env.get('ANON_KEY'),
        });

        const alertLevel = tone || 'Neutral';
        const behaviorText = behavior || 'engaged with the activity';
        const contextText = context || 'the classroom setting';
        const notesText = suggestion || 'No specific input provided';

        const prompt = `Role: You are a Professional School Administrator. Your task is to generate 3 distinct observation narratives for ${studentName || 'the student'}.

Input Variables:
Behavior: ${behaviorText}
Context: ${contextText}
Alert Level: ${alertLevel}
Teacher's Input: ${notesText}

Core Instruction:
1. Stop Repetition: Never use the phrase "demonstrated [Behavior]" or "exhibited [Behavior]" more than once in the whole app. Use professional synonyms.
2. Seamless Integration: If the teacher writes "started without provocation," include that as a reason for the behavior, not a standalone sentence. Weave the Teacher's Input naturally using connectors like "precipitated by," "despite," or "which manifest as."
3. Severity Sync: If "Critical Alert" is selected, the tone must be serious. If "Concern" is selected, the tone must be empathetic. Ensure the vocabulary aligns with the level. 

Output 3 Variants:
Option 1 (Concise - 2 Lines): Focus on the immediate incident and the school's response.
Option 2 (Direct/Factual - 2 Lines): Focus on how the behavior violated specific classroom or social boundaries.
Option 3 (Holistic/Detailed - 4 Lines): A full narrative including the environment, the specific trigger (from Teacher's Input), the impact on peers, and the formal follow-up plan.

Return your answer strictly in valid JSON matching the following schema:
{
  "Option_1": "text containing Option 1",
  "Option_2": "text containing Option 2",
  "Option_3": "text containing Option 3"
}
Do not return any markdown code blocks.`;

        const completion = await insforge.ai.chat.completions.create({
            model: 'openai/gpt-4o-mini',
            messages: [
                { role: 'system', content: 'You are a Professional School Administrator writing contextual student observations. You output ONLY valid JSON without any markdown formatting.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.65,
            maxTokens: 500,
        });

        const content = completion.choices[0].message.content.trim();
        
        // Handle cases where AI might wrap JSON in markdown blocks
        let cleanJsonStr = content;
        if (cleanJsonStr.startsWith('```json')) {
            cleanJsonStr = cleanJsonStr.replace(/```json|```/g, '').trim();
        } else if (cleanJsonStr.startsWith('```')) {
            cleanJsonStr = cleanJsonStr.replace(/```/g, '').trim();
        }
        
        const result = JSON.parse(cleanJsonStr);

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
