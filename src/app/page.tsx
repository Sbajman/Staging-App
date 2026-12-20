import Link from "next/link";
import { CompareSlider } from "@/components/landing/CompareSlider";
import "./landing.css";

// Sample photos from the test listings in this Cloudinary account.
const S = {
  hero: "ai-staging-test/bancroft-lofts-staged-flux",
  empty: "roomlight/houses/1/originals/rtvfwbkybnhmlrzkaupq",
  scandi: "roomlight/houses/1/staged/4-1",
  luxury: "roomlight/houses/1/staged/4-2",
  cluttered: "roomlight/houses/1/originals/s7pflsc9xwn6hndlubzy",
  cleaned: "roomlight/houses/1/cleanups/m4ymtgu5x5gpg7ti3cb7",
  day: "roomlight/houses/1/originals/eaq9ozhny3lqpoftpd4n",
  dusk: "roomlight/houses/1/twilight/5-1",
};
const VIDEO = "https://res.cloudinary.com/c5zhx0ic/video/upload/q_auto/ai-staging-test/videos/listing-video-test.mp4";
const POSTER = "https://res.cloudinary.com/c5zhx0ic/video/upload/so_0,w_540,c_limit/f_jpg/ai-staging-test/videos/listing-video-test.jpg";

// The samples live in this Cloudinary account, so the page can build without credentials.
const CLD = "https://res.cloudinary.com/c5zhx0ic";

function imageUrl(publicId: string, w: number) {
  return `${CLD}/image/upload/c_limit,w_${w}/f_auto/q_auto/${publicId}`;
}

/** Same crop for a matched pair, so before and after line up. */
function pair(publicId: string, w: number) {
  return `${CLD}/image/upload/c_fill,ar_3:2,w_${w}/f_auto/q_auto/${publicId}`;
}

function srcSet(publicId: string) {
  return [640, 1024, 1600, 2200].map((w) => `${imageUrl(publicId, w)} ${w}w`).join(", ");
}

export default function LandingPage() {
  return (
    <main className="lp">
      <section className="ts-feature lp-open">
        <nav className="menu" aria-label="Main">
          <Link href="/" rel="home">Roomlight</Link>
          <a href="#how">How it works</a>
          <Link href="/houses" data-ts-keep>Open the app</Link>
        </nav>
        <h1 className="title">Empty rooms, furnished in about a minute</h1>
        <p className="context">
          Upload your listing photos. Roomlight stages empty rooms, removes clutter, turns daytime
          exteriors into dusk and makes a vertical video for social.
        </p>
        <div className="action">
          <Link className="ts-button" href="/houses"><span>Start a listing</span></Link>
        </div>
        <div className="work">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl(S.hero, 1600)}
            srcSet={srcSet(S.hero)}
            sizes="(max-width: 760px) 100vw, 63vw"
            alt="Open-plan living room and kitchen, staged with a grey sofa, oak coffee table and wall art"
            fetchPriority="high"
          />
        </div>
      </section>

      <section className="lp-band lp-try" aria-labelledby="try-title">
        <div className="lp-try-text">
          <h2 id="try-title" className="lp-h2">Same room, same camera. Only the furniture is new.</h2>
          <p>
            Drag across the photo. Walls, windows, floors and the kitchen stay exactly as photographed,
            so the staged shot still matches the home buyers will walk into.
          </p>
        </div>
        <CompareSlider
          before={pair(S.empty, 1600)}
          after={pair(S.hero, 1600)}
          alt="Open-plan living room and kitchen"
          width={3}
          height={2}
        />
      </section>

      <section className="lp-band lp-tools" aria-labelledby="tools-title">
        <h2 id="tools-title" className="lp-h2 lp-tools-title">Everything a listing needs before it goes live</h2>

        <article className="lp-tool">
          <div className="lp-tool-media lp-duo">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pair(S.scandi, 900)} alt="Living room staged in a Scandinavian style" loading="lazy" />
              <figcaption>Scandinavian</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pair(S.luxury, 900)} alt="The same living room staged in a luxury style" loading="lazy" />
              <figcaption>Luxury</figcaption>
            </figure>
          </div>
          <div className="lp-tool-text">
            <h3>Stage any empty room</h3>
            <p>Pick the room and one of seven styles, from Scandinavian to luxury. Not right? Try another version of the same room.</p>
          </div>
        </article>

        <article className="lp-tool flip">
          <div className="lp-tool-media lp-duo">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pair(S.cluttered, 900)} alt="Living room with a TV on a stand" loading="lazy" />
              <figcaption>Before</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pair(S.cleaned, 900)} alt="The same living room with the TV and stand removed" loading="lazy" />
              <figcaption>TV removed</figcaption>
            </figure>
          </div>
          <div className="lp-tool-text">
            <h3>Remove what doesn&apos;t belong</h3>
            <p>Type what to take out, like the TV, bar stools or boxes. The floor and wall behind it are filled in to match the room.</p>
          </div>
        </article>

        <article className="lp-tool">
          <div className="lp-tool-media lp-duo">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pair(S.day, 900)} alt="Two-storey house in daylight" loading="lazy" />
              <figcaption>Daytime</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pair(S.dusk, 900)} alt="The same house at dusk with the windows and porch lights on" loading="lazy" />
              <figcaption>Dusk</figcaption>
            </figure>
          </div>
          <div className="lp-tool-text">
            <h3>Turn day into dusk</h3>
            <p>Golden hour, dusk or night, with the windows glowing and the porch lights on. No second shoot at sunset.</p>
          </div>
        </article>

        <article className="lp-tool flip lp-tool-video">
          <div className="lp-tool-media">
            <video className="lp-phone" src={VIDEO} poster={POSTER} autoPlay muted loop playsInline aria-label="Sample listing video: the house at dusk, then the staged living room" />
          </div>
          <div className="lp-tool-text">
            <h3>Post a vertical video</h3>
            <p>Pick the photos and their order. Roomlight adds slow pans and fades and hands you a 9:16 MP4 for Reels, TikTok and Shorts.</p>
          </div>
        </article>
      </section>

      <section id="how" className="lp-band lp-how" aria-labelledby="how-title">
        <h2 id="how-title" className="lp-h2">How it works</h2>
        <ol>
          <li><span><strong>Add the house.</strong> Give it a name and drop in the listing photos.</span></li>
          <li><span><strong>Sort the photos.</strong> Mark each one inside or outside and pick the room.</span></li>
          <li><span><strong>Open a photo and pick a tool.</strong> Results land next to the original, ready to compare.</span></li>
          <li><span><strong>Keep the best.</strong> Add it to the house, download it, or put it in a video.</span></li>
        </ol>
      </section>

      <section className="lp-band lp-close" aria-labelledby="close-title">
        <h2 id="close-title" className="lp-close-title">Bring your next listing</h2>
        <div className="lp-close-action">
          <Link className="ts-button" href="/houses"><span>Start a listing</span></Link>
          <p>Photos and videos are stored in your Cloudinary account.</p>
        </div>
      </section>

      <footer className="lp-foot">
        <span>Roomlight</span>
        <span>Photos on this page are samples made with Roomlight.</span>
      </footer>
    </main>
  );
}
