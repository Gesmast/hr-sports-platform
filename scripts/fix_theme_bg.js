const fs = require('fs');

const envText = fs.readFileSync('/var/www/thehrsports/.env.local', 'utf-8');
const env = {};
envText.split('\n').forEach(line => {
  const parts = line.split('=');
  const key = parts[0]?.trim();
  const val = parts.slice(1).join('=').trim();
  if (key && val) env[key] = val;
});

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

async function run() {
  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  };

  const keys = ['website_theme_home', 'website_theme_home_draft'];
  for (const k of keys) {
    const res = await fetch(`${url}/rest/v1/hrsg_settings?key=eq.${k}&select=key,value`, { headers });
    const rows = await res.json();
    if (rows && rows.length > 0) {
      const row = rows[0];
      let val = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      let modified = false;
      if (val && Array.isArray(val.content)) {
        val.content.forEach((item) => {
          if (item && (item.type === 'AnnouncementBar' || item.type === 'LiveAnnouncementBar')) {
            console.log(k, 'current backgroundColor:', item.props?.backgroundColor);
            if (!item.props) item.props = {};
            item.props.backgroundColor = '#1E40AF';
            modified = true;
          }
        });
      }
      if (modified) {
        const patchRes = await fetch(`${url}/rest/v1/hrsg_settings?key=eq.${k}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            value: JSON.stringify(val),
            updated_at: new Date().toISOString()
          })
        });
        if (patchRes.ok) {
          console.log(k, 'successfully updated to #1E40AF');
        } else {
          console.error(k, 'update failed:', patchRes.status, await patchRes.text());
        }
      } else {
        console.log(k, 'no AnnouncementBar or already updated');
      }
    } else {
      console.log(k, 'row not found in hrsg_settings');
    }
  }
}

run().catch(console.error);
