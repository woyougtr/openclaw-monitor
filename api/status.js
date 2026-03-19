export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const apiKey = process.env.OPENCLAW_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ error: 'OpenClaw API key not configured' });
    }

    // Fetch sessions list
    const sessionsResponse = await fetch('http://localhost:18789/api/sessions/list', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ kinds: ['agent'], limit: 10 })
    });

    const sessionsData = await sessionsResponse.json();
    
    // Transform sessions to agents
    const agents = (sessionsData.sessions || []).map(session => ({
      name: session.label || session.agentId || 'Unknown',
      status: session.status || 'idle',
      model: session.model || 'Unknown',
      inputTokens: session.inputTokens || 0,
      outputTokens: session.outputTokens || 0,
      contextUsage: session.contextUsage || 0,
      duration: session.duration || 0
    }));

    // If no sessions, try to get from root agent info
    if (agents.length === 0) {
      // Try to get main session status
      try {
        const mainResponse = await fetch('http://localhost:18789/api/status', {
          headers: {
            'Authorization': `Bearer ${apiKey}`
          }
        });
        
        if (mainResponse.ok) {
          const mainData = await mainResponse.json();
          agents.push({
            name: 'main',
            status: 'active',
            model: mainData.model || 'minimax/MiniMax-M2.7',
            inputTokens: mainData.inputTokens || 0,
            outputTokens: mainData.outputTokens || 0,
            contextUsage: mainData.contextUsage || 0,
            duration: mainData.duration || 0
          });
        }
      } catch (e) {
        // Ignore errors for main session
      }
    }

    return res.status(200).json({ agents });

  } catch (error) {
    console.error('Status fetch error:', error);
    return res.status(500).json({ error: error.message });
  }
}
