const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
env.split('\n').forEach(line => {
  const parts = line.split('=');
  if (parts.length >= 2) {
    const key = parts[0].trim();
    const val = parts.slice(1).join('=').trim();
    if (key && !key.startsWith('#')) {
      envVars[key] = val;
    }
  }
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data: users, error } = await supabase.auth.admin.listUsers();
  if (error) console.error('Auth error:', error);
  else {
    const target = users.users.find(u => u.email === 'shahmeeradnan2007@gmail.com');
    console.log('Target auth user:', target ? { id: target.id, email: target.email } : 'NOT FOUND');
    if (target) {
      console.log('User id:', target.id);
    }
  }
  const { data: profiles, error: pErr } = await supabase.from('profiles').select('*').eq('email', 'shahmeeradnan2007@gmail.com');
  console.log('Profile:', profiles);
  const { data: inqs, error: iErr } = await supabase.from('inquiries').select('id, reference_id, user_id, contact_email, garment_type, quantity, status');
  console.log('Inquiries in DB:', inqs);
}

run().catch(console.error);
