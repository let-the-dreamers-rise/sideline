import { Reveal } from "./Motion";

function Card({ title, body, className = "", children }: { title: string; body: string; className?: string; children: React.ReactNode }) {
  return (
    <article className={`loop group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--paper-2)] p-5 transition-[border-color,transform] duration-500 [transition-timing-function:var(--settle)] hover:-translate-y-1 hover:border-[var(--ink-3)] sm:p-6 ${className}`}>
      <div className="relative min-h-[150px] flex-1">{children}</div>
      <h3 className="mt-5 text-lg font-semibold">{title}</h3>
      <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-2)]">{body}</p>
    </article>
  );
}

const ease = "cubic-bezier(.22,1.28,.36,1)";

export default function Bento() {
  return (
    <section className="wrap py-24 md:py-36" aria-labelledby="bento-h">
      <p className="eyebrow">Everything on one screen</p>
      <Reveal as="h2" className="h2 mt-4 max-w-[18ch]" text={"Built for the minutes\nthat decide your money."} />
      <div className="mt-12 grid gap-4 md:grid-cols-6" data-stagger="">
        <div className="md:col-span-4" style={{ ["--i" as string]: 0 }}>
          <Card title="Three opinions, side by side" body="Jupiter's price is what you can exit at. Kalshi's price for the same team and the ESPN model are independent checks. When they disagree by 2¢ or more, Sideline says so." className="h-full">
            <div className="flex h-[150px] items-end gap-4 sm:gap-8">
              {[["Jupiter", 0.62, "var(--needle)"], ["Kalshi", 0.6, "var(--ink-2)"], ["ESPN", 0.71, "var(--ink-3)"]].map(([l, h, c], k) => (
                <div key={l as string} className="flex h-full flex-1 flex-col justify-end">
                  <div className="flex-1 origin-bottom rounded-t-md" style={{ background: c as string, ["--h" as string]: h, transform: `scaleY(${h})`, animation: `settleBar 4.2s ${ease} ${k * 0.18}s infinite` }} />
                  <div className="mt-2 mono text-[11px] text-[var(--ink-3)]">{l}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div className="md:col-span-2" style={{ ["--i" as string]: 1 }}>
          <Card title="One line, in plain English" body="Each swing becomes one sentence about your money: the play, the move, the dollars. It explains; it never tells you to trade." className="h-full">
            <p className="text-[15px] leading-relaxed" style={{ animation: "typeW 5s steps(46) infinite" }}>Coventry scored. Your YES moved 40% to 62%, <b className="text-[var(--up)]">+$51.85</b>.</p>
            <span className="mt-1 inline-block h-4 w-2 bg-[var(--needle)]" style={{ animation: "caret 1s steps(1) infinite" }} />
            <p className="mt-3 mono text-[10px] text-[var(--ink-3)]">illustration of the format</p>
          </Card>
        </div>
        <div className="md:col-span-2" style={{ ["--i" as string]: 2 }}>
          <Card title="A real exit, not a link" body="One tap builds the sell transaction on Jupiter for that exact position. You sign it in Phantom, Solflare or Backpack." className="h-full">
            <div className="h-[150px] overflow-hidden rounded-lg border border-[var(--rule)] bg-[var(--paper)] p-3 mono text-[11px] leading-5 text-[var(--ink-3)] [mask-image:linear-gradient(transparent,#000_20%,#000_80%,transparent)]">
              <div style={{ animation: "bytes 9s linear infinite" }}>
                {Array.from({ length: 24 }, (_, k) => <div key={k}>{((k * 2654435761) >>> 0).toString(16).padStart(8, "0")} {((k * 40503 + 77) >>> 0).toString(16).padStart(6, "0")} …</div>)}
              </div>
            </div>
          </Card>
        </div>
        <div className="md:col-span-2" style={{ ["--i" as string]: 3 }}>
          <Card title="Alerts when it swings" body="Leave the tab. When a play moves your position, your browser tells you how much and why." className="h-full">
            <div className="relative grid h-[150px] place-items-center">
              <span className="absolute h-16 w-16 rounded-full border border-[var(--needle)]" style={{ animation: "pulseRing 2.4s ease-out infinite" }} />
              <div className="relative rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-4 py-3 mono text-[12px]" style={{ animation: `needleTick 2.4s ${ease} infinite` }}>
                <b className="text-[var(--up)]">+$51.85</b> · IPS at COV
              </div>
            </div>
          </Card>
        </div>
        <div className="md:col-span-2" style={{ ["--i" as string]: 4 }}>
          <Card title="Share the moment" body="Every swing has its own link that opens the replay at that exact play, with your pick and stake." className="h-full">
            <div className="grid h-[150px] place-items-center">
              <div className="w-full rounded-xl border border-[var(--rule)] bg-[var(--paper)] p-3" style={{ animation: "slideIn 4.5s ease-in-out infinite" }}>
                <div className="mono text-[11px] text-[var(--ink-3)]">sideline · 42&apos; goal</div>
                <div className="mt-1 text-[14px]">Coventry 40¢ → 62¢</div>
                <div className="mt-2 h-1.5 w-2/3 rounded bg-[var(--rule)]" />
              </div>
            </div>
          </Card>
        </div>
        <div className="md:col-span-6" style={{ ["--i" as string]: 5 }}>
          <Card title="Every game you hold, at once" body="Game day rarely means one game. See every board for the wallet side by side, and the upcoming games for the teams you already follow.">
            <div className="grid h-[150px] grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((k) => (
                <svg key={k} viewBox="0 0 120 60" preserveAspectRatio="none" className="h-full w-full rounded-lg border border-[var(--rule)] chart-paper" aria-hidden>
                  <path d={["M0 40H30L32 38H60L62 20H120", "M0 30H40L42 34H70L72 44H120", "M0 35H20L22 30H50L52 26H90L92 10H120", "M0 25H55L57 31H80L82 29H120"][k]} fill="none" stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke"
                    className="drawn" strokeDasharray="200" strokeDashoffset="200" style={{ animation: `draw 3.2s ${ease} ${k * 0.3}s infinite alternate` }} />
                </svg>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
