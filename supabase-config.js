'use strict';

/*
 * Planetary Gun Defence, cloud configuration.
 *
 * Scores and accounts are hosted on a Supabase project. Create one at
 * https://supabase.com (free tier is enough), then copy the "Project URL"
 * and the public "anon key" from Project Settings -> API into the two
 * placeholders below, and run supabase-schema.sql in the project's SQL editor.
 *
 * The anon key is a public identifier protected by row level security on the
 * server; it is safe to ship in this file. Nothing else about the project is
 * readable or writable without a signed-in account, and score writes only
 * go through the server-side submit_score() function.
 *
 * With the placeholders left as-is the game stays fully playable and simply
 * shows the leaderboard as unavailable.
 */
// eslint-disable-next-line no-var
var PLANETARY_SUPABASE_CONFIG = {
  url: 'https://bpmoaoqblpdpssjfrdyu.supabase.co',
  anonKey: 'sb_publishable_KCzK2ixjElPJ2if5fpA_LQ_hWnrgID-'
};
