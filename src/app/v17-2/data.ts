import { gzipSync, gunzipSync } from "node:zlib";
import { unstable_cache } from "next/cache";
import { createServerClient } from "@/lib/supabase-server";

const athleteFields = "id,full_name,gender,country_code,profile_merged_with";
const raceFields = "id,race_name,race_year,event_date,location,distance_type";
const resultFields = "id,athlete_id,race_id,time_in_seconds,status,swim_time,bike_time,run_time,t1_time,t2_time,age_group,age_group_rank,gender_rank,overall_rank,bib";

async function readData() {
  const db = createServerClient();
  // Use a stable order and fail the whole snapshot on a missing page.
  async function read<T extends {id: string}>(
    page: (start: number, end: number) => PromiseLike<{
      data: T[] | null; error: unknown; count: number | null;
    }>
  ) {
    const rows: T[] = [];
    const ids = new Set<string>();
    let count = 0;
    do {
      const { data, error, count: size } = await page(rows.length, rows.length + 999);
      if (error || !data || size === null || (!data.length && size > rows.length) ||
          (rows.length && size !== count)) throw Error("Incomplete race data");
      count = size;
      for (const row of data) {
        if (ids.has(row.id)) throw Error("Overlapping pages");
        ids.add(row.id);
        rows.push(row);
      }
    } while (rows.length < count);
    return rows;
  }

  const [athletes, events, results] = await Promise.all([
    read((start, end) => db.from("athletes").select(athleteFields, { count: "exact" })
      .eq("country_code", "VN").order("id").range(start, end)),
    read((start, end) => db.from("races").select(raceFields, { count: "exact" }).order("id").range(start, end)),
    read((start, end) => db.from("results").select(resultFields, { count: "exact" }).order("id").range(start, end)),
  ]);

  const races = Object.fromEntries(events.map(r => [r.id, {
    id: r.id, name: r.race_name, year: r.race_year, date: r.event_date,
    location: r.location, d: r.distance_type ?? "other", official: true,
    url: "https://besttriathlon.vn/race/" + r.id,
  }] as const));
  function result(h: typeof results[number]) {
    const seconds = Number(h.time_in_seconds) || null;
    const finished = h.status === "FINISHER" && !!seconds && seconds > 0;
    return {
      id: h.id, race: h.race_id, seconds, status: h.status || "—",
      valid: finished, cert: finished, original: true, swim: h.swim_time,
      bike: h.bike_time, run: h.run_time, t1: h.t1_time, t2: h.t2_time,
      ag: h.age_group, agRank: h.age_group_rank, genderRank: h.gender_rank,
      overallRank: h.overall_rank, bib: h.bib,
    };
  }
  const aliases = Object.fromEntries(athletes.filter(a => a.profile_merged_with)
    .map(a => [a.id, a.profile_merged_with]));
  const primary = athletes.filter(a => !a.profile_merged_with);
  const profiles = Object.fromEntries(primary.map(a => [a.id, {
    id: a.id, name: a.full_name, gender: a.gender, country: a.country_code,
    official: true, history: [] as ReturnType<typeof result>[], pb: {},
  }] as const));
  for (const row of results) {
    if (profiles[row.athlete_id] && races[row.race_id]) {
      profiles[row.athlete_id].history.push(result(row));
    }
  }
  for (const athlete of primary) {
    const a = profiles[athlete.id];
    a.history.sort((x: ReturnType<typeof result>, y: ReturnType<typeof result>) => String(races[y.race].date || races[y.race].year)
      .localeCompare(String(races[x.race].date || races[x.race].year)));
  }
  return { profiles, aliases, races, ranks: {}, stats: {}, audit: { rows: [] }, focus: primary[0]?.id };
}

// Store only the compressed public snapshot: the raw JSON exceeds the Next.js cache limit.
const snapshot = unstable_cache(async () => {
  const json = JSON.stringify(await readData()).replaceAll("<", "\\u003c");
  return gzipSync(json).toString("base64");
}, ["best-v172-live-v3"], { revalidate: 120 });

export async function getSiteData() {
  return gunzipSync(Buffer.from(await snapshot(), "base64")).toString("utf8");
}
