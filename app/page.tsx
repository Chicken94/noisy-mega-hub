import Countdown from "./components/Countdown";
import Spiral from "./components/Spiral";
import { getSpiralClips } from "../lib/spiralClips";

// Re-read the clips sheet at most every 5 minutes.
export const revalidate = 300;

export default async function Home() {
  const clips = await getSpiralClips();
  return (
    <div className="home2">
      <Spiral clips={clips} />

      <section className="launch" aria-labelledby="launch-title">
        <div className="stack">
          <h2 className="title" id="launch-title">
            <span className="wide">New site</span>
            <span className="narrow">coming soon</span>
          </h2>
          <p className="launch-sub">Until then, here&apos;s a taste of the work.</p>
          <div className="match">
            <span className="ghost" aria-hidden="true">New site</span>
            <Countdown />
          </div>
          <div className="launch-links">
            <a className="main" href="mailto:Hello@noisystudio.com.au">Hello@noisystudio.com.au</a>
            <a href="https://www.instagram.com/noisycreativestudio" target="_blank" rel="noopener">Instagram</a>
          </div>
        </div>
      </section>
    </div>
  );
}
