import { useId } from 'react'
import type { Story } from './stories'
const scatter = (i: number, n: number) => Math.abs(Math.sin(i * 312.47 + n * 19.21) * 451.7) % 1
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export function Print({ c }: { c: Pick<Story,'id'|'palette'> }) {
  const k = useId(),
    [ink, mid, mist, light] = c.palette
  const mountains = (base: number, seed: number, amp: number) =>
    'M0 260 ' +
    range(81)
      .map(
        (i) =>
          'L' +
          i * 6 +
          ' ' +
          Math.round(
            base +
              amp *
                (Math.cos(i * 0.23 + seed) * 0.38 +
                  Math.sin(i * 0.11 + seed * 2) * 0.72 +
                  scatter(i, seed) * 0.18),
          ),
      )
      .join(' ') +
    'V260Z'
  const stars = range(42).map((i) => (
    <circle
      key={i}
      cx={scatter(i, 1) * 480}
      cy={scatter(i, 8) * 132}
      r={scatter(i, 2) * 1.25 + 0.4}
      opacity={scatter(i, 6) * 0.8 + 0.15}
    />
  ))
  const tree = (x: number, y: number, size: number, flip = 1) => (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + flip * size + ' ' + size + ')'}>
      <path
        fill={ink}
        d="M-15 5 Q10 -31 -5 -58 Q-14 -88 12 -119 Q-5 -89 1 -76 L35 -102 Q21 -89 3 -66 Q11 -53 7 -35 Q20 -54 46 -52 Q17 -47 7 -23 L6 5Z"
      />
      {range(44).map((i) => (
        <ellipse
          key={i}
          cx={14 + Math.sin(i * 2) * scatter(i, 7) * 69}
          cy={-106 + Math.sin(i * 11) * scatter(i, 6) * 38}
          rx={scatter(i, 4) * 17 + 5}
          ry={scatter(i, 5) * 9 + 5}
          fill={i % 4 ? ink : mid}
        />
      ))}
    </g>
  )
  const roof = (x: number, y: number, size: number) => (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + size + ')'} fill={ink}>
      <path d="M-73 5 Q-38 5 0 -35 Q38 5 73 5 L56 13 H-56Z M-50 15H50V20H-50Z M-45 19H-38V79H-45Z M45 19H38V79H45Z M0 -30L-3 -36 L0 -53L3 -36Z M-60 77H60V86H-60Z" />
      {[-28, 28].map((z) => (
        <path key={z} d={'M' + z + ' 20v59'} stroke={ink} strokeWidth="3" />
      ))}
    </g>
  )
  const pane = (x: number, y: number) => (
    <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
      <path d="M0 112V35A32 32 0 0 1 64 35 V112Z" fill={light} opacity=".82" />
      <path d="M32 3V112 M0 48H64 M0 78H64" stroke={ink} strokeWidth="4" />
    </g>
  )
  const chair = (x: number, y: number, s: number) => (
    <g
      transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
      fill="none"
      stroke={ink}
      strokeWidth="6"
      strokeLinecap="round"
    >
      <path d="M-21 0V-90Q0 -98 21 -90V0M-21 -46H21M-28 -44H28M-25 -44L-34 0M25 -44L34 0" />
      <path d="M-21 -86Q0 -80 21 -86V-68Q0 -63 -21 -68" fill={ink} />
    </g>
  )
  return (
    <svg
      viewBox="0 0 480 250"
      preserveAspectRatio="xMidYMid slice"
      className="labPrint"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={k + 'sky'} x1="0" x2=".25" y1="0" y2="1">
          <stop stopColor={ink} />
          <stop offset=".53" stopColor={mid} />
          <stop offset="1" stopColor={mist} />
        </linearGradient>
        <linearGradient id={k + 'ray'} x1=".8" x2=".2" y1="0" y2="1">
          <stop stopColor={light} />
          <stop offset="1" stopColor={light} stopOpacity=".04" />
        </linearGradient>
        <filter id={k + 'paper'}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".73"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <rect width="480" height="250" fill={'url(#' + k + 'sky)'} />
      <g fill={light}>
        {stars}
        <circle cx={c.id === 'door' ? 285 : 340} cy="79" r={c.id === 'door' ? 30 : 44} />
      </g>
      <path d={mountains(136, 1, 40)} fill={mist} opacity=".6" />
      <path d={mountains(158, 28, 42)} fill={mid} />
      <path d={mountains(194, 2, 41)} fill={ink} opacity=".67" />
      {c.id === 'river' && (
        <g>
          <path d="M0 168Q245 162 480 172V250H0Z" fill={mist} />
          {range(42).map((i) => (
            <rect
              key={i}
              x={scatter(i, 8) * 480}
              y={172 + scatter(i, 19) * 80}
              width={5 + scatter(i, 8) * 65}
              height="1.7"
              fill={i % 3 ? mid : light}
              opacity=".6"
            />
          ))}
          <path
            d="M110 189Q192 205 290 184L266 210H135Z M189 194V49H192V195Z M242 192V96H245V194Z"
            fill={ink}
          />
          <path
            d="M193 53Q124 98 137 168L193 151Z M196 73L234 164L196 155Z M247 110L274 165L247 173Z"
            fill={light}
          />
          <path d="M189 50Q155 40 124 50Q149 51 189 65" fill={mid} />
          {range(6).map((i) => (
            <path
              key={i}
              d={'M' + (138 + i * 2) + ' ' + (151 - i * 10) + 'l52 -13'}
              stroke={ink}
              opacity=".45"
            />
          ))}
        </g>
      )}
      {c.id === 'garden' && (
        <g>
          {roof(271, 114, 0.93)}
          <path fill={mist} d="M0 198Q200 173 480 187V250H0Z" />
          <path
            fill={ink}
            fillRule="evenodd"
            d="M55 234Q177 124 328 225V251H55ZM112 236Q181 156 266 236Z"
          />
          {tree(54, 205, 1.48)}
          {tree(433, 216, 1.04, -1)}
          {tree(378, 239, 0.65)}
        </g>
      )}
      {c.id === 'parade' && (
        <g fill={ink}>
          {[10, 86, 166, 396, 461].map((x, i) => (
            <g key={x}>
              <path
                d={'M' + (x - 30) + ' 208v-73l30 -' + (48 + i * 7) + ' 30 ' + (48 + i * 7) + 'v73Z'}
              />
              <rect x={x - 8} y="146" width="16" height="29" rx="8" fill={light} />
            </g>
          ))}
          <path d="M0 181H480V250H0Z" />
          <path d="M210 250L270 181H315L409 250Z" fill={mid} />
          {range(10).map((i) => (
            <g
              key={i}
              transform={
                'translate(' +
                (i < 5 ? i * 42 + 11 : 358 + (i - 5) * 29) +
                ' ' +
                (177 + scatter(i, 2) * 62) +
                ')'
              }
            >
              <circle r="12" fill={mist} />
              <path d="M-17 35Q-13 0 0 10Q13 0 17 35Z" fill={mist} />
            </g>
          ))}
          <path d="M0 44Q180 140 480 16" stroke={light} fill="none" />
          {range(15).map((i) => (
            <path
              key={i}
              fill={light}
              d={'M' + i * 33 + ' ' + (46 + Math.sin(i * 0.218) * 44 - i * 1.7) + 'l13 19 8 -19Z'}
            />
          ))}
        </g>
      )}
      {c.id === 'dance' && (
        <g>
          <path d="M0 110L145 12L289 110H420V250H0Z" fill={ink} />
          {[13, 97, 181, 276].map((x) => pane(x, 102))}
          {tree(453, 232, 1.26, -1)}
          <path fill={ink} d="M0 206H480V250H0Z" />
          {range(12).map((i) => (
            <path key={i} d={'M' + i * 44 + ' 250L214 206'} stroke={mist} opacity=".65" />
          ))}
          <path d="M0 33Q240 175 480 38" stroke={light} fill="none" />
          {range(15).map((i) => (
            <circle key={i} fill={light} cx={i * 32} cy={34 + Math.sin(i * 0.209) * 70} r="4.2" />
          ))}
        </g>
      )}
      {c.id === 'home' && (
        <g>
          <path fill={ink} d="M-5 106L105 35L223 107V240H0Z M0 192H480V250H0Z" />
          {pane(72, 77)}
          {tree(424, 219, 1.13, -1)}
          <ellipse cx="254" cy="166" rx="111" ry="19" fill={light} />
          <path d="M143 165Q251 193 365 165L379 228L324 218L265 231L197 208L135 222Z" fill={mist} />
          {chair(324, 242, 0.83)}
          {chair(171, 241, 0.76)}
          <path d="M240 166v-33h21v33" fill={ink} />
          <path d="M250 135L237 106M250 122L268 100" stroke={ink} strokeWidth="3" />
        </g>
      )}
      {c.id === 'door' && (
        <g>
          <path d="M0 0H480V250H0ZM226 28V188H342V28Z" fill={ink} fillRule="evenodd" />
          <path d="M226 188H342L464 250H86Z" fill={'url(#' + k + 'ray)'} />
          <path d="M342 27L308 44V196L342 188Z" fill={mid} />
          <circle cx="314" cy="125" r="3" fill={light} />
          <path d="M0 188H226V28H342V188H480" stroke={mist} fill="none" />
          {range(6).map((i) => (
            <rect key={i} x={72 + i * 10} y="35" width="7" height="95" fill={mid} opacity=".38" />
          ))}
          {chair(242, 234, 0.98)}
          <ellipse cx="243" cy="236" rx="48" ry="4" fill={ink} />
        </g>
      )}
      {c.id === 'board' && (
        <g fill={ink}>
          {range(19).map((i) => (
            <g key={i}>
              <rect x={i * 26} y={100 + scatter(i, 17) * 71} width="23" height="100" />
              {range(4).map((j) => (
                <rect
                  key={j}
                  x={i * 26 + 5}
                  y={110 + scatter(i, 17) * 71 + 9 * j}
                  width={i % 3 ? 4 : 12}
                  height="3"
                  fill={light}
                />
              ))}
            </g>
          ))}
          <path d="M0 181H480V250H0Z M0 0H480V14H0Z" />
          {range(5).map((i) => (
            <rect key={i} x={i * 120 - 6} y="0" width="12" height="194" />
          ))}
          <path d="M184 171H286L460 250H10Z" fill={mist} />
          <path d="M239 171L173 250H318L272 171Z" fill={light} />
          {[48, 110, 370, 432].map((x) => (
            <rect
              key={x}
              x={x - 22}
              y={x < 100 || x > 400 ? 166 : 144}
              width="48"
              height="94"
              rx="12"
            />
          ))}
        </g>
      )}
      <rect
        width="480"
        height="250"
        filter={'url(#' + k + 'paper)'}
        opacity=".13"
        style={{ mixBlendMode: 'screen' }}
      />
    </svg>
  )
}
