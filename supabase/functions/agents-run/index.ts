import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const GEMINI_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';

interface ItemRow {
  id: string;
  user_id: string;
  report_type: 'lost' | 'found';
  item_name: string;
  category: string;
  description: string;
  colour: string | null;
  brand: string | null;
  public_characteristics: string | null;
  private_characteristics: string | null;
  location: string;
  event_date: string;
  event_time: string | null;
  image_urls: string[];
  status: string;
  workflow_stage: string;
}

function logLine(line: string) {
  console.log(`[agents-run] ${line}`);
}

// ---------------- Agent 1: Report Analysis ----------------
interface Analysis {
  extractedColours: string[];
  extractedCategory: string;
  keywords: string[];
  geminiUsed: boolean;
  geminiSummary: string | null;
}

const STOP = new Set([
  'with', 'inside', 'there', 'have', 'been', 'this', 'that', 'from', 'were', 'when', 'while',
  'left', 'lost', 'found', 'item', 'near', 'still', 'hold', 'holds', 'small', 'also', 'very',
  'some', 'just', 'into', 'over', 'under', 'about', 'which', 'would', 'could', 'their', 'them',
]);

function ruleAnalyse(item: ItemRow): Analysis {
  const text = `${item.description} ${item.public_characteristics ?? ''} ${item.private_characteristics ?? ''}`.toLowerCase();
  const colourList = ['blue', 'navy', 'black', 'white', 'red', 'green', 'grey', 'gray', 'brown', 'silver', 'gold', 'brass', 'pink', 'purple', 'orange', 'yellow', 'beige'];
  const extractedColours = colourList.filter((c) => text.includes(c) || c === (item.colour ?? '').toLowerCase());
  const keywords = Array.from(
    new Set(
      text
        .split(/[^a-zA-Z0-9']+/)
        .filter((t) => t.length > 3 && !STOP.has(t)),
    ),
  ).slice(0, 25);
  return { extractedColours, extractedCategory: item.category, keywords, geminiUsed: false, geminiSummary: null };
}

async function geminiAnalyse(item: ItemRow, apiKey: string): Promise<Analysis> {
  const base = ruleAnalyse(item);
  try {
    const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [
      {
        text: `A ${item.report_type} item report. Name: "${item.item_name}". Category: ${item.category}. Description: ${item.description}. Public traits: ${item.public_characteristics ?? 'none'}. Respond ONLY with compact JSON: {"summary": "<one sentence describing visible/likely traits>", "colours": ["..."], "keywords": ["..."]}`,
      },
    ];
    if (item.image_urls[0]) {
      const imgRes = await fetch(item.image_urls[0]);
      if (imgRes.ok) {
        const buf = new Uint8Array(await imgRes.arrayBuffer());
        let binary = '';
        for (let i = 0; i < buf.length; i += 0x8000) {
          binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        }
        const mime = imgRes.headers.get('content-type')?.split(';')[0] ?? 'image/jpeg';
        parts.push({ inline_data: { mime_type: mime, data: btoa(binary) } });
      }
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
        }),
      },
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const raw: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error('Empty Gemini response');
    const jsonText = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
    const parsed = JSON.parse(jsonText) as { summary?: string; colours?: string[]; keywords?: string[] };
    return {
      ...base,
      extractedColours: Array.from(new Set([...(parsed.colours ?? []), ...base.extractedColours])).slice(0, 6),
      keywords: Array.from(new Set([...(parsed.keywords ?? []), ...base.keywords])).slice(0, 30),
      geminiUsed: true,
      geminiSummary: parsed.summary ?? null,
    };
  } catch (err) {
    logLine(`Gemini analysis failed, falling back to rule-based: ${err instanceof Error ? err.message : String(err)}`);
    return base;
  }
}

// ---------------- Agent 2: Match Detection ----------------
interface Scored {
  item: ItemRow;
  imageSimilarity: number;
  descriptionSimilarity: number;
  locationSimilarity: number;
  timeSimilarity: number;
  score: number;
  traits: string[];
  explanation: string;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

function locationTokens(loc: string): Set<string> {
  return new Set(loc.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !['the', 'and', 'near', 'side', 'main'].includes(t)));
}

function compare(lost: ItemRow, found: ItemRow, lostA: Analysis, foundA: Analysis): Scored {
  // Image: same Pexels/URL source images count as high similarity for demo data; otherwise
  // heuristics on presence of images + colour keywords extracted from analysis.
  let imageSimilarity = 20;
  if (lost.image_urls[0] && found.image_urls[0]) {
    imageSimilarity = lost.image_urls[0] === found.image_urls[0] ? 100 : 35;
  }
  const colourOverlap = (lost.colour ?? '').toLowerCase() !== '' &&
    (lost.colour ?? '').toLowerCase() === (found.colour ?? '').toLowerCase();
  if (colourOverlap) imageSimilarity = Math.min(100, imageSimilarity + 25);

  const descSim = Math.round(jaccard(new Set(lostA.keywords), new Set(foundA.keywords)) * 100);
  const descriptionSimilarity = descSim;

  const locSim = Math.round(jaccard(locationTokens(lost.location), locationTokens(found.location)) * 100);
  const locationSimilarity = locSim;

  // Time: same day = 100; within 3 days = 60; within 7 = 30; else 0.
  const d1 = new Date(lost.event_date).getTime();
  const d2 = new Date(found.event_date).getTime();
  const dayDiff = Math.abs(d2 - d1) / 86400000;
  const timeSimilarity = dayDiff === 0 ? 100 : dayDiff <= 3 ? 60 : dayDiff <= 7 ? 30 : 0;

  const score = Math.round(
    imageSimilarity * 0.35 + descriptionSimilarity * 0.3 + locationSimilarity * 0.2 + timeSimilarity * 0.15,
  );

  const traits: string[] = [];
  if (lost.category === found.category) traits.push(`Same category: ${lost.category}`);
  if (colourOverlap) traits.push(`Same colour: ${lost.colour}`);
  if ((lost.brand ?? '').toLowerCase() !== '' && (lost.brand ?? '').toLowerCase() === (found.brand ?? '').toLowerCase()) {
    traits.push(`Same brand: ${lost.brand}`);
  }
  if (locationSimilarity >= 60) traits.push(`Same location: ${lost.location}`);
  if (dayDiff === 0) traits.push('Lost and found on the same day');
  else if (dayDiff <= 3) traits.push(`Dates are ${Math.round(dayDiff)} day(s) apart`);
  const keywordOverlap = lostA.keywords.filter((k) => foundA.keywords.includes(k)).slice(0, 4);
  for (const k of keywordOverlap) traits.push(`Shared detail: “${k}”`);

  const parts = [
    `image similarity ${imageSimilarity}% (35%)`,
    `description similarity ${descriptionSimilarity}% (30%)`,
    `location similarity ${locationSimilarity}% (20%)`,
    `time similarity ${timeSimilarity}% (15%)`,
  ];
  const explanation =
    `Rule-based engine: ${parts.join(', ')}. ` +
    (traits.length ? `Common characteristics: ${traits.join('; ')}. ` : '') +
    (score >= 85 ? 'Strong overall agreement across attributes.' :
     score >= 65 ? 'Several attributes agree; review the details carefully.' :
     score >= 40 ? 'Only weak agreement; treat with caution.' :
     'Below recommendation threshold.');

  return {
    item: found,
    imageSimilarity,
    descriptionSimilarity,
    locationSimilarity,
    timeSimilarity,
    score,
    traits,
    explanation,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { itemId } = (await req.json()) as { itemId: string };
    if (!itemId) {
      return new Response(JSON.stringify({ error: 'itemId required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Use service role for cross-user reads/writes required by the workflow (log writes,
    // match inserts between two different users' items).
    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const { data: item, error: itemErr } = await admin.from('items').select('*').eq('id', itemId).maybeSingle();
    if (itemErr || !item) {
      return new Response(JSON.stringify({ error: 'Item not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (item.user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Not authorized' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const workflowId = `wf-${item.id.slice(0, 8)}-${Date.now()}`;

    // ---- Agent 1: Report Analysis ----
    let analysis: Analysis;
    try {
      analysis = GEMINI_KEY ? await geminiAnalyse(item, GEMINI_KEY) : ruleAnalyse(item);
      await admin.from('items').update({ workflow_stage: item.workflow_stage === 'submitted' ? 'analyzed' : item.workflow_stage }).eq('id', item.id);
      await admin.from('agent_logs').insert({
        agent_name: 'Report Analysis Agent',
        workflow_id: workflowId,
        status: 'success',
        message: analysis.geminiUsed
          ? `Analysed "${item.item_name}" with Gemini image understanding.`
          : `Analysed "${item.item_name}" with the deterministic rule-based analyser (Gemini not configured).`,
        detail: { colours: analysis.extractedColours, keywords: analysis.keywords.slice(0, 10), geminiUsed: analysis.geminiUsed },
      });
    } catch (err) {
      await admin.from('agent_logs').insert({
        agent_name: 'Report Analysis Agent', workflow_id: workflowId, status: 'error',
        message: `Analysis failed: ${err instanceof Error ? err.message : String(err)}`,
      });
      analysis = ruleAnalyse(item);
    }

    // ---- Agent 2: Match Detection ----
    const oppositeType = item.report_type === 'lost' ? 'found' : 'lost';
    let createdMatches = 0;
    let bestScore = -1;
    try {
      const { data: candidates } = await admin
        .from('items')
        .select('*')
        .eq('report_type', oppositeType)
        .neq('status', 'removed')
        .neq('status', 'recovered')
        .neq('user_id', item.user_id);

      const candidateList = (candidates ?? []) as ItemRow[];
      const results: Scored[] = [];
      for (const cand of candidateList) {
        const candA = ruleAnalyse(cand);
        if (item.report_type === 'lost') {
          results.push(compare(item, cand, analysis, candA));
        } else {
          const rev = compare(cand, item, candA, analysis);
          results.push({ ...rev, item: cand });
        }
      }
      results.sort((a, b) => b.score - a.score);

      for (const r of results) {
        if (r.score < 40) continue;
        const lostItem = item.report_type === 'lost' ? item : r.item;
        const foundItem = item.report_type === 'found' ? item : r.item;

        const { data: existing } = await admin
          .from('matches')
          .select('id, confidence_score, status')
          .eq('lost_item_id', lostItem.id)
          .eq('found_item_id', foundItem.id)
          .maybeSingle();

        if (existing) {
          if (r.score > existing.confidence_score && existing.status === 'pending') {
            await admin.from('matches').update({
              confidence_score: r.score,
              score_breakdown: {
                imageSimilarity: r.imageSimilarity,
                descriptionSimilarity: r.descriptionSimilarity,
                locationSimilarity: r.locationSimilarity,
                timeSimilarity: r.timeSimilarity,
              },
              similar_traits: r.traits,
              explanation: r.explanation,
            }).eq('id', existing.id);
          }
          continue;
        }

        await admin.from('matches').insert({
          lost_item_id: lostItem.id,
          found_item_id: foundItem.id,
          confidence_score: r.score,
          score_breakdown: {
            imageSimilarity: r.imageSimilarity,
            descriptionSimilarity: r.descriptionSimilarity,
            locationSimilarity: r.locationSimilarity,
            timeSimilarity: r.timeSimilarity,
          },
          similar_traits: r.traits,
          explanation: r.explanation,
          engine: analysis.geminiUsed ? 'gemini' : 'rule-based',
          status: r.score >= 40 ? 'pending' : 'dismissed',
        });
        createdMatches++;
        bestScore = Math.max(bestScore, r.score);
      }

      if (bestScore >= 40 || createdMatches > 0) {
        await admin.from('items').update({ workflow_stage: 'matched' }).eq('id', item.id);
      }

      await admin.from('agent_logs').insert({
        agent_name: 'Match Detection Agent',
        workflow_id: workflowId,
        status: 'success',
        message: `Compared against ${candidateList.length} ${oppositeType} report(s); stored ${createdMatches} new match(es).`,
        detail: { bestScore },
      });
    } catch (err) {
      await admin.from('agent_logs').insert({
        agent_name: 'Match Detection Agent', workflow_id: workflowId, status: 'error',
        message: `Matching failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }

    // ---- Agent 4: Notification ----
    try {
      if (createdMatches > 0) {
        const { data: newMatches } = await admin
          .from('matches')
          .select('id, lost_item_id, found_item_id, confidence_score')
          .eq(item.report_type === 'lost' ? 'lost_item_id' : 'found_item_id', item.id);
        const rows = (newMatches ?? []) as Array<{ id: string; lost_item_id: string; found_item_id: string; confidence_score: number }>;
        for (const m of rows) {
          const { data: li } = await admin.from('items').select('user_id, item_name').eq('id', m.lost_item_id).maybeSingle();
          const { data: fi } = await admin.from('items').select('user_id, item_name').eq('id', m.found_item_id).maybeSingle();
          const notifications: Array<Record<string, unknown>> = [];
          if (li) {
            notifications.push({
              user_id: li.user_id,
              type: 'potential_match',
              message: `A potential match was found for your lost "${li.item_name}" — ${m.confidence_score}% confidence (rule-based).`,
              related_item_id: m.lost_item_id,
              related_match_id: m.id,
            });
          }
          if (fi) {
            notifications.push({
              user_id: fi.user_id,
              type: 'potential_match',
              message: `Your found "${fi.item_name}" may match a lost report — ${m.confidence_score}% confidence (rule-based).`,
              related_item_id: m.found_item_id,
              related_match_id: m.id,
            });
          }
          if (notifications.length) await admin.from('notifications').insert(notifications);
        }
        await admin.from('agent_logs').insert({
          agent_name: 'Notification Agent', workflow_id: workflowId, status: 'success',
          message: 'In-app match notifications sent to both parties (email/SMS not configured).',
        });
      } else {
        await admin.from('agent_logs').insert({
          agent_name: 'Notification Agent', workflow_id: workflowId, status: 'skipped',
          message: 'No new matches — no notifications sent.',
        });
      }
    } catch (err) {
      await admin.from('agent_logs').insert({
        agent_name: 'Notification Agent', workflow_id: workflowId, status: 'error',
        message: `Notification failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }

    // Agents 3 (Ownership Verification) and 5 (Recovery Coordination) run on demand when a
    // claimant requests verification and when a handover is confirmed — they are invoked from
    // the dashboard and the database functions. Log the workflow summary here.
    await admin.from('agent_logs').insert({
      agent_name: 'Workflow Orchestrator', workflow_id: workflowId, status: 'success',
      message: `Workflow finished for "${item.item_name}" (${createdMatches} new match/es).`,
      detail: { createdMatches, engine: analysis.geminiUsed ? 'gemini' : 'rule-based' },
    });

    return new Response(
      JSON.stringify({ ok: true, workflowId, createdMatches, engine: analysis.geminiUsed ? 'gemini' : 'rule-based' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    logLine(`Unhandled error: ${err instanceof Error ? err.message : String(err)}`);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
