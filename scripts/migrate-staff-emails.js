const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://pkbyeviilqdzlcvwndnd.supabase.co';
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBrYnlldmlpbHFkemxjdnduZG5kIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MDM0NzE2NiwiZXhwIjoyMTA1OTIzMTY2fQ.ES31Zo4-DcTXwoyL8_dKFRuAdKBSzqE4AYyLAERm0Eg';

const supabase = createClient(supabaseUrl, serviceRoleKey);

const STAFF_MIGRATION = [
  {
    oldEmail: 'zbs.sports@gmail.com',
    newEmail: 'owner@thehrsports.com',
    fullName: 'Muhammad Hafeez',
    role: 'owner',
    password: 'HRSports@Owner2026!',
    permissions: ['all', 'management', 'commercial', 'floor', 'users', 'attendance']
  },
  {
    oldEmail: 'hr834613@gmail.com',
    newEmail: 'owner2@thehrsports.com',
    fullName: 'Hassan',
    role: 'owner',
    password: 'HRSports@Owner2026!',
    permissions: ['all', 'management', 'commercial', 'floor']
  },
  {
    oldEmail: 'shafiqh862@gmail.com',
    newEmail: 'coordinator1@thehrsports.com',
    fullName: 'Hamza',
    role: 'hamza',
    password: 'HRSports@Coord2026!',
    permissions: ['inquiries_triage', 'jobs_schedule', 'design_view', 'floor_view']
  },
  {
    oldEmail: 'usmannaeem0700016@gmail.com',
    newEmail: 'designer1@thehrsports.com',
    fullName: 'Usman',
    role: 'usman',
    password: 'HRSports@Design2026!',
    permissions: ['design_chat', 'mockup_upload', 'approval_unlock', 'tech_pack']
  },
  {
    oldEmail: 'alosabi300@gmail.com',
    newEmail: 'designer2@thehrsports.com',
    fullName: 'Shahzaib',
    role: 'usman',
    password: 'HRSports@Design2026!',
    permissions: ['design_chat', 'mockup_upload', 'approval_unlock', 'tech_pack']
  },
  {
    oldEmail: 'faizanumer3@gmail.com',
    newEmail: 'designer3@thehrsports.com',
    fullName: 'Faizan',
    role: 'usman',
    password: 'HRSports@Design2026!',
    permissions: ['design_chat', 'mockup_upload', 'approval_unlock', 'tech_pack']
  },
  {
    oldEmail: 'khanirtaza786@gmail.com',
    newEmail: 'accounts1@thehrsports.com',
    fullName: 'Muhammad Umair',
    role: 'umair',
    password: 'HRSports@Accts2026!',
    permissions: ['accounts_chat', 'issue_quotes', 'pricing_calculator', 'invoices']
  },
  {
    oldEmail: 'mi1810638@gmail.com',
    newEmail: 'production1@thehrsports.com',
    fullName: 'Mubasher',
    role: 'mubasher',
    password: 'HRSports@Prod2026!',
    permissions: ['floor_management', 'stations_all', 'jobs_progress']
  },
  {
    oldEmail: 'ashfaq@gmail.com',
    newEmail: 'qc1@thehrsports.com',
    fullName: 'Ashfaq',
    role: 'ashfaq',
    password: 'HRSports@Quality2026!',
    permissions: ['qc_kiosk', 'aql_audit', 'pass_reject', 'clearance']
  },
  {
    oldEmail: 'shahmeeradnan2007@gmail.com',
    newEmail: 'cutting1@thehrsports.com',
    fullName: 'Shahmeer',
    role: 'cutter',
    password: 'HRSports@Floor2026!',
    permissions: ['station_cutting', 'marker_view']
  },
  {
    oldEmail: 'rubanalirubanali55@gmail.com',
    newEmail: 'printing1@thehrsports.com',
    fullName: 'Ruban Ali',
    role: 'printer',
    password: 'HRSports@Floor2026!',
    permissions: ['station_printing', 'artwork_view']
  }
];

async function run() {
  console.log('--- Starting Staff Email Migration ---');

  for (const staff of STAFF_MIGRATION) {
    console.log(`\nProcessing: ${staff.oldEmail} -> ${staff.newEmail}`);

    // 1. Find profile by old or new email
    let { data: profile, error: pErr } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .or(`email.eq.${staff.oldEmail},email.eq.${staff.newEmail}`)
      .maybeSingle();

    if (pErr) {
      console.error(`Error querying profile for ${staff.oldEmail}:`, pErr.message);
      continue;
    }

    if (!profile) {
      console.log(`Profile not found for ${staff.oldEmail}, checking auth.users...`);
      // Try finding user in auth.users
      const { data: { users }, error: uErr } = await supabase.auth.admin.listUsers();
      const authUser = users.find(u => u.email === staff.oldEmail || u.email === staff.newEmail);
      if (authUser) {
        profile = { id: authUser.id, email: authUser.email };
      }
    }

    if (!profile) {
      console.log(`Creating new user ${staff.newEmail}...`);
      const { data: newUser, error: createErr } = await supabase.auth.admin.createUser({
        email: staff.newEmail,
        password: staff.password,
        email_confirm: true,
        user_metadata: { full_name: staff.fullName, role: staff.role }
      });
      if (createErr) {
        console.error(`Failed to create ${staff.newEmail}:`, createErr.message);
        continue;
      }
      profile = { id: newUser.user.id };
    } else {
      console.log(`Updating existing auth user ${profile.id}...`);
      const { error: authUpdateErr } = await supabase.auth.admin.updateUserById(profile.id, {
        email: staff.newEmail,
        password: staff.password,
        email_confirm: true,
        user_metadata: { full_name: staff.fullName, role: staff.role }
      });

      if (authUpdateErr) {
        console.error(`Failed to update auth user ${profile.id}:`, authUpdateErr.message);
      } else {
        console.log(`✓ Auth updated: email set to ${staff.newEmail}, password reset.`);
      }
    }

    // 2. Update profiles table
    const { error: profileUpdateErr } = await supabase
      .from('profiles')
      .upsert({
        id: profile.id,
        email: staff.newEmail,
        full_name: staff.fullName,
        role: staff.role,
        active: true
      });

    if (profileUpdateErr) {
      console.error(`Failed to update profiles table:`, profileUpdateErr.message);
    } else {
      console.log(`✓ Profile record updated for ${staff.fullName} (${staff.newEmail}).`);
    }
  }

  // Also ensure store1 exists
  const storeStaff = {
    newEmail: 'store1@thehrsports.com',
    fullName: 'Aamir',
    role: 'aamir',
    password: 'HRSports@Store2026!'
  };

  const { data: existingStore } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', storeStaff.newEmail)
    .maybeSingle();

  if (!existingStore) {
    const { data: newStoreUser, error: sErr } = await supabase.auth.admin.createUser({
      email: storeStaff.newEmail,
      password: storeStaff.password,
      email_confirm: true,
      user_metadata: { full_name: storeStaff.fullName, role: storeStaff.role }
    });
    if (newStoreUser && newStoreUser.user) {
      await supabase.from('profiles').upsert({
        id: newStoreUser.user.id,
        email: storeStaff.newEmail,
        full_name: storeStaff.fullName,
        role: storeStaff.role,
        active: true
      });
      console.log(`✓ Created store1 account for Aamir.`);
    }
  }

  console.log('\n--- Staff Email Migration Finished ---');
}

run();
