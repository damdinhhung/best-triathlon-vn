import directoryMerges from "./directory-merges.json";
import supplement from "./approved-short.json";
import hiddenIds from "@/lib/athlete-directory-hidden.json";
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

  // Reuse only the five reviewed distance corrections, not the preview's DB snapshot.
  const classes = new Map(Object.entries(supplement.classifications));
  const excluded = new Set(supplement.excluded);
  const races = Object.fromEntries(events.map(r => [r.id, {
    id: r.id, name: r.race_name, year: r.race_year, date: r.event_date,
    location: r.location, d: classes.get(r.id) ?? r.distance_type ?? "other", official: true,
    url: "https://besttriathlon.vn/race/" + r.id,
  }] as const));
  for (const event of supplement.events) {
    if (!races[event.id]) races[event.id] = { ...event, official: false, url: null };
  }
  function result(h: typeof results[number]) {
    const seconds = Number(h.time_in_seconds) || null;
    const finished = h.status === "FINISHER" && !!seconds && seconds > 0;
    return {
      id: h.id, race: h.race_id, seconds, status: h.status || "—",
      valid: finished && !excluded.has(h.id), cert: finished && !excluded.has(h.id), original: true, swim: h.swim_time,
      bike: h.bike_time, run: h.run_time, t1: h.t1_time, t2: h.t2_time,
      ag: h.age_group, agRank: h.age_group_rank, genderRank: h.gender_rank,
      overallRank: h.overall_rank, bib: h.bib,
    };
  }
  const aliases = Object.fromEntries(athletes.filter(a => a.profile_merged_with)
    .map(a => [a.id, a.profile_merged_with]));
  const hidden = new Set(hiddenIds);
  // Directory review applies before calculating PBs, ranks and five-continent honors.
  const primary = athletes.filter(a => !a.profile_merged_with && !hidden.has(a.id) &&
    a.full_name?.trim() && !/^athlete\s+unknown$/i.test(a.full_name.trim()));
  const profiles = Object.fromEntries(primary.map(a => [a.id, {
    id: a.id, name: a.full_name, gender: a.gender, country: a.country_code,
    official: true, history: [] as ReturnType<typeof result>[], pb: {},
  }] as const));
  // Local source profiles stay separate unless the approved release maps the result to an existing ID.
  for (const a of supplement.athletes) {
    if (!hidden.has(a.id) && !profiles[a.id] && a.country === "VN") {
      profiles[a.id] = { ...a, official: false, history: [], pb: {} };
    }
  }
  for (const row of results) {
    if (profiles[row.athlete_id] && races[row.race_id]) {
      profiles[row.athlete_id].history.push(result(row));
    }
  }
  for (const { athlete, ...entry } of supplement.histories) {
    const a = profiles[aliases[athlete] ?? athlete];
    if (!a || !races[entry.race]) continue;
    if (a.history.some((h: ReturnType<typeof result>) => h.id === entry.id || h.race === entry.race)) continue;
    a.history.push(entry);
  }
  // Resolve linked decisions once per group, without changing the underlying race records.
  // If the live source changes, leave the entire group intact for review.
  const targets = new Map<string, string>();
  for (const plan of directoryMerges) {
    const target = plan.target;
    // Supabase may already resolve some members while local race IDs still need merging.
    const sources = plan.sources.filter(id => aliases[id] !== target);
    if (!sources.length) continue;
    const base = profiles[target];
    if (!base || sources.some(id => !profiles[id] || profiles[id].gender !== base.gender)) continue;
    const people = [base, ...sources.map(id => profiles[id])];
    const raceKeys = new Set<string>();
    const resultIds = new Set<string>();
    let conflict = false;
    for (const person of people) {
      for (const h of person.history) {
        const race = races[h.race];
        const key = race.date ? race.date + ":" + race.d : h.race;
        if (raceKeys.has(key) || resultIds.has(h.id)) conflict = true;
        raceKeys.add(key);
        resultIds.add(h.id);
      }
    }
    if (conflict) continue;
    for (const source of sources) {
      base.history.push(...profiles[source].history);
      targets.set(source, target);
      delete profiles[source];
    }
  }
  // A previous alias may itself point at a profile merged in this review.
  for (const [id, target] of Object.entries(aliases)) {
    if (typeof target === "string" && targets.has(target)) aliases[id] = targets.get(target);
  }
  for (const [source, target] of targets) aliases[source] = target;
  for (const id of Object.keys(profiles)) {
    const a = profiles[id];
    a.history.sort((x: ReturnType<typeof result>, y: ReturnType<typeof result>) => String(races[y.race].date || races[y.race].year)
      .localeCompare(String(races[x.race].date || races[x.race].year)));
  }
  return { profiles, aliases, races, regions: supplement.regions, ranks: {}, stats: {}, audit: { rows: [] }, focus: Object.keys(profiles)[0] };
}

// Store only the compressed public snapshot: the raw JSON exceeds the Next.js cache limit.
const snapshot = unstable_cache(async () => {
  const json = JSON.stringify(await readData()).replaceAll("<", "\\u003c");
  return gzipSync(json).toString("base64");
}, ["best-v172-directory-merge-v3", JSON.stringify(directoryMerges)], { revalidate: 120 });

export async function getSiteData() {
  return gunzipSync(Buffer.from(await snapshot(), "base64")).toString("utf8");
}
