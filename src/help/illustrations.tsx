/**
 * The help illustration set: real-world moments the app can't screenshot.
 * One style for all: flat shapes, one 2.75 px outline with round joins, a soft
 * backdrop blob, 2–4 fills, colours only through CSS variables (help.css).
 * Decorative (aria-hidden): the guide gives the alt text.
 * Only React and types may be imported here (scripts/help/docs renders it in Node).
 */
import type { ReactNode } from "react";
import type { IllustrationName } from "./types.ts";

const INK = "var(--ill-ink, #1f2a37)";
const PAPER = "var(--ill-paper, #ffffff)";
const SOFT = "var(--ill-soft, #fff1e5)";
const ACCENT = "var(--ill-accent, #e67e00)";
const DEEP = "var(--ill-accent-deep, #a84300)";
const LEAF = "var(--ill-leaf, #4d7c0f)";
const HI = "var(--ill-highlight, #facc15)";
const SHADE = "var(--ill-shade, #e5e1d8)";
const SKIN_A = "var(--ill-skin-a, #8d5524)";
const SKIN_B = "var(--ill-skin-b, #c68642)";
const ON_HI = "var(--ill-on-highlight, #1f2a37)";

const line = { stroke: INK, strokeWidth: 2.75, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

function Frame({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const w = wide ? 480 : 240;
  const h = wide ? 200 : 160;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <path
        d={wide ? "M40 150c-30-60 20-120 120-128 90-8 150 10 230 4 70-5 100 60 70 110-30 50-120 56-210 56S70 210 40 150z" : "M24 112C8 72 34 22 92 16c46-5 74 8 112 6 30-2 40 40 26 74-14 36-58 50-110 52-46 2-82-6-96-36z"}
        fill={SOFT}
      />
      {children}
    </svg>
  );
}

function Phone({ x, y, w = 56, h = 96, children }: { x: number; y: number; w?: number; h?: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} fill={PAPER} {...line} />
      <rect x={x + 5} y={y + 10} width={w - 10} height={h - 22} rx={3} fill={SHADE} />
      <line x1={x + w / 2 - 6} y1={y + h - 6} x2={x + w / 2 + 6} y2={y + h - 6} {...line} />
      {children}
    </g>
  );
}

function FeaturePhone({ x, y, children }: { x: number; y: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={60} height={104} rx={12} fill={PAPER} {...line} />
      <rect x={x + 7} y={y + 10} width={46} height={38} rx={3} fill={SHADE} />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={x + 10 + c * 15} y={y + 56 + r * 11} width={10} height={7} rx={2} fill={SOFT} stroke={INK} strokeWidth={1.5} />),
      )}
      {children}
    </g>
  );
}

function Person({ x, y, skin = SKIN_A, shirt = LEAF, scale = 1 }: { x: number; y: number; skin?: string; shirt?: string; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-22 70c0-26 10-40 22-40s22 14 22 40z" fill={shirt} {...line} />
      <circle cx={0} cy={14} r={13} fill={skin} {...line} />
    </g>
  );
}

function Sack({ x, y, label, w = 36, h = 44 }: { x: number; y: number; label?: string; w?: number; h?: number }) {
  return (
    <g>
      <path d={`M${x + 4} ${y + 8}q-6 ${h / 2} 0 ${h - 8}h${w - 8}q6 -${h / 2 - 4} 0 -${h - 8}z`} fill={SHADE} {...line} />
      <path d={`M${x + 6} ${y + 8}l${w / 2 - 6} -8l${w / 2 - 6} 8`} fill="none" {...line} />
      {label ? (
        <text x={x + w / 2} y={y + h / 2 + 8} textAnchor="middle" fontSize={7} fontFamily="sans-serif" fontWeight={700} fill={INK}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

function Root({ x, y, r = 0 }: { x: number; y: number; r?: number }) {
  return <ellipse cx={x} cy={y} rx={16} ry={8} transform={`rotate(${r} ${x} ${y})`} fill={ACCENT} {...line} />;
}

function Tick({ x, y, r = 11 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={LEAF} {...line} />
      <path d={`M${x - r / 2} ${y}l${r / 3} ${r / 3} ${r / 2} -${r / 2}`} fill="none" stroke={PAPER} strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Truck({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={84} height={40} rx={4} fill={ACCENT} {...line} />
      <path d={`M${x + 84} ${y + 10}h22l14 16v14h-36z`} fill={PAPER} {...line} />
      <circle cx={x + 18} cy={y + 44} r={9} fill={INK} />
      <circle cx={x + 100} cy={y + 44} r={9} fill={INK} />
      <circle cx={x + 18} cy={y + 44} r={3} fill={PAPER} />
      <circle cx={x + 100} cy={y + 44} r={3} fill={PAPER} />
    </g>
  );
}

function Bubble({ x, y, text, w = 44 }: { x: number; y: number; text: string; w?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={24} rx={8} fill={HI} {...line} />
      <text x={x + w / 2} y={y + 16} textAnchor="middle" fontSize={11} fontFamily="sans-serif" fontWeight={700} fill={ON_HI}>
        {text}
      </text>
    </g>
  );
}

function Lines({ x, y, n = 3, w = 30, gap = 8 }: { x: number; y: number; n?: number; w?: number; gap?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <line key={i} x1={x} y1={y + i * gap} x2={x + (i === n - 1 ? w * 0.6 : w)} y2={y + i * gap} stroke={INK} strokeWidth={2} strokeLinecap="round" />
      ))}
    </g>
  );
}

function Qr({ x, y, s = 26 }: { x: number; y: number; s?: number }) {
  const c = s / 5;
  const cells = [[0, 0], [1, 0], [0, 1], [3, 0], [4, 0], [4, 1], [0, 3], [0, 4], [1, 4], [2, 2], [3, 3], [4, 4], [2, 4], [3, 1]];
  return (
    <g>
      <rect x={x} y={y} width={s} height={s} fill={PAPER} stroke={INK} strokeWidth={1.5} />
      {cells.map(([a, b]) => (
        <rect key={`${a}-${b}`} x={x + a * c} y={y + b * c} width={c} height={c} fill={INK} />
      ))}
    </g>
  );
}

const DRAWINGS: Record<IllustrationName, () => ReactNode> = {
  "hero-help": () => (
    <Frame>
      <Person x={92} y={62} skin={SKIN_B} shirt={DEEP} />
      <Phone x={112} y={74} w={34} h={56} />
      <Bubble x={128} y={30} text="?" w={30} />
      <rect x={160} y={98} width={50} height={32} rx={4} fill={SHADE} {...line} />
      <Root x={175} y={96} r={-10} />
      <Root x={196} y={94} r={12} />
    </Frame>
  ),
  "hero-ussd": () => (
    <Frame>
      <FeaturePhone x={90} y={28}>
        <Lines x={102} y={46} n={3} w={22} gap={9} />
      </FeaturePhone>
      <path d="M172 52c8-8 8-22 0-30M182 60c14-14 14-36 0-50" fill="none" {...line} />
      <Bubble x={150} y={110} text="*789*3030#" w={78} />
    </Frame>
  ),
  "sign-in": () => (
    <Frame>
      <Phone x={92} y={28} w={58} h={104}>
        <rect x={102} y={58} width={38} height={10} rx={3} fill={PAPER} stroke={INK} strokeWidth={1.5} />
        <rect x={102} y={74} width={38} height={10} rx={3} fill={PAPER} stroke={INK} strokeWidth={1.5} />
        <rect x={102} y={92} width={38} height={12} rx={4} fill={DEEP} />
      </Phone>
      <rect x={156} y={70} width={30} height={26} rx={4} fill={HI} {...line} />
      <path d="M162 70v-8a9 9 0 0 1 18 0v8" fill="none" {...line} />
    </Frame>
  ),
  "mpesa-sms": () => (
    <Frame>
      <Phone x={84} y={24} w={66} h={112}>
        <rect x={92} y={44} width={50} height={36} rx={6} fill={PAPER} stroke={INK} strokeWidth={1.5} />
        <text x={117} y={58} textAnchor="middle" fontSize={8} fontFamily="sans-serif" fontWeight={700} fill={LEAF}>M-PESA</text>
        <text x={117} y={72} textAnchor="middle" fontSize={8} fontFamily="sans-serif" fill={INK}>KSh 1,540</text>
      </Phone>
      <Tick x={160} y={50} r={13} />
    </Frame>
  ),
  "money-direct": () => (
    <Frame>
      <Phone x={36} y={40} w={46} h={80} />
      <Phone x={158} y={40} w={46} h={80} />
      <path d="M90 80h56" {...line} fill="none" />
      <path d="M138 70l10 10-10 10" {...line} fill="none" />
      <rect x={102} y={58} width={28} height={16} rx={3} fill={LEAF} {...line} />
      <Person x={59} y={124} skin={SKIN_B} shirt={DEEP} scale={0.35} />
      <Person x={181} y={124} skin={SKIN_A} shirt={LEAF} scale={0.35} />
    </Frame>
  ),
  "sweet-potatoes": () => (
    <Frame>
      <path d="M58 92h124l-10 40H68z" fill={SHADE} {...line} />
      <Root x={86} y={88} r={-14} />
      <Root x={118} y={84} r={8} />
      <Root x={150} y={88} r={-4} />
      <ellipse cx={176} cy={58} rx={20} ry={14} fill={ACCENT} {...line} />
      <ellipse cx={176} cy={58} rx={12} ry={8} fill={DEEP} />
    </Frame>
  ),
  "truck-pickup": () => (
    <Frame>
      <Truck x={52} y={62} />
      <Sack x={64} y={36} />
      <Sack x={98} y={38} />
      <path d="M190 116h30M196 104v-30h18v30" fill="none" {...line} />
    </Frame>
  ),
  "scale-weighing": () => (
    <Frame>
      <rect x={70} y={104} width={100} height={14} rx={3} fill={PAPER} {...line} />
      <line x1={120} y1={118} x2={120} y2={132} {...line} />
      <rect x={96} y={130} width={48} height={8} rx={2} fill={INK} />
      <Sack x={98} y={58} />
      <rect x={146} y={44} width={44} height={22} rx={4} fill={HI} {...line} />
      <text x={168} y={59} textAnchor="middle" fontSize={11} fontFamily="sans-serif" fontWeight={700} fill={ON_HI}>50 kg</text>
      <circle cx={84} cy={60} r={8} fill={LEAF} {...line} />
      <text x={84} y={63} textAnchor="middle" fontSize={8} fontFamily="sans-serif" fontWeight={700} fill={PAPER}>A</text>
    </Frame>
  ),
  "batch-bags": () => (
    <Frame>
      <Sack x={46} y={56} w={50} h={64} label="KNG-0212-07" />
      <Sack x={100} y={60} w={50} h={60} label="KNG-0212-07" />
      <rect x={160} y={46} width={42} height={64} rx={3} fill={PAPER} {...line} />
      <Qr x={168} y={56} />
      <Lines x={168} y={90} n={2} w={24} gap={7} />
    </Frame>
  ),
  "pickup-code": () => (
    <Frame>
      <rect x={40} y={100} width={160} height={12} rx={2} fill={SHADE} {...line} />
      <Person x={70} y={40} skin={SKIN_B} shirt={DEEP} />
      <Person x={176} y={40} skin={SKIN_A} shirt={LEAF} />
      <Phone x={96} y={50} w={34} h={56}>
        <text x={113} y={78} textAnchor="middle" fontSize={7} fontFamily="sans-serif" fontWeight={700} fill={INK}>481 207</text>
      </Phone>
      <Bubble x={128} y={20} text="481 207" w={56} />
    </Frame>
  ),
  "delivery-door": () => (
    <Frame>
      <rect x={150} y={30} width={56} height={102} rx={2} fill={PAPER} {...line} />
      <circle cx={196} cy={84} r={3} fill={INK} />
      <Person x={84} y={52} skin={SKIN_A} shirt={ACCENT} />
      <Sack x={104} y={80} />
      <rect x={40} y={34} width={26} height={18} rx={3} fill={HI} {...line} />
      <circle cx={53} cy={43} r={5} fill={PAPER} {...line} />
    </Frame>
  ),
  "buyer-request": () => (
    <Frame>
      <rect x={70} y={26} width={70} height={100} rx={6} fill={PAPER} {...line} />
      <rect x={92} y={20} width={26} height={12} rx={3} fill={SHADE} {...line} />
      <Lines x={82} y={50} n={4} w={46} gap={12} />
      <Bubble x={150} y={44} text="KSh 44" w={54} />
      <Bubble x={160} y={80} text="KSh 42" w={54} />
    </Frame>
  ),
  documents: () => (
    <Frame>
      <rect x={60} y={34} width={64} height={86} rx={4} fill={PAPER} {...line} />
      <rect x={76} y={26} width={64} height={86} rx={4} fill={PAPER} {...line} />
      <Lines x={86} y={46} n={5} w={42} gap={10} />
      <rect x={150} y={64} width={44} height={40} rx={4} fill={HI} {...line} />
      <line x1={150} y1={76} x2={194} y2={76} {...line} />
      <text x={172} y={96} textAnchor="middle" fontSize={11} fontFamily="sans-serif" fontWeight={700} fill={ON_HI}>9</text>
    </Frame>
  ),
  "price-offer": () => (
    <Frame>
      <path d="M50 60h60l14 14-14 14H50z" fill={HI} {...line} />
      <text x={82} y={78} textAnchor="middle" fontSize={11} fontFamily="sans-serif" fontWeight={700} fill={ON_HI}>42</text>
      <path d="M190 92h-60l-14 14 14 14h60z" fill={ACCENT} {...line} />
      <text x={160} y={110} textAnchor="middle" fontSize={11} fontFamily="sans-serif" fontWeight={700} fill={PAPER}>44</text>
      <path d="M140 50c20 0 30 10 30 26M100 126c-20 0-30-10-30-26" fill="none" {...line} />
    </Frame>
  ),
  "approve-listing": () => (
    <Frame>
      <rect x={58} y={30} width={100} height={96} rx={8} fill={PAPER} {...line} />
      <rect x={68} y={40} width={80} height={40} rx={4} fill={SHADE} />
      <Root x={96} y={60} r={-10} />
      <Root x={122} y={62} r={10} />
      <Lines x={70} y={92} n={3} w={60} gap={9} />
      <Tick x={166} y={110} r={16} />
    </Frame>
  ),
  "input-shop": () => (
    <Frame>
      <rect x={40} y={98} width={160} height={30} rx={3} fill={DEEP} {...line} />
      <path d="M70 98V60M64 70l6-10 6 10M90 98V56M84 66l6-10 6 10" fill="none" stroke={LEAF} strokeWidth={4} strokeLinecap="round" />
      <rect x={120} y={52} width={44} height={46} rx={4} fill={PAPER} {...line} />
      <text x={142} y={80} textAnchor="middle" fontSize={8} fontFamily="sans-serif" fontWeight={700} fill={INK}>NPK</text>
      <path d="M40 98l10-20h140l10 20" fill={HI} {...line} />
    </Frame>
  ),
  "officer-advice": () => (
    <Frame>
      <Person x={70} y={46} skin={SKIN_B} shirt={LEAF} />
      <Phone x={88} y={70} w={30} h={50} />
      <path d="M126 80c20-20 40-24 56-24" fill="none" {...line} strokeDasharray="4 6" />
      <Phone x={166} y={30} w={26} h={42} />
      <Phone x={190} y={70} w={26} h={42} />
      <Phone x={160} y={96} w={26} h={42} />
    </Frame>
  ),
  "office-desk": () => (
    <Frame>
      <rect x={60} y={34} width={120} height={74} rx={6} fill={PAPER} {...line} />
      <rect x={72} y={74} width={12} height={22} fill={ACCENT} />
      <rect x={90} y={60} width={12} height={36} fill={LEAF} />
      <rect x={108} y={68} width={12} height={28} fill={DEEP} />
      <Lines x={130} y={56} n={4} w={38} gap={10} />
      <path d="M108 108l-6 18h36l-6-18" fill={SHADE} {...line} />
      <line x1={70} y1={126} x2={170} y2={126} {...line} />
    </Frame>
  ),
  "reports-chart": () => (
    <Frame>
      <rect x={60} y={24} width={90} height={110} rx={4} fill={PAPER} {...line} />
      <rect x={74} y={86} width={12} height={34} fill={ACCENT} />
      <rect x={92} y={70} width={12} height={50} fill={LEAF} />
      <rect x={110} y={56} width={12} height={64} fill={DEEP} />
      <Lines x={74} y={40} n={2} w={56} gap={10} />
      <circle cx={176} cy={92} r={20} fill={HI} {...line} />
      <path d="M176 80v20M168 94l8 8 8-8" fill="none" {...line} />
    </Frame>
  ),
  offline: () => (
    <Frame>
      <Phone x={70} y={30} w={56} h={100} />
      <path d="M150 74a26 18 0 0 1 50 0 14 12 0 0 1 0 24h-48a14 12 0 0 1-2-24z" fill={PAPER} {...line} />
      <line x1={146} y1={60} x2={204} y2={108} {...line} />
      <path d="M88 84a12 12 0 1 0 12-12" fill="none" {...line} />
      <path d="M96 66l6 6-6 6" fill="none" {...line} />
    </Frame>
  ),
  "receipt-qr": () => (
    <Frame>
      <path d="M62 26h70v104l-8-6-9 6-9-6-9 6-9-6-9 6-9-6-8 6z" fill={PAPER} {...line} />
      <Lines x={72} y={42} n={3} w={48} gap={9} />
      <Qr x={80} y={78} s={30} />
      <Phone x={150} y={56} w={44} h={76}>
        <rect x={160} y={78} width={24} height={24} fill="none" stroke={ACCENT} strokeWidth={2.5} />
      </Phone>
    </Frame>
  ),
  "stock-age": () => (
    <Frame>
      <Sack x={40} y={66} w={44} h={56} />
      <Sack x={98} y={66} w={44} h={56} />
      <Sack x={156} y={66} w={44} h={56} />
      <circle cx={62} cy={56} r={8} fill={LEAF} {...line} />
      <circle cx={120} cy={56} r={8} fill={HI} {...line} />
      <circle cx={178} cy={56} r={8} fill={DEEP} {...line} />
      <rect x={100} y={18} width={40} height={26} rx={3} fill={PAPER} {...line} />
      <line x1={100} y1={26} x2={140} y2={26} {...line} />
    </Frame>
  ),
  "ward-transfer": () => (
    <Frame>
      <path d="M24 112V82l20-14 20 14v30z" fill={PAPER} {...line} />
      <path d="M170 112V64l26-20 26 20v48z" fill={PAPER} {...line} />
      <rect x={188} y={86} width={16} height={26} fill={SHADE} {...line} />
      <g transform="translate(70 66) scale(0.72)">
        <Truck x={0} y={0} />
      </g>
      <path d="M72 124h92" fill="none" {...line} strokeDasharray="5 6" />
    </Frame>
  ),
  "group-people": () => (
    <Frame>
      <Person x={70} y={56} skin={SKIN_A} shirt={ACCENT} scale={0.85} />
      <Person x={170} y={56} skin={SKIN_B} shirt={DEEP} scale={0.85} />
      <Person x={120} y={44} skin={SKIN_B} shirt={LEAF} />
      <Phone x={136} y={78} w={22} h={36} />
    </Frame>
  ),
};

export function HelpIllustration({ name }: { name: IllustrationName }) {
  const draw = DRAWINGS[name];
  return draw ? <>{draw()}</> : null;
}
