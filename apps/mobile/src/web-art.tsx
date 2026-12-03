/** Original SVG artwork for Ví MoMo DEMO. No downloaded brand artwork. */
export function WalletBloom({ size = 140 }: { size?: number }) {
  return <svg width={size} height={size * .8} viewBox="0 0 200 160" aria-hidden="true" focusable="false">
    <ellipse cx="105" cy="142" rx="66" ry="9" fill="#F5C7DE" opacity=".55" />
    <circle cx="109" cy="78" r="65" fill="#F5DDE9" />
    <path d="M96 64c-4-32 27-45 44-42 2 26-18 46-44 42" fill="#B2D66F" />
    <path d="M98 67c-2-23-32-33-49-26 5 24 24 33 49 26" fill="#6CBE93" />
    <path d="M97 87V55m0 7 27-24m-27 28L65 50" fill="none" stroke="#398E6B" strokeWidth="4" strokeLinecap="round" />
    <rect x="49" y="73" width="113" height="61" rx="18" fill="#C73E83" transform="rotate(-7 105 104)" />
    <rect x="48" y="67" width="113" height="61" rx="18" fill="#E162A2" transform="rotate(-7 105 98)" />
    <path d="m132 87 28-3a10 10 0 0 1 11 9l1 12-38 4a11 11 0 0 1-2-22" fill="#F6AFD2" />
    <circle cx="143" cy="98" r="4" fill="#BF4884" />
    <circle cx="51" cy="89" r="18" fill="#FFC66C" stroke="#FFEBB7" strokeWidth="5" />
    <path d="M47 91c-3-7 8-10 9-3m-10 6h10m-5-15v20" fill="none" stroke="#D48725" strokeWidth="2.5" strokeLinecap="round" />
    <path d="m164 35 3 7 7 3-7 3-3 7-3-7-7-3 7-3zM30 54l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FFA66D" />
    <circle cx="33" cy="114" r="4" fill="#F39DB7" /><circle cx="173" cy="121" r="5" fill="#A1CEEB" />
  </svg>;
}

export function LetterArt({ size = 100 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <circle cx="60" cy="60" r="52" fill="#FFE4DD" />
    <g transform="rotate(-10 60 60)"><rect x="25" y="33" width="70" height="53" rx="12" fill="#F58B91" />
    <path d="M29 38 60 63 91 38" fill="#FFC1BE" stroke="#F06B82" strokeWidth="3" strokeLinejoin="round" />
    <path d="m60 41-4-4a9 9 0 0 0-12 13l16 15 16-15a9 9 0 0 0-12-13z" fill="#FFFFFF" />
    </g><path d="m99 21 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#FFBE55" />
  </svg>;
}
