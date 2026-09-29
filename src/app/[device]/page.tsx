import { getSettings } from '@/lib/data/settings';

/** Placeholder home until B13: proves the cached, device-segmented, static render path. */
export default async function HomePage() {
  const settings = await getSettings();
  return (
    <main>
      <h1>{settings.name}</h1>
      {settings.description ? <p>{settings.description}</p> : null}
    </main>
  );
}
