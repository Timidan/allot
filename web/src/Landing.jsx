import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ByteTiles from "./ByteTiles.jsx";
import Countdown from "./Countdown.jsx";
import SeaShader from "./SeaShader.jsx";
import Shatter, { SHARES } from "./Shatter.jsx";
import TryAuction from "./TryAuction.jsx";
import { rangesOf, readBook, readSale, readWindow } from "./lib/chain.js";
import { SALE_CONTRACT, lastSale, money, openSale, painting, readListings, short } from "./sale.js";
import { ThemeSwitch } from "./theme.jsx";

// A share split four ways, one taken: the mark.
export const Mark = () => (
  <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16">
    <rect fill="currentColor" height="7" width="7" x="0.5" y="0.5" />
    <rect fill="none" height="6" stroke="currentColor" width="6" x="9" y="1" />
    <rect fill="none" height="6" stroke="currentColor" width="6" x="1" y="9" />
    <rect fill="none" height="6" stroke="currentColor" width="6" x="9" y="9" />
  </svg>
);

// Links are underlined, not just coloured; buttons give a small press; photos get a hairline edge in both themes.
const link = "text-accent underline underline-offset-4 hover:decoration-2";
const press = "transition-[background-color,color,scale] duration-150 motion-safe:active:scale-[0.96]";
const tap = "pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"; // a 44px target for fingers
const outlined = "outline-1 -outline-offset-1 outline-black/10 [[data-theme=dark]_&]:outline-white/10";
const H2 = ({ children }) => <h2 className="max-w-[24ch] text-balance text-[30px] leading-tight tracking-[-0.03em] lg:text-[40px]">{children}</h2>;
const Sub = ({ children }) => <p className="mt-4 max-w-[40ch] text-pretty text-[17px] leading-normal text-muted-foreground">{children}</p>;
// Every section and the footer share one grid: heading on the left (5 of 12 columns), the working part on the right.
const Grid = ({ children }) => <div className="max-w-[1344px] lg:grid lg:grid-cols-12 lg:gap-x-12">{children}</div>;
// `pin` keeps the heading column in view while a long working part scrolls past it.
const Section = ({ id, title, sub, pin, children }) => (
  <section className="overflow-x-clip border-t border-foreground/10 px-6 py-20 md:px-12 md:py-28" id={id}>
    <Grid>
      <div className="lg:col-span-5"><div className={pin ? "lg:sticky lg:top-[max(6rem,14svh)]" : ""}><H2>{title}</H2>{sub}</div></div>
      <div className="mt-10 lg:col-span-7 lg:mt-0">{children}</div>
    </Grid>
  </section>
);
// How an agent host gets Allot's tools: the checkout, then the host's own command to add the server in web/mcp.mjs.
// Each line was run from a fresh clone. "$PWD" is the shell's, so nothing in the text needs editing before it is pasted.
const CLONE = "git clone https://github.com/Timidan/allot && cd allot/web && npm install";
const HOSTS = [
  ["Claude Code", "claude-code", 'claude mcp add --scope user allot -- node "$PWD/mcp.mjs"'],
  ["Codex", "codex", 'codex mcp add allot -- node "$PWD/mcp.mjs"'],
  ["Gemini CLI", "gemini", 'gemini mcp add --scope user allot node "$PWD/mcp.mjs"'],
];
function Connect() {
  const [at, setAt] = useState(0);
  const [copied, setCopied] = useState(false);
  const tabs = useRef([]);
  const lines = [CLONE, HOSTS[at][2]];
  const copy = () => navigator.clipboard?.writeText(lines.join("\n")).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {});
  const pick = (i) => {
    const next = (i + HOSTS.length) % HOSTS.length;
    setAt(next);
    setCopied(false);
    tabs.current[next]?.focus();
  };
  return (
    <div className="mb-12">
      <div aria-label="Agent host" className="flex gap-x-4 border-b border-foreground/15 sm:gap-x-6" role="tablist">
        {HOSTS.map(([name, icon], i) => (
          <button
            aria-controls="connect-panel"
            aria-label={name}
            aria-selected={i === at}
            className={`-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 text-[15px] sm:text-[17px] ${i === at ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            id={`connect-tab-${i}`}
            key={name}
            onClick={() => pick(i)}
            onKeyDown={(event) => { if (event.key === "ArrowRight") pick(i + 1); if (event.key === "ArrowLeft") pick(i - 1); }}
            ref={(el) => { tabs.current[i] = el; }}
            role="tab"
            tabIndex={i === at ? 0 : -1}
            type="button"
          >
            {/* The host's mark, cut from the text colour so it follows the tab's state and the theme. */}
            <span aria-hidden="true" className="size-4 flex-none bg-current" style={{ mask: `url(/clients/${icon}.svg) center / contain no-repeat`, WebkitMask: `url(/clients/${icon}.svg) center / contain no-repeat` }} />
            {/* On the narrowest phones the three names don't fit beside their marks, so each keeps its first word. */}
            <span>{name.split(" ")[0]}{name.includes(" ") ? <span className="max-[399px]:hidden">{name.slice(name.indexOf(" "))}</span> : null}</span>
          </button>
        ))}
      </div>
      <div aria-labelledby={`connect-tab-${at}`} className="flex flex-col gap-x-6 gap-y-1 pt-4 sm:flex-row sm:items-start" id="connect-panel" role="tabpanel">
        <div className="min-w-0 flex-1 space-y-3">
          {lines.map((line) => <code className="block font-mono text-[14px] leading-relaxed [overflow-wrap:anywhere] sm:text-[15px]" key={line}>{line}</code>)}
        </div>
        <button className={`self-start ${link} ${tap}`} onClick={copy} type="button">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
// Chain reads take a few seconds, so an empty section says what it is waiting for.
const Waiting = ({ down, className = "" }) => (
  <p className={`h-64 text-[17px] text-muted-foreground ${className}`}>{down ? "QoreChain testnet didn't answer. Reload the page to try again." : "Reading QoreChain testnet…"}</p>
);
const Switch = ({ options, value, onChange, label }) => (
  <div aria-label={label} className="inline-flex border border-foreground/40" role="group">
    {options.map(([v, text]) => (
      <button aria-pressed={value === v} className={`h-11 px-4 text-[15px] transition-colors duration-150 ${value === v ? "bg-foreground text-background" : "hover:bg-foreground/10"}`} key={v} onClick={() => onChange(v)} type="button">
        {text}
      </button>
    ))}
  </div>
);

// One sealed bid, shown two ways. After Q-Day the usual seal falls open and the bid can be read; QoreChain's stays shut.
const SealedPanel = ({ title, bytes, text, open, state }) => (
  <div>
    <p className="mb-4 text-[16px] lg:text-[18px]">{title}</p>
    <ByteTiles bytes={bytes} label={open ? `Open: ${text}` : "A sealed bid"} maxCols={90} pose={open} text={text} tile={4} />
    <p aria-live="polite" className={`mt-4 text-[16px] lg:text-[18px] ${open ? "text-destructive" : "text-accent"}`}><span className="sr-only">{title}: </span>{state}</p>
  </div>
);

// ponytail: the usual-seal panel is drawn for comparison (it reuses the real envelope's tiles); the rail says so.
function QDay({ book }) {
  const [after, setAfter] = useState(false);
  const bid = book?.[0];
  if (!bid) return <div className="h-64" />;
  const text = `${bid.shares} × ${bid.price} fUSD`;
  return (
    <>
      <Switch label="When" onChange={(v) => setAfter(v === "after")} options={[["today", "Today"], ["after", "After Q-Day"]]} value={after ? "after" : "today"} />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:gap-12">
        <SealedPanel bytes={bid.envelope} open={after} state={after ? "Open" : "Sealed"} text={text} title="Usual seal" />
        <SealedPanel bytes={bid.envelope} open={false} state={after ? "Still sealed" : "Sealed"} text={text} title="QoreChain seal" />
      </div>
    </>
  );
}

const PassRow = ({ what, how, tx }) => (
  <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-foreground/15 py-3 text-[17px]">
    <span className="sm:w-48">{what}</span>
    <span className="order-last w-full text-muted-foreground sm:order-none sm:w-auto sm:flex-1">{how}</span>
    {tx ? <a aria-label={`Transaction: ${what} on QoreChain testnet`} className={`${link} ${tap}`} href={`/tx/${tx}`}>Transaction</a> : null}
  </li>
);

// The rule as a switch (no chain data needed), then a real pass and the bids it let through, each a link.
function Pass({ sealed, book, down }) {
  const [when, setWhen] = useState("open");
  const [w, setW] = useState(); // undefined until read, null if no pass was found, false if the read failed
  const bid = sealed?.[0];
  useEffect(() => {
    if (bid) readWindow(bid.bidder, bid.block).then(setW, () => setW(false));
  }, [bid]);
  const end = w && w.from + w.blocks;
  const bids = !w ? [] : [...(book ?? []).map((b) => ({ ...b, sale: "last sale" })), ...sealed.map((b) => ({ ...b, sale: "current sale" }))]
    .filter((b) => b.bidder === bid.bidder && b.block >= w.from && b.block < end)
    .sort((a, b) => a.block - b.block);
  const state = { before: "Refused: no pass yet", open: "Goes through: the pass is open", after: "Refused: the pass has ended" }[when];
  return (
    <>
      <Switch label="When the bid is sent" onChange={setWhen} options={[["before", "Before"], ["open", "Pass open"], ["after", "After"]]} value={when} />
      <p aria-live="polite" className={`mt-6 text-[24px] ${when === "open" ? "text-accent" : "text-destructive"}`}>{state}</p>
      {w ? (
        <ol className="mt-10 border-t border-foreground/15">
          <PassRow how="post-quantum signature, ML&#8209;DSA&#8209;87" tx={w.tx} what="Pass opened" />
          {bids.map((b) => <PassRow how="ordinary signature, accepted" key={b.tx} tx={b.tx} what={`Bid, ${b.sale}`} />)}
          <PassRow how={`after about ${Math.round((w.blocks * 1.43) / 60)} min or ${w.maxTxs} transactions`} what="Pass ends" />
          <PassRow how={w.targets.length === 2 ? "the sale and fUSD only" : `${w.targets.length} contracts only`} what="Works for" />
        </ol>
      ) : sealed?.length === 0 || w === null ? null : (
        <Waiting className="mt-10" down={down || w === false} />
      )}
    </>
  );
}

// One sale, start to end. The scroll plays the first two steps; the visitor plays the rest in the practice sale.
const STEPS = ["The lot is broken into shares", "The shares go on sale", "Each bidder enters a secret amount", "No other bidder can read a bid before the close, not even with a quantum computer", "At the close, every bid opens"];
function How({ last, book, bidHref, down }) {
  const [beat, setBeat] = useState(1); // from the scroll: 1, 2, then 3 once it has played the break through
  const [phase, setPhase] = useState("pick");
  const [lead, setLead] = useState("scroll"); // whichever moved last, the scroll or the practice sale, marks the step
  const onBeat = useCallback((b) => { setBeat(b); setLead("scroll"); }, []);
  const onPhase = useCallback((p) => { setPhase(p); if (p !== "pick") setLead("sale"); }, []);
  const stage = phase === "pick" || phase === "sealing" ? 3 : phase === "sealed" ? 4 : 5;
  const now = lead === "scroll" && beat < 3 ? beat : stage;
  return (
    <Section
      id="how"
      pin
      sub={
        <>
          <Sub>Ana, Ben, Chi and Dee have already bid. Your turn.</Sub>
          <ol className="mt-8 max-w-[40ch] list-decimal space-y-3 pl-7 text-[17px] leading-snug text-muted-foreground">
            {STEPS.map((step, i) => (
              <li aria-current={now === i + 1 ? "step" : undefined} className={`transition-colors duration-300 ${now === i + 1 ? "text-foreground" : ""}`} key={step}>{step}</li>
            ))}
          </ol>
        </>
      }
      title="How a secret&#8209;bid sale works"
    >
      {/* On a phone the list has scrolled away by now, so the step being played is named above the picture, far enough
          above it (a share of its width) that the pieces flying up do not cover the words. */}
      <Shatter caption={<p aria-hidden="true" className="mb-[16cqw] text-[17px] leading-snug lg:hidden">{STEPS[Math.min(beat, 2) - 1]}</p>} onBeat={onBeat}>
        <p className="mt-4 text-[17px]">{SHARES} shares{last ? `, from ${money(last.reserve)} a share` : ""}.</p>
      </Shatter>
      <div className="mt-12">{last && book ? <TryAuction bidHref={bidHref} book={book} last={last} onPhase={onPhase} /> : <Waiting down={down} />}</div>
    </Section>
  );
}

const Facts = ({ open, className = "" }) => {
  const ended = open && (open.settled || Date.now() >= open.closeAt); // as on the sale page: an ended sale shows its price
  return (
    <dl className={`space-y-1 ${className}`}>
      <div className="flex justify-between gap-6"><dt>Shares on sale</dt><dd>{open?.supply ?? "–"}</dd></div>
      <div className="flex justify-between gap-6"><dt>Sealed bids</dt><dd>{open?.bids ?? "–"}</dd></div>
      <div className="flex justify-between gap-6"><dt>{ended ? "Price" : "Ends in"}</dt><dd>{!open ? "–" : ended ? (open.settled && open.sold ? money(open.clearing) : "–") : <Countdown to={open.closeAt} />}</dd></div>
    </dl>
  );
};

export default function Landing() {
  const [open, setOpen] = useState(null);
  const [sealed, setSealed] = useState(null);
  const [last, setLast] = useState(null);
  const [book, setBook] = useState(null);
  const [down, setDown] = useState(false); // a chain read failed
  const [listed, setListed] = useState([]);
  const nav = useRef(null);
  const words = useRef(null);
  const card = useRef(null);
  const calm = useMemo(() => [nav, words, card], []);
  useEffect(() => {
    const fail = () => setDown(true);
    readListings().then(setListed);
    readSale(SALE_CONTRACT, openSale.saleId).then(setOpen, fail);
    rangesOf(openSale).then((r) => readBook(SALE_CONTRACT, openSale.saleId, r)).then(setSealed, fail);
    readSale(SALE_CONTRACT, lastSale.saleId).then(setLast, fail);
    readBook(SALE_CONTRACT, lastSale.saleId, lastSale.ranges).then(setBook, fail);
  }, []);
  const sampleOpen = open && !open.settled && open.closeAt > Date.now();
  const liveLots = listed.filter((lot) => !lot.done && lot.closeAt > Date.now());
  const live = liveLots.find((lot) => lot.backupSaleId !== undefined) ?? liveLots[0];
  const withFile = liveLots.find((entry) => entry.lot.winners) ?? live; // the agents' sample command names a lot with a winners' file when one is open
  const bidHref = sampleOpen ? `/sales/${openSale.saleId}` : live ? `/sales/${live.saleId}` : "/sales";
  const bidLabel = sampleOpen ? "Place a bid" : "See an open lot";

  return (
    <div className="relative min-h-dvh bg-background font-mono text-foreground">
      {/* The header sits over the sea but outside <main>, so it stays the page's banner. */}
      {/* On a phone the links take a second row under the logo. */}
      <header className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-x-10 whitespace-nowrap px-6 pt-4 md:h-22 md:flex-nowrap md:px-12 md:pt-0" ref={nav}>
        <a className="flex min-h-11 items-center gap-2 font-sans text-lg font-semibold" href="/"><Mark />Allot</a>
        <nav className="order-last flex w-full gap-5 text-[14px] text-foreground/80 md:order-none md:w-auto md:gap-7">
          {[["#how", "How it works"], ["#why", "Why QoreChain"], ["/sales", "Sales"], ["/sell", "Sell"], ["/my-bid", "My bid"]].map(([href, text]) => (
            <a className={`${href === "#why" ? "hidden sm:inline-flex" : "inline-flex"} min-h-11 items-center hover:text-foreground`} href={href} key={href}>{text}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-5 text-[14px]">
          <ThemeSwitch className="min-h-11 px-1 py-2 text-foreground/80 hover:text-foreground" />
          <a className={`hidden min-h-11 items-center border border-foreground/70 bg-background px-4 py-2 hover:bg-foreground hover:text-background lg:inline-flex ${press}`} href="/sales">See the sales</a>
        </div>
      </header>

      <main>
      <section className="relative isolate flex min-h-dvh flex-col overflow-hidden pt-28 md:pt-22">
        <SeaShader calm={calm} />
        <div className="flex flex-1 flex-col gap-12 px-6 pb-10 md:justify-end md:px-12 md:pb-16">
          {/* On a phone the words sit at the foot of the first screen, so the sea shows above them. From lg the
              sale card takes the top right, so the words keep clear of its column. */}
          <div className="flex min-h-[calc(100dvh-8rem)] flex-col justify-end md:min-h-0 lg:pr-[348px]">
            <div className="max-w-[1000px]" ref={words}>
              <h1 className="text-balance text-[40px] leading-[1.05] tracking-[-0.04em] md:text-[56px] lg:text-[64px] xl:text-[72px]">
                Bid without being seen.<br />Even after Q&#8209;Day.
              </h1>
              <p className="mt-6 max-w-[44ch] text-pretty text-[17px] leading-normal text-foreground/80 md:text-[19px]">
                Secret-bid sales on QoreChain for shares of real things, like a painting or a song. Your browser seals each bid with post-quantum encryption (ML&#8209;KEM&#8209;1024), so no other bidder can read it before the close, even with a quantum computer. At the close, every bid opens on chain, the best win, and every winner pays the same price.
              </p>
            </div>
          </div>
          <aside className="w-full max-w-[300px] border border-foreground/30 bg-background p-3 lg:absolute lg:right-12 lg:top-24" ref={card}>
            <img alt={painting.alt} className={`block aspect-[16/10] w-full object-cover ${outlined}`} src={painting.image} />
            <div className="mt-3 font-sans text-[16px] font-semibold">{painting.title}</div>
            <div className="text-[13px] text-muted-foreground">{painting.artist}, 1909. Testnet sample</div>
            <Facts className="mt-3 text-[13px] text-foreground/80" open={open} />
            <a className={`mt-3 flex min-h-11 items-center justify-center bg-foreground px-3 py-2 text-[14px] text-background hover:bg-accent ${press}`} href={bidHref}>{bidLabel}</a>
          </aside>
        </div>
      </section>

      <How bidHref={bidHref} book={book} down={down} last={last} />

      <Section
        id="why"
        sub={
          <>
            <Sub>Bids stay sealed for days. QoreChain seals them with post-quantum encryption, so even a quantum computer can't open them early.</Sub>
            <Sub>
              The usual seal is drawn for comparison. The QoreChain seal is the envelope of Ana's real bid. That sale has ended, so its seller has opened her bid on chain; the envelope itself still can't be broken.{" "}
              {book?.[0] ? <a aria-label="See Ana's bid on QoreChain testnet" className={link} href={`/tx/${book[0].tx}`}>See Ana's bid</a> : null}
            </Sub>
          </>
        }
        title="Q-Day: the day a quantum computer can break today's locks"
      >
        {book ? <QDay book={book} /> : <Waiting down={down} />}
      </Section>

      <Section
        id="under"
        sub={<Sub>A pass is a short permission to bid. A bidder opens one by signing with a post-quantum key. Without one, QoreChain refuses the bid. QoreChain calls it an EVM window.</Sub>}
        title="A post-quantum pass for every bidder"
      >
        <Pass book={book} down={down} sealed={sealed} />
      </Section>

      <Section
        id="agents"
        sub={<Sub>The guest route also works from an agent host or a shell, with no browser and no wallet. The bid is sealed on the caller's machine, and a private receipt file opens it later. A lot can come with a file, sealed to each winner's receipt.</Sub>}
        title="An agent or a script can bid too"
      >
        <Connect />
        <dl className="@container border-t border-foreground/15">
          {[
            ["node agent.mjs lots", "The lots open now, with their terms."],
            [`node agent.mjs bid ${withFile?.saleId ?? "<sale>"} 2 4`, `Sale ${withFile?.saleId ?? "<sale>"}: up to 2 shares, at up to 4 fUSD each.`],
            ["node agent.mjs result receipt.json", "Your own bid, opened from the chain. After the close, what it won, and the winners' file if the lot has one."],
          ].map(([command, gives]) => (
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-foreground/15 py-3" key={command}>
              <dt className="text-[15px] sm:text-[17px] @2xl:w-[23rem]">{command}</dt>
              <dd className="m-0 w-full text-[15px] text-muted-foreground sm:text-[17px] @2xl:w-auto @2xl:flex-1">{gives}</dd>
            </div>
          ))}
        </dl>
        <a className={`mt-6 inline-block ${link} ${tap}`} href="https://github.com/Timidan/allot#from-an-agent-or-a-script" rel="noreferrer" target="_blank">How to run it, on GitHub ↗</a>
      </Section>

      <Section sub={<Sub>{painting.title}, {painting.artist}. Testnet sample. Only accounts with a post-quantum key can hold its shares.</Sub>} title="The real sale">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <img alt={painting.alt} className={`aspect-[16/10] w-full object-cover sm:w-[300px] ${outlined}`} src={painting.image} />
          <div className="flex-1">
            <Facts className="text-[17px]" open={open} />
            <a className={`mt-6 flex h-12 items-center justify-center bg-foreground text-[16px] text-background hover:bg-accent ${press}`} href={bidHref}>{bidLabel}</a>
          </div>
        </div>
      </Section>
      </main>

      {/* One flat row. The own-wallet help lives on the sale page, where bids are placed. */}
      <footer className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-foreground/10 px-6 py-8 text-[14px] text-muted-foreground md:px-12">
        <span className="flex items-center gap-2 self-center font-sans text-[15px] font-semibold text-foreground"><Mark />Allot</span>
        <span>QoreChain testnet</span>
        <span>Sale contract {short(SALE_CONTRACT)}</span>
        <span>
          Photo: <a className={link} href={painting.source} rel="noreferrer" target="_blank">Ángel M. Felicísimo</a>,{" "}
          <a className={link} href="https://creativecommons.org/licenses/by/2.0/" rel="noreferrer" target="_blank">CC BY 2.0</a>
        </span>
        {/* Cloudflare, which serves the site, adds its cookie-free visit counter; the server keeps IPs in memory only. */}
        <span>No cookies; Cloudflare counts visits; IPs kept in memory</span>
      </footer>
    </div>
  );
}
