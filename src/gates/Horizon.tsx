export function Horizon({ id }: { id: number }) {
  const [sky, light, sun, far, mid, near] = [
    ['#9b8cb1', '#fe935d', '#ffedb2', '#c16356', '#763e48', '#251f32'],
    ['#5986a6', '#7ab8b6', '#d8f7da', '#487289', '#305069', '#122335'],
    ['#875ca9', '#ee659c', '#ffcc94', '#a83976', '#552969', '#200f37'],
  ][id]
  const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
  return (
    <svg
      className="horizon"
      aria-hidden="true"
      viewBox="0 0 960 360"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor={sky} />
          <stop offset=".7" stopColor={light} />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor={sun} stopOpacity=".75" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="veil">
          <stop stopColor="#fff9ec" />
          <stop offset=".36" stopColor="#fff9ec" stopOpacity=".95" />
          <stop offset=".62" stopColor="#fff9ec" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H960V360H0Z" />
      {seq(84).map((j) => (
        <circle
          key={j}
          cx={(j * 197) % 960}
          cy={(j * j * 19) % 140}
          r={(j % 3) * 0.35 + 0.3}
          fill="white"
          opacity=".6"
        />
      ))}
      <circle fill="url(#halo)" cx="635" cy="153" r="236" />
      <circle cx="635" cy="153" r="74" fill={sun} />
      <circle
        cx="635"
        cy="153"
        r="101"
        stroke={sun}
        strokeOpacity=".4"
        fill="none"
      />
      {seq(18).map((j) => (
        <path
          key={j}
          d={
            'M' +
            ((j * 127) % 930) +
            ' ' +
            (75 + ((j * 71) % 136)) +
            'l155 -2 -60 4Z'
          }
          fill={light}
          opacity=".6"
        />
      ))}
      <path
        fill={far}
        d="M0 207L323 80 490 182 522 163 581 210 611 204 652 221 786 140 809 149 920 54 960 72V360H0Z"
      />
      <path
        fill={mid}
        d="M0 148L412 128 546 223 614 238 682 230 822 176 856 184 960 116V360H0Z"
      />
      {id === 2 ? (
        seq(35).map((j) => {
          const h = 26 + ((j * 79) % 155)
          return (
            <g
              key={j}
              transform={'translate(' + (330 + j * 19) + ' ' + (257 - h) + ')'}
              fill={j % 3 ? mid : near}
            >
              <rect width="26" height={h} />
              <rect width="2" height="26" y="-24" x="8" />
              <rect fill={light} x="5" y="6" width="3" height={h / 2} />
              {seq(5).map((k) => (
                <rect
                  key={k}
                  fill={sun}
                  x="14"
                  width="7"
                  y={7 + k * 6}
                  height="1"
                />
              ))}
            </g>
          )
        })
      ) : id === 1 ? (
        <g fill={near}>
          <path d="M750 245L763 92H792L806 250M752 90L778 68 804 90ZM754 123H801V131H754Z" />
          <path fill={sun} d="M765 94H790V112H765Z" />
          <path fill={sun} opacity=".34" d="M765 95L332 50V164L765 110Z" />
        </g>
      ) : (
        <g stroke={near}>
          {[0, 1, 2, 3, 4].map((j) => (
            <g
              key={j}
              transform={
                'translate(' +
                (666 + 11 * 2 ** j) +
                ' ' +
                (242 + 3 * 2 ** j) +
                ') scale(' +
                0.095 * 2 ** j +
                ')'
              }
            >
              <path strokeWidth="5" d="M0 0V-154M-24 -145H24M-18 -132H18" />
              <path
                fill="none"
                d="M-21 -145Q21 -48 74 -284M21 -145Q73 -74 158 -284"
              />
            </g>
          ))}
        </g>
      )}
      <path fill={near} d="M0 219L523 234 645 242 790 234 960 202V360H0Z" />
      {id === 1 ? (
        <g>
          <path fill={mid} d="M0 258H960V360H0Z" />
          {seq(50).map((j) => (
            <rect
              key={j}
              fill={light}
              opacity=".43"
              width={(j % 7) * 12}
              height="1.5"
              x={(j * 137) % 960}
              y={260 + ((j * 29) % 99)}
            />
          ))}
          <path
            fill={near}
            d="M555 297H671L653 312H572ZM602 290V211L562 288ZM608 290V230L645 288Z"
          />
        </g>
      ) : (
        <>
          <path fill={mid} d="M639 242L344 360H934L650 242Z" />
          <path
            fill={light}
            d="M640 242L371 360H393ZM650 242L880 360H900ZM643 249L641 260H644ZM640 267L635 283H641ZM632 302L617 360H635Z"
          />
          <g transform="translate(682 255)" fill={near}>
            <ellipse opacity=".8" cx="36" cy="60" rx="59" ry="6" />
            <path d="M-6 6L3 -5H54L69 15V54H63V60H51V54H9V60H-4V51H-7Z" />
            <path fill={far} d="M0 3H50V26H0ZM55 5L63 16V25H55Z" />
            <path d="M23 1H27V27H23ZM0 -8V-11H52V-8ZM10 -12V-18H38V-12Z" />
            <path fill="#ff7049" d="M-3 36H7V43H-3ZM43 36H53V43H43Z" />
            <path fill={sun} d="M17 42H33V46H17Z" />
          </g>
        </>
      )}
      <path fill="url(#veil)" d="M0 0H960V360H0Z" />
    </svg>
  )
}
