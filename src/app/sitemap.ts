import { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://besttriathlon.vn';
  // 1. Static Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/athletes`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/races`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/rankings`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
  ];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if ((!url || !key) && process.env.VERCEL_ENV === 'preview') {
    return staticRoutes;
  }
  const supabase = createClient(url!, key!);

  // 2. Dynamic Athlete Routes
  const { data: athletes } = await supabase.from('athletes').select('id').is('profile_merged_with', null);
  const athleteRoutes: MetadataRoute.Sitemap = (athletes || []).map((athlete) => ({
    url: `${baseUrl}/athlete/${athlete.id}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // 3. Dynamic Race Routes
  const { data: races } = await supabase.from('races').select('id');
  const raceRoutes: MetadataRoute.Sitemap = (races || []).map((race) => ({
    url: `${baseUrl}/race/${race.id}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  return [...staticRoutes, ...athleteRoutes, ...raceRoutes];
}
