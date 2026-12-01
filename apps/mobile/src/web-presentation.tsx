const css = `
@font-face{font-family:MamDisplay;src:url('/fonts/momo-trust-display-latin-400-normal.woff2') format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:MamDisplay;src:url('/fonts/momo-trust-display-vietnamese-400-normal.woff2') format('woff2');font-weight:400;font-display:swap;unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}
body{background:#ECEAF2}
[data-testid="wallet-shell"]{max-width:560px;width:100%;margin:0 auto;box-shadow:0 0 65px #33255814;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
[data-testid="home-header"]{background:linear-gradient(112deg,#F0E5FF,#FCE6EA 74%,#FFF0DB)}
[data-testid="home-promo"]{background:linear-gradient(100deg,#F0E6FF,#FCE8F3 70%,#FFF0DA)}
[data-testid="home-balance"]{box-shadow:0 5px 18px #563C7410}
[data-testid="home-tabs"]{box-shadow:0 -4px 18px #38245108;padding-bottom:env(safe-area-inset-bottom,0px)}
[data-testid="home-tabs"] [aria-selected="true"]{color:#7139CF}
[role="button"]{touch-action:manipulation;transition:background-color .15s,box-shadow .15s,opacity .15s;-webkit-tap-highlight-color:transparent;cursor:pointer}
[role="button"][aria-disabled="true"]{cursor:default}
[role="button"]:focus-visible,input:focus-visible{outline:3px solid #A08BDC;outline-offset:2px}
input{outline:none;caret-color:#7139CF}
input:focus{border-color:#9D78DF!important;box-shadow:0 0 0 3px #7139CF12}
@media(hover:hover){[role="button"]:not([aria-disabled="true"]):hover{filter:brightness(.98)}}
@media(prefers-reduced-motion:reduce){[role="button"]{transition:none}}
`;

export function WebPresentation() { return <style dangerouslySetInnerHTML={{ __html: css }} />; }
