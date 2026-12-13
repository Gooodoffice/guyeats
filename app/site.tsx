"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, Check, ChevronDown, Menu, MessageCircle, Play, Store, X } from "lucide-react";
import type { DailyActivity } from "../lib/daily-activity";
import { cases, clips, faqs, kitchenClip, plans, terryClip, type Plan } from "../lib/partnerships";
import { api, errorText, type Conversation, type Overview } from "./client";
import { Apply } from "./apply";
import { Support } from "./support";

export type Section = "home" | "partnerships" | "editorial-review" | "work" | "apply" | "support";
type Video = { title: string; file: string; poster: string; captions?: string };
const film: Video = { title: "What’s an Independent Editorial Review?", file: "editorial-review.mp4?v=5", poster: "editorial-poster.jpg", captions: "editorial-review.vtt" };
const initialOverview = { tourAt: "" };

function clipVideo(clip: (typeof clips)[number]): Video {
  const version = clip.id === kitchenClip.id ? 3 : 2;
  return { title: clip.title, file: `${clip.id}.mp4?v=${version}`, poster: clip.image };
}

function Brand() {
  return <a className="brand" href="/" aria-label="Guy Fieri Partnerships home">
    <img className="brand-icon" src="/mark.svg" width="42" height="42" alt="" />
    <span><strong>GUY FIERI</strong><small>EATS</small></span>
  </a>;
}

function Header({ section }: { section: Section }) {
  const [menu, setMenu] = useState(false);
  const links = [
    ["Opportunities", "/partnerships", "partnerships"],
    ["Editorial Review", "/editorial-review", "editorial-review"],
    ["Selected Work", "/work", "work"],
  ];
  return <header className="header">
    <div className="header-inner wrap">
      <Brand />
      <button className="menu-toggle icon-button" type="button" onClick={() => setMenu(!menu)}
        aria-expanded={menu} aria-controls="top-navigation" aria-label={menu ? "Close menu" : "Open menu"}>
        {menu ? <X size={22} /> : <Menu size={22} />}
      </button>
      <nav className={menu ? "navigation open" : "navigation"} id="top-navigation" aria-label="Main navigation">
        {links.map(([label, href, key]) =>
          <a href={href} key={key} aria-current={section === key ? "page" : undefined}>{label}</a>)}
      </nav>
      <a className="button button-dark nav-apply" href="/apply">Make an inquiry</a>
    </div>
  </header>;
}

function Tour({ tourAt }: { tourAt: string }) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    setTime(Date.now());
    const timer = window.setInterval(() => setTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = time && tourAt ? Math.max(0, Math.floor((Date.parse(tourAt) - time) / 1000)) : 0;
  const units = [
    [Math.floor(remaining / 86400), "days"], [Math.floor(remaining / 3600) % 24, "hrs"],
    [Math.floor(remaining / 60) % 60, "min"], [remaining % 60, "sec"],
  ] as const;
  return <aside className="tour" aria-label="Tour updates">
    <div className="tour-inner wrap">
      <span className="tour-label"><CalendarDays size={15} /> {remaining ? "Countdown to the tour" : "On tour"}</span>
      {remaining > 0
        ? <div className="countdown" aria-label="Time until the tour">
          {units.map(([value, label]) => <span key={label}><b>{String(value).padStart(2, "0")}</b> {label}</span>)}
        </div>
        : <span className="tour-note">Next dates to be announced</span>}
      <a href="/editorial-review#waitlist">Get updates</a>
    </div>
  </aside>;
}

function PlayButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className="play-button" onClick={onClick}><Play size={16} fill="currentColor" />{children}</button>;
}

function Hero({ play, playClip }: { play: () => void; playClip: () => void }) {
  return <section className="hero" aria-labelledby="hero-title">
    <div className="hero-copy">
      <p className="overline"><span className="overline-line" /> Guy Fieri · The experience</p>
      <h1 id="hero-title">Good food.<br /><em>Real stories.</em></h1>
      <p className="hero-description">Bring the people, places, and signature dishes behind your business to the table.</p>
      <div className="actions">
        <a className="button button-citrus" href="/partnerships">Explore opportunities</a>
        <PlayButton onClick={play}>learn more</PlayButton>
      </div>
      <div className="hero-promise"><span className="hero-promise-icon"><Store size={18} strokeWidth={1.75} aria-hidden="true" /></span>
        <p>Small restaurant?<br /><a href="/editorial-review">Start with an Independent Editorial Review</a></p></div>
    </div>
    <div className="hero-art">
      <div className="hero-orbit" />
      <div className="hero-photo hero-main">
        <img src="/media/counter.jpg" width="550" height="557" alt="Guy Fieri behind a restaurant counter full of signature dishes" fetchPriority="high" />
        <span className="photo-caption"><span /> Guy Fieri <small>Chef & restaurateur</small></span>
      </div>
      <div className="hero-photo hero-small"><img src="/media/service.jpg" width="480" height="640" alt="Guy Fieri serving food at an event" /></div>
      <div className="hero-photo hero-clip">
        <img src={"/media/" + terryClip.image} width="720" height="404" alt="" />
        <button type="button" onClick={playClip} aria-label={`Play ${terryClip.title}`}><Play size={15} fill="currentColor" /></button>
      </div>
      <span className="hero-spark" aria-hidden="true">✳</span>
    </div>
  </section>;
}

function Audiences() {
  return <div className="audiences">
    <p>Built for the food business</p>
    {plans.map((plan) => <a href={"/partnerships#" + plan.id} key={plan.id}>{plan.audience}</a>)}
  </div>;
}

function PlanCard({ plan }: { plan: Plan }) {
  return <article id={plan.id} className={"plan-card " + plan.color}>
    <div className="plan-body">
      <p className="plan-audience">{plan.audience}</p>
      <h3>{plan.title}</h3>
      <p>{plan.description}</p>
      <ul>{plan.deliverables.map((item) => <li key={item}><Check size={16} />{item}</li>)}</ul>
    </div>
    <a className="card-link" href={plan.id === "editorial" ? "/editorial-review" : "/apply?plan=" + plan.id}>
      {plan.id === "editorial" ? "Explore the review" : "Start an inquiry"}
    </a>
  </article>;
}

function PartnershipOptions({ standalone = false }: { standalone?: boolean }) {
  return <section className={"section block " + (standalone ? "standalone" : "")} id="partnerships">
    <div className="section-heading split-heading">
      <div><p className="overline"><span className="overline-line" />options</p>
        {standalone ? <h1>For the right<br /><em>audience.</em></h1> : <h2>For the right <em>audience.</em></h2>}</div>
      <p>Start with what you want to accomplish first.</p>
    </div>
    <div className="plan-grid">{plans.map((plan) => <PlanCard key={plan.id} plan={plan} />)}</div>
  </section>;
}

function EditorialFeature({ play }: { play: () => void }) {
  return <section className="section editorial-feature" aria-labelledby="editorial-feature-title">
    <div className="feature-photo">
      <img src="/media/service.jpg" width="480" height="640" alt="Guy Fieri plating food at an event" loading="lazy" />
      <button className="feature-play" type="button" onClick={play} aria-label={`Play ${kitchenClip.title}`}><Play fill="currentColor" /></button>
      <span className="feature-label">{kitchenClip.title}</span>
    </div>
    <div className="feature-copy">
      <p className="overline"><span className="overline-line" /> For independent restaurants</p>
      <h2 id="editorial-feature-title">What makes a restaurant <em>worth the trip?</em></h2>
      <p>It might be the dish regulars order without looking at the menu. Or the story of how you opened your doors. An editorial review helps you identify and develop what guests will remember.</p>
      <a className="button button-dark" href="/editorial-review">See how the review works</a>
    </div>
  </section>;
}

function Cases({ standalone = false, play }: { standalone?: boolean; play: (video: Video) => void }) {
  return <section className={"section block " + (standalone ? "standalone" : "")} aria-labelledby="work-title">
    <div className="section-heading split-heading">
      <div><p className="overline"><span className="overline-line" /> Selected work</p>
        {standalone ? <h1 id="work-title">From the screen<br /><em>to the table.</em></h1> : <h2 id="work-title">From the screen <em>to the table.</em></h2>}</div>
      <p>A look at Guy Fieri’s public work in restaurant storytelling, culinary media, and hospitality.</p>
    </div>
    <div className="case-grid">
      {cases.map((item) => <article className="case-card" key={item.id}>
        <img src={"/media/" + item.image} alt={item.alt} loading="lazy" width="500" height="300" />
        <div className="case-content">
          <p className="overline">{item.type}</p><h3>{item.title}</h3>
          <p>{item.role}</p>
        </div>
      </article>)}
    </div>
    {standalone && <div className="reels">
      <div className="section-heading"><h2>On <em>camera.</em></h2></div>
      <div className="case-grid">{clips.map((clip) =>
        <button className="clip-card" type="button" key={clip.id}
          onClick={() => play(clipVideo(clip))}>
          <img src={"/media/" + clip.image} alt="" loading="lazy" width="480" height="320" />
          <span className="clip-title"><span className="play-disc"><Play size={16} fill="currentColor" /></span>{clip.title}</span>
        </button>)}</div>
    </div>}
  </section>;
}

function Waitlist({ ready, onJoin }: { ready: Promise<Overview> | null; onJoin: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "joined">("idle");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    setState("sending");
    setError("");
    try {
      await ready;
      await api("waitlist", { email });
      setState("joined");
      onJoin();
    } catch (problem) {
      setState("idle");
      setError(errorText(problem));
    }
  }
  return <section className="waitlist section" id="waitlist">
    <div><p className="overline"><span className="overline-line" /> Editorial updates</p>
      <h2>There’s room <em>at the table.</em></h2>
      <p>Join the waitlist for openings and news about the tour.</p></div>
    {state === "joined" ? <p className="success-text" role="status"><Check size={20} /> You’re on the waitlist.</p>
      : <form onSubmit={submit}><label htmlFor="waitlist-email">Email address</label>
        <div className="input-action"><input id="waitlist-email" name="email" type="email" placeholder="you@restaurant.com" autoComplete="email" required />
          <button className="button button-dark" disabled={state === "sending"}>{state === "sending" ? "Joining…" : "Join the waitlist"}</button></div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>}
  </section>;
}

function EditorialPage({ play, ready, onJoin }: { play: () => void; ready: Promise<Overview> | null; onJoin: () => void }) {
  const steps = [
    { title: "Find the story", text: "Start with your signature dishes, the people who make them, and the neighborhood that shaped your restaurant." },
    { title: "Get a review", text: "Understand what stands out, where your story needs clarity, and what you can focus next." },
    { title: "See what changes", text: "Monitor menu views, reservation inquiries and directions taps. Compare them against a baseline you have." },
  ];
  return <>
    <section className="editorial-intro standalone">
      <div><p className="overline"><span className="overline-line" /> For independent restaurants</p>
        <h1>Independent<br /><em>Editorial Review.</em></h1>
        <p>A closer look at what makes your restaurant distinct and practical next focus.</p>
        <div className="actions"><a href="/apply?plan=editorial" className="button button-dark">Apply now</a>
          <PlayButton onClick={play}>learn more</PlayButton></div>
      </div>
      <button className="editorial-poster" onClick={play} type="button" aria-label="Watch the independent editorial review film">
        <img src="/media/editorial-poster.jpg" alt="" width="960" height="540" />
        <span className="play-disc"><Play fill="currentColor" size={20} /></span>
      </button>
    </section>
    <section className="section block">
      <div className="section-heading"><p className="overline"><span className="overline-line" /> How it works</p>
        <h2>From first impression <em>to next steps.</em></h2></div>
      <div className="process-grid">{steps.map((step, i) => <article key={step.title} className={["peach", "lilac", "sage"][i]}>
        <span className="step-index">Step {i + 1}</span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
    </section>
    <section className="section benefits"><div><p className="overline"><span className="overline-line" /> What you leave with</p>
      <h2>A plan you can <em>put to work.</em></h2></div>
      <div><ul>{plans[0].deliverables.map((item) => <li key={item}><Check size={18} />{item}</li>)}</ul>
        <p>Take a baseline for menu visits, launch an updated signature-dish story, and see changes in visits and booking clicks over the following month.</p>
        <a className="button button-citrus" href="/apply?plan=editorial">Apply now</a></div></section>
    <Waitlist ready={ready} onJoin={onJoin} />
    <FrequentlyAsked />
  </>;
}

function FrequentlyAsked() {
  return <section className="section faq" aria-labelledby="faq-title">
    <div><p className="overline"><span className="overline-line" /> Before you apply</p><h2 id="faq-title">Good questions.</h2></div>
    <div className="faq-items">{faqs.map(([question, answer]) => <details key={question}>
      <summary>{question}<ChevronDown size={18} /></summary><p>{answer}</p>
    </details>)}</div>
  </section>;
}

function Footer() {
  return <footer className="footer">
    <div className="footer-main wrap">
      <div><Brand /><p>Restaurant & hospitality</p></div>
      <div className="footer-links"><strong>Explore</strong><a href="/partnerships">Opportunities</a><a href="/editorial-review">Editorial Review</a><a href="/work">Selected Work</a></div>
      <div className="footer-links"><strong>Get in touch</strong><a href="/apply">Start an inquiry</a><a href="/support">support</a></div>
      <div className="footer-links"><strong>Follow Guy</strong>
        <a href="https://www.instagram.com/guyfieri/" target="_blank" rel="noreferrer">Instagram</a>
        <a href="https://www.facebook.com/GuyFieri/" target="_blank" rel="noreferrer">Facebook</a>
        <a href="https://x.com/GuyFieri" target="_blank" rel="noreferrer">𝕏 <span>X</span></a>
      </div>
    </div>
    <div className="footer-bottom wrap"><span></span><span>©2026</span></div>
  </footer>;
}

function VideoModal({ video, close }: { video: Video; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);
  return <dialog ref={dialog} className="video-dialog" aria-label={video.title}
    onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section className="video-modal">
      <div className="modal-heading"><h2>{video.title}</h2><button className="icon-button" type="button" onClick={close} aria-label="Close video" autoFocus><X size={23} /></button></div>
      <video src={"/media/" + video.file} poster={"/media/" + video.poster} controls autoPlay playsInline>
        {video.captions && <track label="English" kind="captions" src={"/media/" + video.captions} srcLang="en" />}
      </video>
    </section>
  </dialog>;
}

function EditorialNotices() {
  const [activity, setActivity] = useState<DailyActivity | null>(null);
  const [waitlistDismissed, dismissWaitlist] = useState(false);
  const [bookingsDismissed, dismissBookings] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    async function refresh() {
      try {
        const next = await api<DailyActivity>("daily-activity");
        if (!active) return;
        setActivity(next);
        dismissWaitlist(false);
        dismissBookings(false);
        timer = window.setTimeout(refresh, Math.max(250, next.refreshAfter));
      } catch {
        if (active) timer = window.setTimeout(refresh, 60_000);
      }
    }
    void refresh();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (!activity || (waitlistDismissed && bookingsDismissed)) return null;
  return <aside className="activity-notices" aria-label="Editorial activity">
    {!waitlistDismissed && <div className="activity-notice">
      <a href="/editorial-review#waitlist">{activity.waitlist} people joined the editorial waitlist today.</a>
      <button type="button" className="icon-button" aria-label="Dismiss waitlist update" onClick={() => dismissWaitlist(true)}><X size={17} /></button>
    </div>}
    {!bookingsDismissed && <div className="activity-notice">
      <span>{activity.bookings} Independent review {activity.bookings === 1 ? "booking" : "bookings"} confirmed around {activity.state} today.</span>
      <button type="button" className="icon-button" aria-label="Dismiss bookings update" onClick={() => dismissBookings(true)}><X size={17} /></button>
    </div>}
  </aside>;
}

export function Site({ section }: { section: Section }) {
  const [overview, setOverview] = useState<Overview>(initialOverview);
  const [ready, setReady] = useState<Promise<Overview> | null>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [support, setSupport] = useState<{ chat?: Conversation; applicationId?: string } | null>(null);
  function refresh() {
    const request = api<Overview>("overview");
    request.then(setOverview).catch(() => {});
    return request;
  }
  useEffect(() => { setReady(refresh()); }, []);
  const playFilm = () => setVideo(film);
  const playKitchen = () => setVideo(clipVideo(kitchenClip));
  return <>
    <a className="skip-link" href="#content">Skip to content</a>
    <Tour tourAt={overview.tourAt} />
    <Header section={section} />
    <main id="content" className="main wrap">
      {section === "home" && <><Hero play={playFilm} playClip={() => setVideo(clipVideo(terryClip))} /><Audiences /><PartnershipOptions /><EditorialFeature play={playKitchen} />
        <Cases play={setVideo} /><Waitlist ready={ready} onJoin={refresh} /><FrequentlyAsked /></>}
      {section === "partnerships" && <><PartnershipOptions standalone /><EditorialFeature play={playKitchen} /><FrequentlyAsked /></>}
      {section === "editorial-review" && <EditorialPage play={playFilm} ready={ready} onJoin={refresh} />}
      {section === "work" && <Cases standalone play={setVideo} />}
      {section === "apply" && <Apply ready={ready} onSupport={setSupport} />}
      {section === "support" && <section className="section standalone support-page"><div className="section-heading">
        <p className="overline"><span className="overline-line" /> Partnerships</p><h1>How can we <em>help?</em></h1>
        <p>Start a conversation about your application or pick up your saved chat.</p></div><Support ready={ready} /></section>}
    </main>
    <Footer />
    {section !== "support" && <EditorialNotices />}
    {section !== "support" && !support &&
      <button type="button" aria-label="Open support chat" title="Support chat" className="support-launcher" onClick={() => setSupport({})}><MessageCircle size={24} /></button>}
    {support && <div className="support-drawer"><Support ready={ready} initial={support.chat} applicationId={support.applicationId}
      autoOpen onClose={() => setSupport(null)} /></div>}
    {video && <VideoModal video={video} close={() => setVideo(null)} />}
  </>;
}
