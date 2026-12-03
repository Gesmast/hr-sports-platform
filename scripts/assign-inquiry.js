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
  const targetUserId = '1af77292-b9b5-4bf9-95a0-4964d1bfa2ac'; // shahmeeradnan2007@gmail.com

  // 1. Update PAK-00001 user_id to Shahmeer Adnan
  const { data: updated, error: uErr } = await supabase
    .from('inquiries')
    .update({
      user_id: targetUserId,
      contact_email: 'shahmeeradnan2007@gmail.com',
      last_activity_at: new Date().toISOString()
    })
    .eq('reference_id', 'PAK-00001')
    .select();

  console.log('Updated PAK-00001:', updated, uErr);

  // 2. Also ensure attachments and quotes are linked
  if (updated && updated.length > 0) {
    const inqId = updated[0].id;

    // Check existing messages
    const { data: msgs } = await supabase.from('inquiry_messages').select('*').eq('inquiry_id', inqId);
    console.log('Current messages count:', msgs ? msgs.length : 0);

    if (!msgs || msgs.length === 0) {
      // Add welcome / initial thread messages
      await supabase.from('inquiry_messages').insert([
        {
          inquiry_id: inqId,
          sender_id: targetUserId,
          sender_type: 'client',
          message_content: 'Hi HR Sports team, we have submitted our custom cricket kit requirements. Looking forward to your tech pack review and commercial quote.',
          created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
        },
        {
          inquiry_id: inqId,
          sender_type: 'company',
          message_content: 'Hello Shahmeer! Our pattern master and CAD team have reviewed your cricket kit specifications. The 180 GSM moisture-wicking interlock fabric is selected. We have prepared an official factory quotation for your review.',
          created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
        }
      ]);
      console.log('Inserted sample conversation messages.');
    }
  }
}

run().catch(console.error);
