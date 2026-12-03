const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const envVars = {};
env.split('\n').forEach(line => {
  const parts = line.split('=');
  if (parts.length >= 2) {
    const key = parts[0].trim();
    const val = parts.slice(1).join('=').trim();
    if (key && !key.startsWith('#')) envVars[key] = val;
  }
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);

async function cleanAvatar() {
  const targetEmail = 'shahmeeradnan2007@gmail.com';
  const { data: users, error: listErr } = await supabase.auth.admin.listUsers();
  if (listErr) throw listErr;

  const target = users.users.find(u => u.email === targetEmail);
  if (!target) {
    console.error('User not found in auth.users');
    return;
  }

  const googlePic = target.user_metadata?.picture || null;
  console.log('Found user:', target.id, 'Google pic:', googlePic);

  // Update auth user metadata
  const newMeta = { ...target.user_metadata, avatar_url: googlePic };
  const { data: updatedAuth, error: authErr } = await supabase.auth.admin.updateUserById(target.id, {
    user_metadata: newMeta
  });
  if (authErr) {
    console.error('Failed to update auth metadata:', authErr);
  } else {
    console.log('Successfully updated auth user metadata. avatar_url length:', newMeta.avatar_url?.length || 0);
  }

  // Update profiles table
  const { data: updatedProfile, error: profErr } = await supabase
    .from('profiles')
    .update({ avatar_url: googlePic })
    .eq('id', target.id)
    .select();

  if (profErr) {
    console.error('Failed to update profiles row:', profErr);
  } else {
    console.log('Successfully updated profiles table:', updatedProfile);
  }
}

cleanAvatar().catch(console.error);
